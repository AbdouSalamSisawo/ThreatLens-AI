"""POST /api/scan - the core URL analysis endpoint."""

from __future__ import annotations

import logging

from fastapi import APIRouter, Depends, HTTPException, Request, Response

from app.core.auth import AuthUser, get_current_user
from app.core.logging_config import redact_url
from app.services.feature_extractor import (
    FEATURE_DESCRIPTIONS,
    URLValidationError,
    parse_url,
)
from app.services.inference_service import InferenceError
from app.services.link_notes import click_id_notice, find_click_ids
from app.utils.validation import validate_url_input
from app.schemas.scan import ScanRequest, ScanResult

logger = logging.getLogger("threatlens.api.scan")
router = APIRouter(prefix="/api", tags=["scan"])


@router.post(
    "/scan",
    response_model=ScanResult,
    responses={400: {"description": "Invalid input"}, 401: {"description": "Not authenticated"},
               429: {"description": "Rate limited"},
               503: {"description": "Model unavailable"}},
)
def scan_url(
    payload: ScanRequest,
    request: Request,
    response: Response,
    user: AuthUser = Depends(get_current_user),
) -> ScanResult:
    state = request.app.state

    # -- Rate limiting (per authenticated user, not per IP) -------------------
    _enforce_rate_limit(state.rate_limiter, f"scan:{user.id}", response)

    url, parsed, prediction, explanation, threat_intel, adjustment, notices = _analyse(state, payload.url)

    # -- Optional persistence per configured policy -------------------------------
    # Ownership comes from the verified token, never from the browser.
    scan_id = state.new_scan_id()
    scan_timestamp = state.utc_now_iso()
    history_saved = False
    record = {
        "id": scan_id,
        "user_id": user.id,
        "created_at": scan_timestamp,
        "url": url,
        "classification": prediction["classification"],
        "binary_prediction": prediction["binary_prediction"],
        "risk_score": prediction["risk_score"],
        "probability": prediction["probability_phishing"],
        "model_version": state.inference_service.model_version,
        "result": None,
    }
    try:
        record["result"] = True  # full JSON persisted by store if supported
        if state.history_store.mode != "disabled":
            full_result = _build_result(
                state, record, url, parsed, prediction, explanation, scan_timestamp,
                threat_intel, adjustment, notices,
            )
            record["result"] = full_result.model_dump()
            state.history_store.save(record, user)
            history_saved = True
    except Exception:  # noqa: BLE001 - history failure must not break scanning
        logger.exception("History persistence failed (scan result still returned)")
        history_saved = False

    result = _build_result(
        state, record, url, parsed, prediction, explanation, scan_timestamp,
        threat_intel, adjustment, notices,
    )
    result.history_saved = history_saved
    logger.info(
        "scan %s %s -> %s (%.3f)", scan_id, redact_url(url),
        prediction["classification"], prediction["probability_phishing"],
    )
    return result


@router.post(
    "/scan/public",
    response_model=ScanResult,
    responses={400: {"description": "Invalid input"},
               429: {"description": "Rate limited"},
               503: {"description": "Model unavailable"}},
)
def scan_url_public(payload: ScanRequest, request: Request, response: Response) -> ScanResult:
    """Instant check for visitors who are not signed in.

    Same model, explanation and limits as /api/scan, but nothing is stored:
    there is no account to own a record. Rate limited per client address,
    more tightly than signed-in scanning.
    """
    state = request.app.state
    _enforce_rate_limit(
        state.public_rate_limiter, f"public-scan:{_client_address(request)}", response
    )

    url, parsed, prediction, explanation, threat_intel, adjustment, notices = _analyse(state, payload.url)

    scan_timestamp = state.utc_now_iso()
    record = {"id": state.new_scan_id()}
    result = _build_result(
        state, record, url, parsed, prediction, explanation, scan_timestamp,
        threat_intel, adjustment, notices,
    )
    result.history_saved = False
    logger.info(
        "public scan %s -> %s (%.3f)", redact_url(url),
        prediction["classification"], prediction["probability_phishing"],
    )
    return result


def _client_address(request: Request) -> str:
    """Best available client address for rate limiting.

    Behind Vercel the platform sets x-real-ip / x-forwarded-for itself; when
    run directly, the socket peer address is used.
    """
    real_ip = request.headers.get("x-real-ip")
    if real_ip:
        return real_ip.strip()
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        return forwarded.split(",")[0].strip()
    return request.client.host if request.client else "unknown"


def _enforce_rate_limit(limiter, key: str, response: Response) -> None:
    allowed, retry_after = limiter.check(key)
    if not allowed:
        response.headers["Retry-After"] = str(retry_after)
        raise HTTPException(
            status_code=429,
            detail={
                "code": "rate_limited",
                "message": "Too many scan requests. Please wait before trying again.",
                "retry_after_seconds": retry_after,
            },
        )


def _analyse(state, raw_url: str):
    """Validate, parse, score and explain a URL. Never contacts the URL."""
    # -- Server-side validation (client validation is never trusted) ----------
    settings = state.settings
    verdict = validate_url_input(raw_url, settings.max_url_length)
    if not verdict.ok:
        raise HTTPException(
            status_code=400,
            detail={"code": verdict.error_code, "message": verdict.message},
        )
    url = verdict.cleaned_url  # type: ignore[assignment]

    # -- Model availability: explicit error, never a fallback prediction ------
    if state.inference_service is None:
        raise HTTPException(
            status_code=503,
            detail={
                "code": "model_unavailable",
                "message": state.model_error or (
                    "The trained model is not available. Train it with the "
                    "documented pipeline before scanning."
                ),
            },
        )

    # -- Parse (NO network request - the destination is never contacted) ------
    try:
        parsed = parse_url(url)
    except URLValidationError as exc:
        raise HTTPException(
            status_code=400, detail={"code": "invalid_url", "message": str(exc)}
        ) from exc

    # -- Genuine inference ------------------------------------------------------
    try:
        prediction = state.inference_service.predict(url)
    except InferenceError as exc:
        logger.error("Inference failed for %s: %s", redact_url(url), exc)
        raise HTTPException(
            status_code=503,
            detail={
                "code": "inference_failed",
                "message": "The model failed to produce a prediction. No result is returned.",
            },
        ) from exc

    # -- Reputation context (offline list; no network request) ------------------
    threat_intel = state.reputation_service.check(url)
    adjustment = None
    if (
        threat_intel.get("status") == "established_domain"
        and prediction["classification"] != "likely_benign"
    ):
        # The model reads only the URL text and was trained with almost no
        # legitimate sign-in pages, so it over-flags them on large sites.
        # Its own score and explanation are kept and shown unchanged.
        adjustment = {
            "model_classification": prediction["classification"],
            "reason": (
                f"The model alone rated this link {_BAND_NAMES[prediction['classification']]}, "
                f"but its real domain is {threat_intel.get('matched_domain')}, one of the most "
                f"widely linked sites on the web. {_likely_cause(url)} so the verdict was "
                "lowered to likely benign."
            ),
        }

    # -- Explanation -------------------------------------------------------------
    try:
        explanation = state.explanation_builder(
            url=url,
            parsed=parsed,
            features=prediction["features"],
            probability=prediction["probability_phishing"],
            classification=prediction["classification"],
            binary_prediction=prediction["binary_prediction"],
            is_uncertain=prediction["is_uncertain"],
            pipeline=state.inference_service._pipeline,
        )
    except Exception:  # noqa: BLE001 - explanation failure must not fake results
        logger.exception("Explanation generation failed")
        raise HTTPException(
            status_code=500,
            detail={
                "code": "explanation_failed",
                "message": "The classification succeeded but explanation generation failed.",
            },
        )

    if adjustment is not None:
        domain = threat_intel.get("matched_domain")
        explanation["recommended_actions"] = [
            f"Before entering a password, check that the address bar shows {domain} "
            "(or a subdomain of it) and nothing else around it.",
            "If this link came in an unexpected email or message, open the site from "
            "your own bookmark or by typing the address instead of following the link.",
            "If a page on this site asks for details it would not normally need, stop "
            "and contact the service through its official app or website.",
        ]
        prediction = {**prediction, "classification": "likely_benign"}

    # -- Notes about the link (never change the verdict) --------------------
    notices = []
    notice = click_id_notice(url, lambda u: _score_or_none(state, u))
    if notice is not None:
        notices.append(notice)

    return url, parsed, prediction, explanation, threat_intel, adjustment, notices


_SIGNIN_WORDS = ("login", "log-in", "signin", "sign-in", "logon", "account", "auth", "password", "verify")


def _likely_cause(url: str) -> str:
    """Why a large site's link looked risky to the model, for the adjustment reason."""
    if find_click_ids(url):
        return (
            "Links carrying a click-tracking code from a search engine or social network "
            "often look like phishing to a model that reads only the address,"
        )
    if any(w in url.lower() for w in _SIGNIN_WORDS):
        return (
            "Sign-in and account pages of large sites often look like phishing to a model "
            "that reads only the address,"
        )
    return "Pages of large sites sometimes look like phishing to a model that reads only the address,"


def _score_or_none(state, url: str) -> int | None:
    """Score another form of the submitted URL with the same model, for a note only."""
    try:
        return int(state.inference_service.predict(url)["risk_score"])
    except Exception:  # noqa: BLE001 - a note must never break the scan
        logger.warning("Could not score the comparison URL for a note")
        return None


_BAND_NAMES = {
    "high_risk": "high risk",
    "suspicious": "suspicious",
    "likely_benign": "likely benign",
}


def _build_result(
    state, record, url, parsed, prediction, explanation, scan_timestamp,
    threat_intel, adjustment, notices,
) -> ScanResult:
    features = prediction["features"]
    if threat_intel.get("provider") == "none":
        source_note = "No reputation source is configured; the verdict is from the local model only."
    else:
        source_note = (
            "Reputation context comes from an offline list of long-established domains, "
            "not a live threat-intelligence feed; new or compromised sites are not covered."
        )
    return ScanResult(
        scan_id=record["id"],
        url=url,
        scheme_was_inferred=parsed.scheme_was_inferred,
        classification=prediction["classification"],
        binary_prediction=prediction["binary_prediction"],
        risk_score=prediction["risk_score"],
        model_probability=round(prediction["probability_phishing"], 6),
        is_uncertain=prediction["is_uncertain"],
        observed_features=[
            {"name": k, "value": v, "description": FEATURE_DESCRIPTIONS.get(k, k)}
            for k, v in features.items()
        ],
        explanation=explanation,
        threat_intelligence=threat_intel,
        verdict_adjustment=adjustment,
        notices=notices,
        model_version=state.inference_service.model_version,
        model_id=state.inference_service.model_id,
        selected_model=state.inference_service.selected_model,
        feature_schema_version=state.inference_service.feature_schema_version,
        scan_timestamp=scan_timestamp,
        scan_duration_ms=prediction["duration_ms"],
        limitations=[
            "A benign prediction does not guarantee the URL is safe.",
            "A phishing prediction is an estimate, not a confirmed threat.",
            "URL-only analysis cannot see page content or server behaviour.",
            source_note,
        ],
    )
