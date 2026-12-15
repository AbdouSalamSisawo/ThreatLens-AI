"""
Notes about the submitted link that help a person read the verdict.

A note never changes the model's score or verdict. It points out something
about the link that is known to affect how the model scores it.

Click identifiers
-----------------
Search engines, ad platforms and social networks append a click identifier
(Google's srsltid or gclid, Facebook's fbclid, ...) when a link is clicked or
shared. It never changes which page opens. The deployed model over-weights
these codes: in its training data they appear almost only on phishing links,
so ordinary links copied from search results or social posts can be flagged.

Removing the codes before scoring was evaluated and rejected
(docs/schema_2_1_protocol.md in the ML repository): it also lowered the score
of a real phishing page spread through Facebook. So the verdict stays the
model's, and the note shows the score of the same address without the code
next to it, with the caution that a lower score is not a clearance.
"""

from __future__ import annotations

from collections.abc import Callable

# Parameter name -> the platform that adds it. Click identifiers only:
# campaign tags (utm_*) are chosen by the sender and are not listed.
CLICK_ID_PLATFORMS: dict[str, str] = {
    "srsltid": "Google Search",
    "gclid": "Google Ads",
    "gclsrc": "Google Ads",
    "gbraid": "Google Ads",
    "wbraid": "Google Ads",
    "dclid": "Google Ads",
    "fbclid": "Facebook",
    "igshid": "Instagram",
    "msclkid": "Microsoft Advertising",
    "yclid": "Yandex",
    "ttclid": "TikTok",
    "twclid": "X (Twitter)",
    "li_fat_id": "LinkedIn",
}


def _split(url: str) -> tuple[str, str, str, str]:
    """(before_query, query, hash_sign, fragment); query is '' when absent."""
    head, hash_sign, fragment = url.partition("#")
    before, _, query = head.partition("?")
    return before, query, hash_sign, fragment


def find_click_ids(url: str) -> list[str]:
    """Click-identifier parameter names in the URL's query, in order, lower-cased."""
    _, query, _, _ = _split(url)
    found: list[str] = []
    for part in query.split("&") if query else []:
        name = part.split("=", 1)[0].strip().lower()
        if name in CLICK_ID_PLATFORMS and name not in found:
            found.append(name)
    return found


def without_click_ids(url: str) -> str:
    """The URL with click-identifier parameters removed (everything else verbatim)."""
    before, query, hash_sign, fragment = _split(url)
    if not query:
        return url
    kept = [p for p in query.split("&") if p.split("=", 1)[0].strip().lower() not in CLICK_ID_PLATFORMS]
    new_query = "&".join(kept)
    return f"{before}{'?' + new_query if new_query else ''}{hash_sign}{fragment}"


def _join(items: list[str]) -> str:
    if len(items) <= 1:
        return "".join(items)
    return ", ".join(items[:-1]) + " and " + items[-1]


def click_id_notice(url: str, score_without: Callable[[str], int | None]) -> dict | None:
    """
    A notice for links that carry click identifiers, or None.

    `score_without` scores a URL with the same model (0-100), or returns None
    if it cannot; the notice is then given without the comparison.
    """
    params = find_click_ids(url)
    if not params:
        return None
    platforms = list(dict.fromkeys(CLICK_ID_PLATFORMS[p] for p in params))
    codes = _join([f'"{p}"' for p in params])
    one = len(params) == 1
    stripped = without_click_ids(url)
    other = score_without(stripped)

    message = (
        f"{_join(platforms)} added {'this code' if one else 'these codes'} ({codes}) to record a click. "
        f"{'It does' if one else 'They do'} not change which page opens. The model tends to rate links "
        "with such codes as riskier than they are, because in its training data they appeared mostly "
        "on phishing links."
    )
    if other is not None:
        message += f" Without {'the code' if one else 'the codes'}, the model scores the same address {other} out of 100."
    message += (
        " Phishing is also spread through ads and social posts, so a lower score without the code is not "
        "a clearance: check that the domain is the one you expect."
    )
    return {
        "code": "click_identifier",
        "title": f"This link carries a {platforms[0]} click code" if len(platforms) == 1
        else "This link carries click codes from several platforms",
        "message": message,
        "score_without": other,
    }
