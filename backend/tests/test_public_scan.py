"""Public instant check (POST /api/scan/public): no sign-in, nothing stored."""

from __future__ import annotations


class TestPublicScan:
    def test_works_without_sign_in(self, anon_client):
        r = anon_client.post("/api/scan/public", json={"url": "https://example.com/"})
        assert r.status_code == 200
        body = r.json()
        assert body["classification"] in {"likely_benign", "suspicious", "high_risk"}
        assert 0 <= body["risk_score"] <= 100
        assert body["history_saved"] is False
        assert body["explanation"]

    def test_private_scan_still_requires_sign_in(self, anon_client):
        r = anon_client.post("/api/scan", json={"url": "https://example.com/"})
        assert r.status_code == 401

    def test_matches_signed_in_result(self, anon_client, auth_client):
        url = "http://paypal.com.account-verify.example/webscr/login.php?cmd=_login"
        pub = anon_client.post("/api/scan/public", json={"url": url}).json()
        priv = auth_client.post("/api/scan", json={"url": url}).json()
        for key in ("classification", "risk_score", "model_probability", "model_version"):
            assert pub[key] == priv[key]

    def test_nothing_is_stored(self, test_settings):
        from fastapi.testclient import TestClient

        from app.main import create_app
        from tests.conftest import USER_A, _override_auth

        app = create_app(test_settings)
        with TestClient(app) as c:
            assert c.post("/api/scan/public", json={"url": "https://example.com/a"}).status_code == 200
            _override_auth(app, USER_A)
            history = c.get("/api/history").json()
            assert history["total"] == 0

    def test_validation_applies(self, anon_client):
        r = anon_client.post("/api/scan/public", json={"url": "ftp://example.com/"})
        assert r.status_code == 400
        assert "error" in r.json()

    def test_rate_limited_per_address(self, trained_pipeline, tmp_path):
        from fastapi.testclient import TestClient

        from app.main import create_app
        from tests.conftest import make_test_settings, write_metadata

        artifacts, *_ = trained_pipeline
        write_metadata(artifacts)
        settings = make_test_settings(
            artifacts_dir=artifacts,
            database_path=tmp_path / "rl.db",
            rate_limit_public_scan_per_minute=2,
        )
        with TestClient(create_app(settings)) as c:
            def hit(ip: str) -> int:
                return c.post(
                    "/api/scan/public", json={"url": "https://example.com/"},
                    headers={"x-real-ip": ip},
                ).status_code

            assert [hit("203.0.113.1") for _ in range(3)] == [200, 200, 429]
            # A different visitor has their own allowance.
            assert hit("203.0.113.2") == 200
