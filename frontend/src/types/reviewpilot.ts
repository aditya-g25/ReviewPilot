export type DataSource = 'demo' | 'live';
export type Severity = 'critical' | 'high' | 'medium' | 'low' | 'info';
export type TriageTier = 'slm_resolved' | 'llm_escalated';
export type PipelineStageStatus = 'pending' | 'running' | 'completed' | 'skipped' | 'failed';
export type AnalyzerTool = 'ruff' | 'bandit' | 'radon' | 'python_ast';
export type FindingCategory =
  | 'Correctness'
  | 'Security'
  | 'Code Quality'
  | 'Complexity'
  | 'Performance'
  | 'Boundary Conditions';
export type DetectionOrigin =
  | 'Static Analysis'
  | 'SLM-Supported'
  | 'LLM-Generated'
  | 'Independently Validated';
export type ValidationStatus =
  | 'CONFIRMED'
  | 'SUPPORTED'
  | 'UNVERIFIED'
  | 'REJECTED'
  | 'TEST FAILED';

export type NavSection =
  | 'overview'
  | 'new-review'
  | 'repositories'
  | 'history'
  | 'findings'
  | 'routing'
  | 'tests'
  | 'analytics'
  | 'settings';

export interface PipelineStage {
  id: string;
  name: string;
  description: string;
  status: PipelineStageStatus;
  duration_ms?: number | null;
  summary?: string | null;
}

export interface Finding {
  id: string;
  review_id: string;
  file_path: string;
  function_name: string;
  line_start: number;
  line_end: number;
  tool: AnalyzerTool;
  rule_id: string;
  title: string;
  description: string;
  severity: Severity;
  confidence: number;
  triage_tier: TriageTier;
  slm_assessment: string;
  llm_escalation_reason?: string | null;
  llm_deep_analysis?: string | null;
  code_snippet: string;
  suggested_patch?: string | null;
  category?: FindingCategory;
  detection_origin?: DetectionOrigin;
  validation_status?: ValidationStatus;
  why_problem?: string;
  recommendation?: string;
  model_used?: string | null;
  routing_basis?: string | null;
  model_latency_ms?: number | null;
  token_usage?: number | null;
  estimated_cost_usd?: number | null;
  model_status?: string | null;
  evidence_verified: boolean;
  data_source: DataSource;
}

export interface GeneratedTest {
  id: string;
  review_id: string;
  finding_id?: string | null;
  file_path: string;
  test_name: string;
  target_function: string;
  test_code: string;
  sandbox_status: 'passed' | 'failed' | 'error' | 'not_run' | 'simulated';
  execution_time_ms?: number | null;
  stdout: string;
  stderr: string;
  sandbox_isolation: string;
  data_source: DataSource;
}

export interface CodeReview {
  id: string;
  repo_full_name: string;
  pr_number: number;
  pr_title: string;
  author: string;
  branch_head: string;
  branch_base: string;
  commit_sha: string;
  created_at: string;
  status: 'completed' | 'in_progress' | 'failed';
  data_source: DataSource;
  changed_files: string[];
  changed_functions: string[];
  pipeline_stages: PipelineStage[];
  findings_count: number;
  slm_resolved_count: number;
  llm_escalated_count: number;
  tests_generated_count: number;
  tests_passed_count: number;
  estimated_cost_usd: number;
  total_duration_ms: number;
  report_markdown: string;
  autonomous_merge_blocked: boolean;
}

export interface Repository {
  id: string;
  full_name: string;
  url?: string | null;
  default_branch: string;
  python_version: string;
  webhook_active: boolean;
  last_reviewed_at?: string | null;
  total_reviews: number;
  avg_escalation_rate: number;
  tools_enabled: string[];
  data_source: DataSource;
}

export interface SettingsConfig {
  slm_model: string;
  llm_model: string;
  escalation_confidence_threshold: number;
  max_cyclomatic_complexity: number;
  enable_ruff: boolean;
  enable_bandit: boolean;
  enable_radon: boolean;
  enable_python_ast: boolean;
  docker_sandbox_enabled: boolean;
  docker_image: string;
  docker_timeout_seconds: number;
  autonomous_merge_allowed: boolean;
  autonomous_code_modification_allowed: boolean;
}

export interface NewReviewRequest {
  repo_full_name: string;
  pr_number: number;
  pr_title: string;
  author?: string;
  branch_head: string;
  branch_base: string;
  file_path: string;
  python_code: string;
  run_sandbox_tests: boolean;
  use_github_pr?: boolean;
}

export interface GitHubStatus {
  connected: boolean;
  username?: string | null;
  avatar_url?: string | null;
  auth_mode?: string | null;
  oauth_configured: boolean;
}

export interface GitHubRepoItem {
  id: string;
  full_name: string;
  url: string;
  private: boolean;
  default_branch: string;
  language: string;
}

export interface GitHubPullItem {
  number: number;
  title: string;
  author: string;
  branch_head: string;
  branch_base: string;
  head_sha: string;
  updated_at?: string;
  html_url?: string;
}

export interface GitHubPullPythonFile {
  filename: string;
  status: string;
  additions: number;
  deletions: number;
  patch: string;
  content: string;
}

export interface GitHubPullDetail {
  repo_full_name: string;
  pr_number: number;
  pr_title: string;
  author: string;
  branch_head: string;
  branch_base: string;
  head_sha: string;
  changed_files: string[];
  python_files: GitHubPullPythonFile[];
}

export interface ToolAvailability {
  python_ast: boolean;
  ruff: boolean;
  bandit: boolean;
  radon: boolean;
  pytest: boolean;
  docker: boolean;
}

export interface ReviewDetailResponse {
  review: CodeReview;
  findings: Finding[];
  tests: GeneratedTest[];
}
