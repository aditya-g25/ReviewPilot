from __future__ import annotations

from datetime import datetime
from enum import Enum
from typing import Literal, Optional
from pydantic import BaseModel, Field


class DataSource(str, Enum):
    DEMO = "demo"
    LIVE = "live"


class Severity(str, Enum):
    CRITICAL = "critical"
    HIGH = "high"
    MEDIUM = "medium"
    LOW = "low"
    INFO = "info"


class TriageTier(str, Enum):
    SLM_RESOLVED = "slm_resolved"
    LLM_ESCALATED = "llm_escalated"


class PipelineStageStatus(str, Enum):
    PENDING = "pending"
    RUNNING = "running"
    COMPLETED = "completed"
    SKIPPED = "skipped"
    FAILED = "failed"


class PipelineStage(BaseModel):
    id: str
    name: str
    description: str
    status: PipelineStageStatus
    duration_ms: Optional[int] = None
    summary: Optional[str] = None


class Finding(BaseModel):
    # Canonical fields requested
    finding_id: str
    file_path: str
    line_number: int
    category: Literal[
        "Correctness",
        "Security",
        "Code Quality",
        "Complexity",
        "Performance",
        "Boundary Conditions",
    ]
    severity: Severity
    description: str
    detected_by: Literal[
        "Static Analysis",
        "SLM-Supported",
        "LLM-Generated",
        "Independently Validated",
    ]
    slm_decision: str
    llm_analysis: Optional[str] = None
    generated_test: Optional[str] = None
    validation_status: Literal[
        "CONFIRMED",
        "SUPPORTED",
        "UNVERIFIED",
        "REJECTED",
        "TEST FAILED",
    ]
    recommendation: str

    # UI compatibility fields
    id: str
    review_id: str
    function_name: str
    line_start: int
    line_end: int
    tool: Literal["ruff", "bandit", "radon", "python_ast"]
    rule_id: str
    title: str
    confidence: float = Field(ge=0.0, le=1.0)
    triage_tier: TriageTier
    slm_assessment: str
    llm_escalation_reason: Optional[str] = None
    llm_deep_analysis: Optional[str] = None
    code_snippet: str
    suggested_patch: Optional[str] = None
    detection_origin: Optional[str] = None
    why_problem: Optional[str] = None
    model_used: Optional[str] = None
    routing_basis: Optional[str] = None
    model_latency_ms: Optional[int] = None
    token_usage: Optional[int] = None
    estimated_cost_usd: Optional[float] = None
    model_status: Optional[str] = None
    evidence_verified: bool = False
    data_source: DataSource = DataSource.LIVE


class GeneratedTest(BaseModel):
    id: str
    review_id: str
    finding_id: Optional[str] = None
    file_path: str
    test_name: str
    target_function: str
    test_code: str
    sandbox_status: Literal["passed", "failed", "error", "not_run", "simulated"]
    execution_time_ms: Optional[int] = None
    stdout: str = ""
    stderr: str = ""
    sandbox_isolation: str = "docker://python:3.12-slim (network=none, read-only)"
    data_source: DataSource = DataSource.LIVE


class CodeReview(BaseModel):
    id: str
    repo_full_name: str
    pr_number: int
    pr_title: str
    author: str
    branch_head: str
    branch_base: str
    commit_sha: str
    created_at: datetime
    status: Literal["completed", "in_progress", "failed"]
    data_source: DataSource
    changed_files: list[str]
    changed_functions: list[str]
    pipeline_stages: list[PipelineStage]
    findings_count: int
    slm_resolved_count: int
    llm_escalated_count: int
    tests_generated_count: int
    tests_passed_count: int
    estimated_cost_usd: float
    total_duration_ms: int
    report_markdown: str
    autonomous_merge_blocked: bool = True


class Repository(BaseModel):
    id: str
    full_name: str
    url: Optional[str] = None
    default_branch: str
    python_version: str
    webhook_active: bool
    last_reviewed_at: Optional[datetime] = None
    total_reviews: int = 0
    avg_escalation_rate: float = 0.0
    tools_enabled: list[str]
    data_source: DataSource = DataSource.LIVE


class AddRepositoryRequest(BaseModel):
    full_name: str = Field(min_length=3)
    url: Optional[str] = None
    default_branch: str = "main"
    python_version: str = "3.12"


class SettingsConfig(BaseModel):
    slm_model: str = "qwen2.5-coder:3b"
    llm_model: str = "claude-3.7-sonnet / gpt-4o"
    ollama_base_url: str = "http://localhost:11434"
    escalation_confidence_threshold: float = Field(default=0.78, ge=0.1, le=0.99)
    max_cyclomatic_complexity: int = Field(default=10, ge=1, le=50)
    enable_ruff: bool = True
    enable_bandit: bool = True
    enable_radon: bool = True
    enable_python_ast: bool = True
    docker_sandbox_enabled: bool = True
    docker_image: str = "python:3.12-slim"
    docker_timeout_seconds: int = Field(default=30, ge=5, le=120)
    autonomous_merge_allowed: bool = False
    autonomous_code_modification_allowed: bool = False


class NewReviewRequest(BaseModel):
    repo_full_name: str = Field(min_length=3, examples=["acme/payment-gateway"])
    pr_number: int = Field(ge=1, default=1)
    pr_title: str = Field(min_length=2, default="Python Code Review")
    author: str = "local-analyst"
    branch_head: str = "main"
    branch_base: str = "main"
    file_path: str = "src/service.py"
    python_code: str = ""
    run_sandbox_tests: bool = True
    use_github_pr: bool = False


class GitHubStatusResponse(BaseModel):
    connected: bool
    username: Optional[str] = None
    avatar_url: Optional[str] = None
    auth_mode: Optional[str] = None
    oauth_configured: bool = False


class GitHubTokenRequest(BaseModel):
    token: str = Field(min_length=10)


class ToolAvailability(BaseModel):
    python_ast: bool = True
    ruff: bool = False
    bandit: bool = False
    radon: bool = False
    pytest: bool = False
    docker: bool = False
    ollama: bool = False


class ReviewDetailResponse(BaseModel):
    review: CodeReview
    findings: list[Finding]
    tests: list[GeneratedTest]


class AnalyticsResponse(BaseModel):
    total_reviews: int
    total_findings: int
    slm_resolved_count: int
    llm_escalated_count: int
    escalation_percentage: float
    total_tests: int
    tests_passed: int
    avg_duration_ms: float
    total_estimated_cost_usd: float
    severity_distribution: dict[str, int]
    tool_distribution: dict[str, int]


class ModelGatewayStatus(BaseModel):
    ollama_reachable: bool
    ollama_base_url: str
    slm_model: str
    llm_provider: str
    llm_model: str
    llm_configured: bool
    escalation_confidence_threshold: float


class SLMHealthResponse(BaseModel):
    reachable: bool
    model_available: bool
    base_url: str
    configured_model: str
    installed_models: list[str]
    error: Optional[str] = None


class SLMAnalyzeRequest(BaseModel):
    code: str = Field(min_length=1)
    task: str = "Review this Python code for bugs, security risks, and code quality issues."


class SLMAnalyzeResponse(BaseModel):
    status: str
    model: str
    base_url: str
    analysis: Optional[str] = None
    latency_ms: int
    token_usage: Optional[int] = None
    error: Optional[str] = None


class LLMHealthResponse(BaseModel):
    reachable: bool
    configured: bool
    model_available: bool
    base_url: str
    configured_model: str
    error: Optional[str] = None


class LLMAnalyzeRequest(BaseModel):
    code: str = Field(min_length=1)
    task: str = "Perform a deep Python code review focusing on security, correctness, and edge cases."


class LLMAnalyzeResponse(BaseModel):
    status: str
    model: str
    base_url: str
    analysis: Optional[str] = None
    latency_ms: int
    token_usage: Optional[int] = None
    error: Optional[str] = None
