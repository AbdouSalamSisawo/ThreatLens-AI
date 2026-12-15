"""Notes about the link: click identifiers. A note never changes the verdict."""

from app.services.link_notes import click_id_notice, find_click_ids, without_click_ids

URL = "https://elements.envato.com/web-templates/cybersecurity?srsltid=AbC_1"


class TestClickIds:
    def test_found_case_insensitively_and_once(self):
        assert find_click_ids("https://x.com/p?a=1&GCLID=2&fbclid=3&gclid=4") == ["gclid", "fbclid"]

    def test_campaign_tags_are_not_click_ids(self):
        assert find_click_ids("https://x.com/p?utm_source=news&utm_medium=email") == []
        assert find_click_ids("https://x.com/p#srsltid=1") == []

    def test_removal_keeps_everything_else_verbatim(self):
        assert without_click_ids(URL) == "https://elements.envato.com/web-templates/cybersecurity"
        assert (
            without_click_ids("https://x.com/p?a=1&gclid=2&b=%20#frag")
            == "https://x.com/p?a=1&b=%20#frag"
        )
        assert without_click_ids("https://x.com/p") == "https://x.com/p"


class TestNotice:
    def test_no_notice_without_click_ids(self):
        assert click_id_notice("https://x.com/p?q=1", lambda u: 1) is None

    def test_notice_reports_score_without_the_code(self):
        seen = []
        notice = click_id_notice(URL, lambda u: seen.append(u) or 16)
        assert seen == ["https://elements.envato.com/web-templates/cybersecurity"]
        assert notice["code"] == "click_identifier"
        assert notice["score_without"] == 16
        assert "Google Search" in notice["title"]
        assert "16 out of 100" in notice["message"]
        assert "not a clearance" in notice["message"]

    def test_notice_without_comparison_when_scoring_fails(self):
        notice = click_id_notice(URL, lambda u: None)
        assert notice["score_without"] is None
        assert "out of 100" not in notice["message"]

    def test_several_platforms(self):
        notice = click_id_notice("https://x.com/p?gclid=1&fbclid=2", lambda u: 5)
        assert notice["title"] == "This link carries click codes from several platforms"
        assert "Google Ads and Facebook" in notice["message"]


def test_scan_response_carries_the_notice_and_keeps_the_verdict(client):
    plain = client.post("/api/scan", json={"url": "https://example.org/a/b"}).json()
    tagged = client.post("/api/scan", json={"url": "https://example.org/a/b?fbclid=Q1w2"}).json()
    assert plain["notices"] == []
    assert len(tagged["notices"]) == 1
    note = tagged["notices"][0]
    assert note["score_without"] == plain["risk_score"]
    # The verdict is the model's own for the submitted link.
    assert 0 <= tagged["risk_score"] <= 100
