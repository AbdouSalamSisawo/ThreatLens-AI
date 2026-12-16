# Model Card — ThreatLens Phishing URL Classifier

| | |
|---|---|
| **Model ID** | `threatlens-phishing-url-classifier` |
| **Version** | 5.0.0, deployed 2026-12-13 (UTC training timestamp in `backend/artifacts/model_metadata.json`) |
| **Model** | Histogram gradient boosting (`HistGradientBoostingClassifier`): 200 trees, learning rate 0.034, up to 63 leaves and depth 10 per tree, `min_samples_leaf=5`, L2 regularisation 0.84. Same configuration as v3; v5 adds 1,125 genuine sign-in URLs to training at sample weight 0.15 |
| **Framework** | scikit-learn 1.6.1 (pinned in the backend and the research project's requirements) |
| **Feature schema** | 2.0.0 — 57 lexical features computed on a canonical form of the URL |
| **Size / speed** | 0.6 MB; about 15 ms to score and about 25 ms to explain a URL on one CPU core |
| **Produced by** | `notebooks/v5_weighted_signin.ipynb`, which builds on the study notebook `notebooks/threatlens_phishing_url_detection.ipynb`, in the separate Phishing-url-detection-ML project |
| **Artefacts** | `backend/artifacts/phishing_model.joblib`, `model_metadata.json`, `metrics.json`, `feature_schema.json` |

Figures marked v5 come from the v5 notebook (`reports/v5/` in the research project). The model comparison, leakage and robustness results were measured for v3's configuration, which v5 shares, and come from the study notebook (`reports/`).

## 1. Purpose

Estimate how closely a URL string matches the phishing patterns in the training corpus, as one input to an explainable screening workflow. It is an aid to a human decision, never an automated block/allow mechanism.

## 2. Intended users and prohibited uses

Campus awareness demos, security education, and users of the ThreatLens web application (students, staff, non-technical users).

**Prohibited:** automated blocking or gatekeeping of network traffic; legal or compliance decisions; declaring a URL confirmed malicious or confirmed safe; scanning URLs on behalf of third parties at scale.

## 3. Training data

- Hannousse & Yahiouche phishing-URL corpus ([arXiv:2010.12847](https://arxiv.org/abs/2010.12847), *Engineering Applications of Artificial Intelligence* 104, 2021), redistributed as `pirocheto/phishing-url` on Hugging Face, CC-BY-4.0. The snapshot was retrieved on 2026-10-29 and is checksum-verified (`data/README.md` in the research project).
- 11,430 records loaded; 11,203 kept after removing 227 canonical duplicates. No records had invalid labels, unparsable URLs or label conflicts.
- 5,488 phishing / 5,715 legitimate, from 2,599 and 3,903 registrable domains respectively.
- Only the raw `url` and `status` fields are used. The dataset's 87 pre-computed features are discarded, because the API can only compute features from the URL.
- **Known artefact:** 67% of legitimate but only 21% of phishing URLs start with `www.` (a result of crawling). Canonical features neutralise it (§6).
- **v5 addition:** 1,125 genuine sign-in and account URLs of 620 long-established domains (Common Crawl, September 2020, the corpus's era), added to the legitimate class at sample weight 0.15. The weight was chosen by cross-validation on development data under a rule committed before training (`docs/v5_protocol.md` in the research project).

## 4. Features

57 lexical features from the shared module `backend/app/services/feature_extractor.py`, the same code used at inference. Six families: **length**, **character composition**, **host structure** (including how random the main domain name looks and domain endings hidden in subdomains), **scheme/path/query** (including embedded `http`, page extensions and home-page detection), **word statistics**, and **curated lexicons** (shorteners, high-abuse TLDs, urgency tokens, brand impersonation).

Every feature is computed on a **canonical URL**: scheme and host lower-cased, one leading `www.` removed, and an empty path written as `/`. These edits never change where a link leads, so they cannot change a prediction.

## 5. Methodology

1. **Domain-disjoint hold-out.** 20% of URLs (2,110 from 1,288 domains) form a test set that shares no registrable domain with the development set (`StratifiedGroupKFold`, seed 42).
2. **Comparison.** Eight learners plus a majority baseline and a hand-written red-flag rule, compared under 5-fold domain-grouped CV on the development set. PR-AUC is the primary metric.
3. **Tuning.** Randomised search for logistic regression (30 configurations), random forest and extra trees (40 each) and gradient boosting (60), on the same grouped folds.
4. **Statistics.** 3 × 5 repeated grouped CV with Nadeau–Bengio corrected resampled *t*-tests.
5. **Selection rule** (fixed before tuning). Only models with exact per-URL explanations are eligible: all four tuned families since gradient boosting gained an exact decomposition. Pick the highest PR-AUC; prefer logistic regression only if it is within 0.01 and not significantly worse.
6. **Single test evaluation**, with 95% CIs from a domain-cluster bootstrap (2,000 replicates).
7. **Deployment fit.** The same configuration is refit on all 11,203 URLs plus the 1,125 weighted sign-in URLs.
8. **v5 deployment rule** (fixed before training). v5 had to cut false alarms on new sign-in pages by at least 10 points while losing at most 0.01 PR-AUC, 2 points of test recall and 3 points of recall on each of two OpenPhish sets, against the same configuration without the added URLs (which reproduces v3 exactly). It met all five.

## 6. Results

**Model selection (repeated grouped CV, PR-AUC):** **gradient boosting 0.932 (selected)** · random forest 0.925 · extra trees 0.920 · logistic regression 0.901. Gradient boosting is significantly better than each of the others (*p* = 0.047, 0.015, 0.006). Exact explainability costs nothing.

**Held-out test set: 2,110 URLs from unseen domains, threshold 0.5 (v5)**

| Metric | v5 | 95% CI | v3 |
|---|---|---|---|
| PR-AUC | 0.939 | 0.914–0.958 | 0.945 |
| ROC-AUC | 0.945 | 0.926–0.961 | 0.950 |
| Accuracy | 0.879 | 0.851–0.906 | 0.887 |
| Precision | 0.879 | 0.839–0.914 | 0.882 |
| Recall | 0.845 | 0.806–0.879 | 0.861 |
| Specificity | 0.907 | 0.869–0.939 | 0.908 |
| F1 | 0.862 | 0.829–0.890 | 0.871 |
| MCC | 0.755 | 0.700–0.803 | 0.770 |
| Confusion matrix | TN 1,060 · FP 109 · FN 146 · TP 795 | | TN 1,061 · FP 108 · FN 131 · TP 810 |

**Genuine sign-in pages (v5's reason to exist):** 397 sign-in URLs of 240 sites ranked above 10,000 in the Majestic Million, never used in training. The v3 configuration flags 83.6% (79.7–86.9%); v5 flags 19.4% (15.8–23.6%) in evaluation and the deployed refit 22.9%. The recall v5 gives up is on phishing URLs that use sign-in words: 89.6% against 95.8% for v3 (192 test URLs).

**Robustness and generalisation**

| Check | Result | Interpretation |
|---|---|---|
| Add/remove `www.` (validation URLs) | **0%** of decisions flip (24% with the schema-1 features on raw URLs) | Canonical features remove a free evasion route |
| Add/remove trailing slash on home pages | **0%** flip (11–19% on raw URLs) | Same |
| Random 5-fold split instead of domain-grouped | PR-AUC +0.032 | Random splits overstate performance through domain memorisation |
| Dataset's official train/test split | PR-AUC +0.031; 49% of its test URLs share a domain with training | The official split leaks domains too |
| OpenPhish feed, 300 URLs not in the corpus (snapshot of 29 October 2026) | 90.0% flagged (deployed model) | Optimistic: 121 of the 300 URLs are on one hosting domain, `pages.dev`. With corpus domains removed and at most three URLs per domain, v5's recall in evaluation is 80.5% (95% CI 73.1–87.1%) |
| OpenPhish feed, 927 URLs from 27 Nov – 13 Dec 2026 | 71.1% flagged (deployed model; in evaluation v5 69.5%, v3 69.6%) | Sampled with at most three URLs per domain. Not caused by v5. Not comparable with the uncapped 90.0% above |
| Majestic top 1,000 domains (`https://<domain>`) | 1.3% flagged (deployed model) | Mostly genuine login and content hosts of large platforms |

**Previous versions for comparison:** v3.0.0 (the same model without the sign-in URLs) is in the table above. v4.0.0 (sign-in URLs at full weight) was rejected before deployment: false alarms on sign-in pages fell to 4.6% but recall fell 3.8 points. v2.0.0 (Extra Trees, 33 features) scored test PR-AUC 0.928, recall 0.771, OpenPhish 79% and Majestic 3.1%.

## 7. Output semantics

- `predict_proba` gives an **estimated model probability** for the phishing class. It is **not a calibrated probability**: no calibration step was applied, and it is not a measured probability of criminal activity. On the test set the scores are close to the observed phishing rates (v5: Brier 0.089, ECE 0.027), but that set is about half phishing. Real traffic has far less phishing, so the scores cannot be read as real-world risk.
- Bands: `likely_benign` < 0.50 · `suspicious` 0.50–0.80 · `high_risk` ≥ 0.80 · *uncertain* flag at 0.35–0.65.
- Observed phishing rate per band on the test set (measured for v3): high risk 95.3%, suspicious 70.7%, **likely benign 11.0%**. "Likely benign" is not "safe".
- The uncertain flag fires on 11.2% of test URLs (v3); accuracy is 0.57 inside the band and 0.93 outside.
- Risk score = round(probability × 100). It is a display of the model output, not a risk measurement.

## 8. Explanations

Exact decision-path decomposition in **log-odds**. Every tree node is given its expected output, the training-sample-weighted mean of the leaf values below it. Along the path a URL takes through each tree, each change in expected output is attributed to the feature that made the split, and the changes are summed over all 200 trees. The bias is the average log-odds of the training data. Then sigmoid(bias + Σ contributions) equals `predict_proba`: on 500 test URLs the maximum error was 0.0 (checked again for v5), and each feature's contribution averages to zero over the training data.

Until 16 December 2026 the app computed a wrong expected output for the root of each tree. The contributions still added up to the right score, so the exactness check passed, but the first split of every tree was credited with the wrong amount. Scores and verdicts were not affected. A test now compares the contributions with the SHAP library's path method (`backend/tests/test_inference.py`).

The backend shows the decomposition only when it reproduces the model's probability on that request. Rule-derived "observed characteristics" are always shown separately from model contributions.

## 9. Known limitations and failure modes

- **Short look-alike domains.** Bare domains such as `google-apps[.]cz` carry little lexical evidence. FNR is 41% in the shortest length quartile, against 14% overall. A URL-only model cannot tell which brand a short domain imitates.
- **Genuine sign-in pages, reduced but not solved.** In the corpus only 0.8% of legitimate URLs contain sign-in vocabulary, against 22.5% of phishing URLs, so v3 flagged about 84% of genuine sign-in pages (and Google's real sign-in URL at 0.96). v5 lowers this to about 20–23% on sites it never saw (Google's sign-in URL now scores 0.13), and the offline established-domain list removes most of the rest for the top 10,000 sites (see [reputation-layer.md](reputation-layer.md)). About one in five sign-in pages of smaller sites is still flagged.
- **Phishing that imitates sign-in pages.** The price of v5: recall on phishing URLs with sign-in words fell from 95.8% to 89.6% on the test set. From the address alone, a genuine and a fake sign-in page can look nearly the same.
- **Recent phishing.** On OpenPhish URLs from 27 November to 13 December 2026 the model flags about 71%, so it misses more than one in four. An earlier version of this card compared this with 90% on the October snapshot and called the gap drift. That was wrong: the two sets are only weeks apart and were sampled differently, so the gap says nothing about change over time. Recall is lowest on bare home pages.
- **One corpus from about 2020, balanced 50/50.** Real traffic is mostly legitimate, so precision in deployment will be lower.
- **Rare red flags.** Punycode, non-standard ports, executable downloads and credentials-in-URL almost never occur in the corpus, so the model has barely learned them.
- **Approximate domains.** Registrable domains use a small suffix list, not the full Public Suffix List.
- **Limited adversarial testing.** Only three meaning-preserving edits were tested; attackers can adapt URLs in other ways.
- **Test-set reuse.** Feature schema 2.0.0 was designed after an earlier iteration of the study had seen the test set (guided by development-set experiments, not test scores).

## 10. Versioning and integrity

- The feature schema version (2.0.0) is stored in the artefacts and checked against the code. The API refuses to serve on a mismatch, so models built on schema 1.x are refused.
- Only artefacts produced by this repository's notebook are loaded. Downloaded serialised models are treated as untrusted.
- Retraining: run the research project's study notebook, then `notebooks/v5_weighted_signin.ipynb`, both with `THREATLENS_BACKEND` set to this repository's `backend/` folder. They check that their copy of the feature extractor matches the backend; the v5 notebook writes all four artefacts into `backend/artifacts/` only if the deployment rule passes, and runs `backend/scripts/validate_model.py`. Running the study notebook alone installs v3.
