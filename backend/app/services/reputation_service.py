"""
Reputation / threat-intelligence integration layer.

The lexical model reads only the URL text, so it cannot know whether a
domain is long established. Its training data held almost no legitimate
sign-in pages, which makes it flag real sign-in pages of large services
(e.g. accounts.google.com) as phishing. This layer supplies the missing
context from an offline list, with no network request.

Providers:
  none                - reports that no provider is configured.
  established_domains - offline list of long-established registrable
                        domains (top of the Majestic Million, shared
                        hosting and link shorteners removed). See
                        app/resources/established_domains.txt.

Status semantics (must be preserved by future providers):
  confirmed_match     - a provider returned a verified malicious listing
  established_domain  - the link's host is on a long-established domain and
                        it does not redirect to an unlisted site. This is
                        context, NOT proof that the page is safe.
  shared_hosting      - the host lets anyone publish or redirect, so the
                        parent domain's standing says nothing about the page
  external_redirect   - the link is on an established domain but carries an
                        address on another, unlisted site (open-redirect risk)
  no_match            - no listing. THIS IS NOT PROOF OF ANYTHING.
  unknown             - provider reachable but result indeterminate
  unavailable         - provider not configured, unreachable, rate-limited
"""

from __future__ import annotations

import ipaddress
import logging
import re
from pathlib import Path
from urllib.parse import parse_qsl, unquote, urlsplit

from app.core.config import Settings
from app.services.domain_lists import (
    ACCOUNT_LABELS,
    host_matches,
    is_shared_hosting,
    looks_like_public_suffix,
)

logger = logging.getLogger("threatlens.reputation")

ESTABLISHED_DOMAINS_PATH = (
    Path(__file__).resolve().parents[1] / "resources" / "established_domains.txt"
)

# Query parameters that commonly carry a redirect destination without a scheme.
_REDIRECT_PARAMS = frozenset(
    {
        "url", "u", "q", "redirect", "redirect_url", "redirect_uri", "redir",
        "next", "continue", "return", "return_to", "returnurl", "returnto",
        "dest", "destination", "target", "goto", "go", "link", "out", "to",
        "callback", "forward", "location", "r",
    }
)
_EMBEDDED_HOST_RE = re.compile(r"(?:https?:)?//([a-z0-9][a-z0-9.-]*\.[a-z]{2,})", re.I)
_BARE_HOST_RE = re.compile(r"^(?:www\.)?([a-z0-9][a-z0-9-]*(?:\.[a-z0-9-]+)*\.[a-z]{2,})(?:[/:?#]|$)", re.I)


class ReputationProvider:
    name = "abstract"

    def check(self, url: str) -> dict:  # noqa: ARG002 - interface
        raise NotImplementedError


class NoProviderConfigured(ReputationProvider):
    name = "none"

    def check(self, url: str) -> dict:  # noqa: ARG002
        return {
            "provider": "none",
            "status": "unavailable",
            "message": (
                "No reputation source is configured. The prediction comes "
                "solely from the locally trained model and URL analysis."
            ),
        }


def _hostname_of(url: str) -> str:
    target = url if "://" in url else f"http://{url}"
    host = (urlsplit(target).hostname or "").rstrip(".").lower()
    return host


def _is_ip(host: str) -> bool:
    try:
        ipaddress.ip_address(host.strip("[]"))
        return True
    except ValueError:
        return False


def _embedded_hosts(url: str) -> set[str]:
    """Hosts of addresses carried inside the path, query or fragment."""
    target = url if "://" in url else f"http://{url}"
    parts = urlsplit(target)
    rest = parts.path + "?" + parts.query + "#" + parts.fragment
    hosts: set[str] = set()
    # Decode twice: redirect targets are often double-encoded.
    decoded = unquote(unquote(rest))
    for m in _EMBEDDED_HOST_RE.finditer(decoded):
        hosts.add(m.group(1).lower().rstrip("."))
    for key, value in parse_qsl(parts.query, keep_blank_values=True):
        if key.lower() in _REDIRECT_PARAMS:
            m = _BARE_HOST_RE.match(unquote(value).strip())
            if m:
                hosts.add(m.group(1).lower().rstrip("."))
    return hosts


class EstablishedDomainList(ReputationProvider):
    name = "established_domains"

    def __init__(self, domains: frozenset[str], source: str) -> None:
        self._domains = domains
        self._source = source

    @classmethod
    def from_file(cls, path: Path = ESTABLISHED_DOMAINS_PATH) -> "EstablishedDomainList":
        domains: set[str] = set()
        for line in path.read_text(encoding="utf-8").splitlines():
            line = line.strip().lower()
            if line and not line.startswith("#") and not looks_like_public_suffix(line):
                domains.add(line)
        return cls(frozenset(domains), source="Majestic Million top 10,000 (CC BY 3.0)")

    def __len__(self) -> int:
        return len(self._domains)

    def lookup(self, host: str) -> str | None:
        """
        The listed domain this host belongs to, or None.

        Only the listed host itself (with or without "www.") or one
        account-style subdomain of it (login., accounts., secure. ...)
        qualifies. Arbitrary subdomains do not: on many large platforms
        users choose their own subdomain, so a listed parent says nothing
        about them.
        """
        if not host or _is_ip(host):
            return None
        if host in self._domains:
            return host
        first, _, rest = host.partition(".")
        if rest and first in ACCOUNT_LABELS and rest in self._domains:
            return rest
        return None

    def _result(self, status: str, message: str, matched: str | None = None) -> dict:
        return {
            "provider": self.name,
            "status": status,
            "message": message,
            "matched_domain": matched,
            "source": self._source,
        }

    def check(self, url: str) -> dict:
        host = _hostname_of(url)
        shared = is_shared_hosting(host) if host else None
        if shared:
            return self._result(
                "shared_hosting",
                f"This link is on {shared}, where anyone can publish pages or "
                "create redirects, so the platform's reputation says nothing "
                "about who made this page. The verdict comes from the model alone.",
                shared,
            )
        matched = self.lookup(host)
        if not matched:
            return self._result(
                "no_match",
                "The domain is not on ThreatLens's list of long-established "
                "sites. That is not evidence either way: most legitimate sites "
                "are not on it. The verdict comes from the model alone.",
            )
        foreign = sorted(
            h for h in _embedded_hosts(url)
            if not host_matches(h, matched) and not self.lookup(h)
        )
        if foreign:
            return self._result(
                "external_redirect",
                f"The link is on {matched}, a long-established site, but it "
                f"carries the address of another site ({foreign[0]}). Trusted "
                "sites can be used to bounce visitors elsewhere, so the verdict "
                "comes from the model alone.",
                matched,
            )
        return self._result(
            "established_domain",
            f"The link's real domain is {matched}, one of the most widely "
            "linked sites on the web. That is strong context that this is the "
            "genuine site, not proof that the page is safe.",
            matched,
        )


def build_reputation_service(settings: Settings) -> ReputationProvider:
    configured = [p.strip() for p in settings.reputation_providers.split(",") if p.strip()]
    if "established_domains" in configured:
        try:
            provider = EstablishedDomainList.from_file()
            logger.info("Established-domain list loaded (%d domains)", len(provider))
            return provider
        except OSError:
            logger.exception("Established-domain list could not be read; reputation unavailable")
    # Unknown names are never silently treated as checked; they surface as unavailable.
    return NoProviderConfigured()
