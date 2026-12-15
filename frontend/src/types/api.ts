/* Typed mirrors of the FastAPI response schemas (see backend/app/schemas). */

export type Classification = "likely_benign" | "suspicious" | "high_risk";
export type BinaryPrediction = "phishing" | "benign";

export interface ObservedCharacteristic {
  label: string;
  detail: string;
  severity: "high" | "medium" | "low" | "info";
}

export interface ModelContribution {
  feature: string;
  feature_label: string;
  feature_value: number | string | null;
  contribution: number;
  direction: "toward_phishing" | "toward_benign";
}

export interface ModelEvidence {
  method: "tree_path" | "tree_path_log_odds" | "coefficient_log_odds" | "rule_based_fallback";
  method_description: string;
  bias: number | null;
  probability_check: {
    decomposition_sum: number;
    predict_proba: number;
    exact: boolean;
  } | null;
  contributions: Record<string, number>;
  top_contributions: ModelContribution[];
  disclaimer: string;
}

export interface Explanation {
  summary: string;
  observed_characteristics: ObservedCharacteristic[];
  model_evidence: ModelEvidence;
  risk_interpretation: string;
  recommended_actions: string[];
  cannot_determine: string[];
}

export interface ThreatIntelligenceStatus {
  provider: string;
  status:
    | "confirmed_match"
    | "established_domain"
    | "shared_hosting"
    | "external_redirect"
    | "no_match"
    | "unknown"
    | "unavailable";
  message: string;
  matched_domain?: string | null;
  source?: string | null;
}

/** Present when reputation context changed the model's band. */
/** Something about the link that affects how to read the verdict. Never changes it. */
export interface ScanNotice {
  code: string;
  title: string;
  message: string;
  score_without?: number | null;
}

export interface VerdictAdjustment {
  model_classification: Classification;
  reason: string;
}

export interface FeatureValue {
  name: string;
  value: number;
  description: string;
}

export interface ScanResult {
  scan_id: string;
  url: string;
  scheme_was_inferred: boolean;
  classification: Classification;
  binary_prediction: BinaryPrediction;
  risk_score: number;
  model_probability: number;
  is_uncertain: boolean;
  observed_features: FeatureValue[];
  explanation: Explanation;
  threat_intelligence: ThreatIntelligenceStatus;
  /** Missing on results saved before the reputation layer existed. */
  verdict_adjustment?: VerdictAdjustment | null;
  notices?: ScanNotice[];
  model_version: string;
  model_id: string;
  selected_model: string;
  feature_schema_version: string;
  scan_timestamp: string;
  scan_duration_ms: number;
  history_saved: boolean;
  limitations: string[];
}

export interface ApiError {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface ModelInfo {
  model_id: string;
  model_version: string;
  trained_at: string;
  selected_model: string;
  selection_reason: string;
  feature_schema_version: string;
  n_features: number;
  probability_meaning: string;
  classification_bands: Record<
    string,
    { min_probability: number; description?: string }
  >;
  uncertain_band: { lower: number; upper: number };
  dataset: {
    source: string;
    retrieved: string;
    prepared_records: number;
    class_distribution: { phishing: number; legitimate: number };
  };
  training_config: Record<string, unknown>;
  test_metrics: TestMetrics | Record<string, never>;
  evaluation_available: boolean;
  evaluation_notes: string[];
}

export interface TestMetrics {
  accuracy: number;
  precision: number;
  recall: number;
  f1: number;
  roc_auc: number | null;
  pr_auc: number | null;
  confusion_matrix: { tn: number; fp: number; fn: number; tp: number };
  specificity?: number;
  mcc?: number;
  brier?: number;
}

export interface FullMetrics extends ModelInfo {
  split_sizes: { train: number; validation: number; test: number; cv_folds?: number; scheme?: string };
  validation_comparison: Record<
    string,
    {
      accuracy: number;
      precision: number;
      recall: number;
      f1: number;
      roc_auc: number | null;
      pr_auc: number | null;
    }
  >;
  majority_baseline_validation_accuracy: number;
  domain_grouped_evaluation: {
    description: string;
    n_train: number;
    n_holdout: number;
    n_unique_domains_holdout: number;
    metrics: TestMetrics;
  };
  out_of_source_checks: Record<string, unknown>;
  /* Present in metrics from model 3.x onwards; every page treats them as optional. */
  test_metrics_ci95?: Record<string, [number, number]>;
  random_split_comparison?: {
    model: string;
    protocol: string;
    pr_auc: number;
    f1: number;
    accuracy: number;
    pr_auc_inflation_vs_grouped: number;
  }[];
  robustness_meaning_preserving_edits?: Record<string, number | string>[];
  calibration?: { brier: number; ece: number };
  explainability?: { method: string; urls_checked: number; max_abs_error: number; mean_explanation_ms: number };
  evaluation_notes: string[];
}

/** GET /api/history/{id}: the stored row, with the full scan result (when
    the store kept it) nested under `result`. */
export interface StoredScan extends HistoryItem {
  result: ScanResult | null;
}

export interface HistoryItem {
  id: string;
  created_at: string;
  url: string;
  classification: Classification;
  binary_prediction: BinaryPrediction;
  risk_score: number;
  probability: number;
  model_version: string;
}

export interface HistoryResponse {
  scans: HistoryItem[];
  total: number;
  limit: number;
  offset: number;
  history_mode: string;
}

export interface DashboardData {
  history_mode: string;
  total_scans: number;
  by_classification: Record<Classification, number>;
  latest_scan_at: string | null;
  recent_scans: HistoryItem[];
  classification_distribution: { classification: string; count: number }[];
  model: {
    available: boolean;
    model_id?: string;
    model_version?: string;
    selected_model?: string;
    trained_at?: string;
    test_metrics?: TestMetrics;
    evaluation_available?: boolean;
  };
  generated_at: string;
}

export interface ReadyData {
  ready: boolean;
  model_available: boolean;
  model_message: string | null;
  history_mode: string;
  checks: Record<string, boolean>;
}

export interface ProfileResponse {
  display_name: string | null;
  created_at: string | null;
  updated_at: string | null;
  profile_source?: string;
}
