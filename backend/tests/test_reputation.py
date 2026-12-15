"""Established-domain reputation layer: matching rules and verdict adjustment."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from app.services.domain_lists import is_shared_hosting, looks_like_public_suffix  # noqa: E402
from app.services.reputation_service import (  # noqa: E402
    EstablishedDomainList,
    NoProviderConfigured,
    build_reputation_service,
)
from types import SimpleNamespace  # noqa: E402

LISTED = EstablishedDomainList(
    frozenset({"google.com", "accounts.google.com", "paypal.com", "bbc.co.uk", "youtube.com"}),
    source="test",
)


def status(url: str) -> str:
    return LISTED.check(url)["status"]


class TestMatching:
    @pytest.mark.parametrize(
        "url",
        [
            "https://accounts.google.com/signin/v2/identifier",
            "https://www.paypal.com/signin",
            "paypal.com/myaccount",  # bare domain, no scheme
            "https://login.paypal.com/",  # account-style subdomain
            "https://www.bbc.co.uk/news",
            "HTTPS://WWW.PAYPAL.COM/signin",
        ],
    )
    def test_listed_hosts_are_established(self, url):
        assert status(url) == "established_domain"

    @pytest.mark.parametrize(
        "url",
        [
            # The brand appears, but the real domain is something else.
            "http://paypal.com.account-verify.example/webscr/login.php",
            "https://paypal-login.com/signin",
            "https://www.paypal.com.evil.net/",
            "https://accounts-google.com/signin",
            # Arbitrary (user-chosen) subdomains are not vouched for.
            "https://random-user.paypal.com/login",
            "https://a.b.google.com/",
            "http://192.0.2.10/paypal.com/login",
        ],
    )
    def test_lookalikes_and_arbitrary_subdomains_are_not(self, url):
        assert status(url) == "no_match"

    @pytest.mark.parametrize(
        "url",
        [
            "https://sites.google.com/view/paypal-verify",
            "https://docs.google.com/forms/d/e/abc/viewform",
            "https://evil.github.io/login",
            "https://bit.ly/3abcde",
            "https://my-shop.blogspot.de/",
            "https://x1y2.codesandbox.io/",
            "https://eur02.safelinks.protection.outlook.com/?url=https%3A%2F%2Fevil.example",
        ],
    )
    def test_shared_hosting_is_never_vouched_for(self, url):
        assert status(url) == "shared_hosting"

    def test_redirect_to_unlisted_site_is_flagged(self):
        assert status("https://www.google.com/url?q=https://evil.example/login") == "external_redirect"
        assert status("https://www.google.com/url?q=https%3A%2F%2Fevil.example%2F") == "external_redirect"
        assert status("https://www.paypal.com/redirect?next=evil.example/login") == "external_redirect"

    def test_redirect_within_listed_sites_is_fine(self):
        assert status(
            "https://accounts.google.com/signin?continue=https://mail.google.com/mail/"
        ) == "established_domain"
        assert status("https://www.google.com/url?q=https://www.youtube.com/") == "established_domain"

    def test_public_suffixes_are_recognised(self):
        for suffix in ("co.uk", "gob.mx", "or.kr", "uk.com", "eu.org", "my.id"):
            assert looks_like_public_suffix(suffix), suffix
        for site in ("google.com", "bbc.co.uk", "go.dev"):
            assert not looks_like_public_suffix(site), site

    def test_blogspot_country_domains_are_shared_hosting(self):
        assert is_shared_hosting("someone.blogspot.com.br")
        assert not is_shared_hosting("www.paypal.com")


class TestBundledList:
    def test_bundled_list_loads_without_suffixes_or_shared_hosts(self):
        provider = EstablishedDomainList.from_file()
        assert len(provider) > 5000
        assert provider.lookup("accounts.google.com") == "accounts.google.com"
        assert provider.lookup("sites.google.com") is None
        assert provider.check("https://someone.github.io/")["status"] == "shared_hosting"
        assert provider.check("https://www.gov.uk.evil.example/")["status"] == "no_match"

    def test_provider_selection(self):
        assert isinstance(
            build_reputation_service(SimpleNamespace(reputation_providers="")),
            NoProviderConfigured,
        )
        assert isinstance(
            build_reputation_service(SimpleNamespace(reputation_providers="established_domains")),
            EstablishedDomainList,
        )
        assert isinstance(
            build_reputation_service(SimpleNamespace(reputation_providers="unknown_feed")),
            NoProviderConfigured,
        )


def _force_probability(client, monkeypatch, p: float) -> None:
    """Make the real model output a fixed probability (band logic still runs)."""
    svc = client.app.state.inference_service
    pipe = svc._pipeline

    class Fixed:
        def __getattr__(self, name):
            return getattr(pipe, name)

        def predict_proba(self, X):  # noqa: ARG002
            import numpy as np

            return np.array([[1 - p, p]])

    monkeypatch.setattr(svc, "_pipeline", Fixed())


class TestVerdictAdjustment:
    def test_high_risk_on_established_domain_is_lowered_and_explained(self, client, monkeypatch):
        _force_probability(client, monkeypatch, 0.97)
        body = client.post(
            "/api/scan", json={"url": "https://accounts.google.com/signin/v2/identifier"}
        ).json()
        assert body["classification"] == "likely_benign"
        # The model's own outputs are reported unchanged.
        assert body["risk_score"] == 97
        assert body["binary_prediction"] == "phishing"
        adj = body["verdict_adjustment"]
        assert adj["model_classification"] == "high_risk"
        assert "accounts.google.com" in adj["reason"]
        assert body["threat_intelligence"]["status"] == "established_domain"
        assert any("address bar" in a for a in body["explanation"]["recommended_actions"])

    def test_history_stores_the_adjusted_verdict(self, client, monkeypatch):
        _force_probability(client, monkeypatch, 0.97)
        scan = client.post("/api/scan", json={"url": "https://www.paypal.com/signin"}).json()
        stored = client.get(f"/api/history/{scan['scan_id']}").json()
        assert stored["classification"] == "likely_benign"
        assert stored["result"]["verdict_adjustment"]["model_classification"] == "high_risk"

    @pytest.mark.parametrize(
        "url",
        [
            "http://paypal.com.account-verify.example/webscr/login.php",
            "https://sites.google.com/view/paypal-verify",
            "https://www.google.com/url?q=https://evil.example/login",
        ],
    )
    def test_lookalikes_shared_hosting_and_redirects_keep_the_model_verdict(
        self, client, monkeypatch, url
    ):
        _force_probability(client, monkeypatch, 0.97)
        body = client.post("/api/scan", json={"url": url}).json()
        assert body["classification"] == "high_risk"
        assert body["verdict_adjustment"] is None

    def test_benign_verdict_needs_no_adjustment(self, client, monkeypatch):
        _force_probability(client, monkeypatch, 0.10)
        body = client.post("/api/scan", json={"url": "https://www.paypal.com/signin"}).json()
        assert body["classification"] == "likely_benign"
        assert body["verdict_adjustment"] is None

    def test_reason_names_the_likely_cause(self, client, monkeypatch):
        _force_probability(client, monkeypatch, 0.97)

        def reason(url):
            return client.post("/api/scan", json={"url": url}).json()["verdict_adjustment"]["reason"]

        assert "Sign-in" in reason("https://www.paypal.com/signin")
        click = reason("https://www.youtube.com/watch?v=abc&fbclid=XYZ")
        assert "click-tracking code" in click and "Sign-in" not in click
        plain = reason("https://www.youtube.com/watch?v=abc")
        assert "Sign-in" not in plain and "click-tracking" not in plain
