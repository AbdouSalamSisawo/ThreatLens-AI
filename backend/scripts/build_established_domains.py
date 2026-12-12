"""
Build backend/app/resources/established_domains.txt from a Majestic Million CSV.

Usage (from backend/):
    python scripts/build_established_domains.py path/to/majestic_million.csv [--top 10000]

The Majestic Million is published by Majestic-12 Ltd under CC BY 3.0 and
ranks domains by the number of distinct subnets linking to them. A high
rank means a domain is long established and widely linked; it does NOT
mean every page on it is safe. Shared-hosting platforms and link
shorteners are removed here (and again at runtime), because anyone can
publish under them.
"""

from __future__ import annotations

import argparse
import csv
import sys
from datetime import date
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.services.domain_lists import is_shared_hosting, looks_like_public_suffix  # noqa: E402

OUT = BACKEND_DIR / "app" / "resources" / "established_domains.txt"


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("csv_path", type=Path)
    ap.add_argument("--top", type=int, default=10_000)
    args = ap.parse_args()

    kept: list[str] = []
    skipped: list[str] = []
    with args.csv_path.open(encoding="utf-8", newline="") as fh:
        for row in csv.DictReader(fh):
            if int(row["GlobalRank"]) > args.top:
                break
            domain = row["Domain"].strip().lower().rstrip(".")
            # A public suffix or single label can never be vouched for.
            if looks_like_public_suffix(domain):
                skipped.append(domain)
                continue
            if is_shared_hosting(domain):
                skipped.append(domain)
                continue
            kept.append(domain)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    header = [
        "# Established domains: the top {n:,} of the Majestic Million by referring subnets,".format(n=args.top),
        "# with public suffixes, shared-hosting platforms and link shorteners removed.",
        "# Source: Majestic Million (https://majestic.com/reports/majestic-million),",
        "# Majestic-12 Ltd, licensed CC BY 3.0. Built {d} by scripts/build_established_domains.py.".format(
            d=date.today().isoformat()
        ),
        "# Being listed means the domain is long established, not that every page on it is safe.",
    ]
    OUT.write_text("\n".join(header + kept) + "\n", encoding="utf-8")
    print(f"wrote {len(kept)} domains to {OUT} (removed {len(skipped)} suffix or shared-hosting entries)")
    if skipped:
        print("removed:", ", ".join(skipped[:40]), "..." if len(skipped) > 40 else "")


if __name__ == "__main__":
    main()
