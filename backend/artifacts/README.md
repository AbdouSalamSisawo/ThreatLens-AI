# Model artefacts

This directory holds the trained model artefacts exported by the separate
**Phishing-url-detection-ML** research project
(`notebooks/threatlens_phishing_url_detection.ipynb`, section 19). Run that
notebook with the environment variable `THREATLENS_BACKEND` pointing at this
`backend/` folder and it copies the artefacts here and validates them. The
deployed model (v5.0.0, from `notebooks/v5_weighted_signin.ipynb`) is
committed, so hosted builds ship exactly this model. Replacing it means
committing a new, validated set.

Expected files:

- `phishing_model.joblib`  - the fitted scikit-learn pipeline
- `model_metadata.json`    - model id/version, dataset provenance, bands, config
- `metrics.json`           - genuine held-out evaluation report
- `feature_schema.json`    - feature schema version + ordered feature names

Validate a set before serving it:

    python scripts/validate_model.py

The API refuses to serve predictions if artefacts are missing, unloadable, or
built against a different feature schema. Downloaded serialised models are
treated as untrusted and never auto-loaded.
