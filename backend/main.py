from __future__ import annotations

import json
import logging
import uuid
from datetime import datetime, timezone

logger = logging.getLogger("reviewpilot.api")

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import RedirectResponse

from db.database import dumps_json, execute_write, init_db, query_all
from models.schemas import (
    AddRepositoryRequest,
    AnalyticsResponse,
    CodeReview,
    DataSource,
    Finding,
    GeneratedTest,
    GitHubStatusResponse,
    GitHubTokenRequest,
    LLMAnalyzeRequest,
    LLMAnalyzeResponse,
    LLMHealthResponse,
    ModelGatewayStatus,
    NewReviewRequest,
    Repository,
    ReviewDetailResponse,
    SettingsConfig,
    SLMAnalyzeRequest,
    SLMAnalyzeResponse,
    SLMHealthResponse,
    ToolAvailability,
)
from modules.llm_client import get_llm_gateway_config
from modules.github_client import (
    GitHubAPIError,
    clear_github_token,
    create_oauth_authorize_url,
    exchange_code_for_token,
    fetch_authenticated_user,
    fetch_pull_request_python_files,
    get_oauth_config,
    get_stored_token,
    is_oauth_configured,
    list_accessible_repositories,
    list_repository_pulls,
    save_github_token,
    verify_oauth_state,
)
from modules.sandbox_runner import run_tests_in_docker_sandbox
from modules.static_analysis import detect_tool_availability
from services.ollama_service import (
    analyze_python_code_with_ollama,
    check_ollama_health,
)
from services.llm_service import (
    analyze_python_code_with_llm,
    check_llm_health,
)
from services.hybrid_engine import (
    execute_review_pipeline,
    load_findings_from_db,
    load_reviews_from_db,
    load_tests_from_db,
)
from services.store import store

init_db()

app = FastAPI(
    title="ReviewPilot AI API",
    description="Hybrid SLM–LLM Automated Code Review & Test Generation Platform (Read-Only)",
    version="0.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PUT"],
    allow_headers=["Content-Type", "Authorization"],
)


@app.get("/api/health")
def health_check() -> dict[str, str]:
    return {"status": "ok", "service": "reviewpilot-api"}


@app.get("/api/tools", response_model=ToolAvailability)
def get_tool_availability() -> ToolAvailability:
    return detect_tool_availability(store.settings.ollama_base_url)


@app.get("/api/models/status", response_model=ModelGatewayStatus)
def get_model_gateway_status() -> ModelGatewayStatus:
    avail = detect_tool_availability(store.settings.ollama_base_url)
    llm_cfg = get_llm_gateway_config()
    return ModelGatewayStatus(
        ollama_reachable=avail.ollama,
        ollama_base_url=store.settings.ollama_base_url,
        slm_model=store.settings.slm_model,
        llm_provider=llm_cfg["provider"],
        llm_model=llm_cfg["model"],
        llm_configured=llm_cfg["configured"],
        escalation_confidence_threshold=store.settings.escalation_confidence_threshold,
    )


@app.get("/api/models/slm/health", response_model=SLMHealthResponse)
def get_slm_health() -> SLMHealthResponse:
    health = check_ollama_health(store.settings.ollama_base_url, store.settings.slm_model)
    return SLMHealthResponse(**health)


@app.post("/api/models/slm/analyze", response_model=SLMAnalyzeResponse)
def analyze_with_slm_endpoint(payload: SLMAnalyzeRequest) -> SLMAnalyzeResponse:
    res = analyze_python_code_with_ollama(
        code=payload.code,
        task=payload.task,
        base_url=store.settings.ollama_base_url,
        model=store.settings.slm_model,
    )
    if res["status"] == "unavailable":
        raise HTTPException(status_code=503, detail=res["error"])
    if res["status"] == "timeout":
        raise HTTPException(status_code=504, detail=res["error"])
    if res["status"] in {"error", "invalid_response"}:
        raise HTTPException(status_code=502, detail=res["error"])
    return SLMAnalyzeResponse(**res)


@app.get("/api/models/llm/health", response_model=LLMHealthResponse)
def get_llm_health() -> LLMHealthResponse:
    health = check_llm_health()
    return LLMHealthResponse(**health)


@app.post("/api/models/llm/analyze", response_model=LLMAnalyzeResponse)
def analyze_with_llm_endpoint(payload: LLMAnalyzeRequest) -> LLMAnalyzeResponse:
    res = analyze_python_code_with_llm(code=payload.code, task=payload.task)
    status = res["status"]
    if status == "unconfigured":
        raise HTTPException(status_code=503, detail=res["error"])
    if status == "auth_error":
        raise HTTPException(status_code=401, detail=res["error"])
    if status == "rate_limited":
        raise HTTPException(status_code=429, detail=res["error"])
    if status == "model_not_found":
        raise HTTPException(status_code=404, detail=res["error"])
    if status == "timeout":
        raise HTTPException(status_code=504, detail=res["error"])
    if status in {"error", "invalid_response"}:
        raise HTTPException(status_code=502, detail=res["error"])
    return LLMAnalyzeResponse(**res)


@app.get("/api/repositories", response_model=list[Repository])
def list_repositories() -> list[Repository]:
    rows = query_all("SELECT * FROM repositories ORDER BY created_at DESC")
    reviews = load_reviews_from_db()
    repos: list[Repository] = []
    for r in rows:
        repo_reviews = [rev for rev in reviews if rev.repo_full_name == r["full_name"]]
        repos.append(
            Repository(
                id=r["id"],
                full_name=r["full_name"],
                url=r["url"],
                default_branch=r["default_branch"],
                python_version=r["python_version"],
                webhook_active=bool(r["webhook_active"]),
                last_reviewed_at=repo_reviews[0].created_at if repo_reviews else None,
                total_reviews=len(repo_reviews),
                avg_escalation_rate=0.0,
                tools_enabled=json.loads(r["tools_enabled_json"]),
                data_source=DataSource.LIVE,
            )
        )
    return repos


@app.post("/api/repositories", response_model=Repository, status_code=201)
def add_repository(payload: AddRepositoryRequest) -> Repository:
    repo_id = f"repo-{uuid.uuid4().hex[:8]}"
    url = payload.url or f"https://github.com/{payload.full_name}"
    now = datetime.now(timezone.utc).isoformat()
    tools = ["python_ast", "ruff", "bandit", "radon"]
    execute_write(
        """
        INSERT OR IGNORE INTO repositories (
            id, full_name, url, default_branch, python_version,
            webhook_active, tools_enabled_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """,
        (repo_id, payload.full_name, url, payload.default_branch, payload.python_version, 0, dumps_json(tools), now),
    )
    return Repository(
        id=repo_id,
        full_name=payload.full_name,
        url=url,
        default_branch=payload.default_branch,
        python_version=payload.python_version,
        webhook_active=False,
        total_reviews=0,
        avg_escalation_rate=0.0,
        tools_enabled=tools,
        data_source=DataSource.LIVE,
    )


@app.post("/api/review/start", response_model=ReviewDetailResponse, status_code=201)
def start_review(payload: NewReviewRequest) -> ReviewDetailResponse:
    try:
        if payload.use_github_pr and not payload.python_code.strip():
            token, _, _, _ = get_stored_token()
            if not token:
                raise HTTPException(
                    status_code=401,
                    detail="GitHub authentication required to fetch Pull Request files.",
                )
            if "/" not in payload.repo_full_name:
                raise HTTPException(status_code=400, detail="Invalid repository full name.")
            owner, repo = payload.repo_full_name.split("/", 1)
            pr_data = fetch_pull_request_python_files(token, owner, repo, payload.pr_number)
            py_files = pr_data["python_files"]
            if not py_files:
                raise HTTPException(
                    status_code=400,
                    detail="No modified Python (.py) files found in this Pull Request.",
                )
            first_file = py_files[0]
            payload.file_path = first_file["filename"]
            payload.python_code = first_file["content"] or first_file["patch"] or ""
            payload.pr_title = pr_data["pr_title"]
            payload.branch_head = pr_data["branch_head"]
            payload.branch_base = pr_data["branch_base"]

        if not payload.python_code.strip():
            raise HTTPException(status_code=400, detail="No Python source code provided.")

        review, findings, tests = execute_review_pipeline(payload, store.settings)
        return ReviewDetailResponse(review=review, findings=findings, tests=tests)
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


# --- GitHub OAuth & Read-Only Repository/PR Endpoints ---

@app.get("/api/github/status", response_model=GitHubStatusResponse)
def github_status() -> GitHubStatusResponse:
    token, username, avatar_url, auth_mode = get_stored_token()
    return GitHubStatusResponse(
        connected=bool(token),
        username=username if token else None,
        avatar_url=avatar_url if token and avatar_url else None,
        auth_mode=auth_mode if token else None,
        oauth_configured=is_oauth_configured(),
    )


@app.get("/api/github/login")
def github_login():
    try:
        url = create_oauth_authorize_url()
        return RedirectResponse(url=url)
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@app.get("/api/github/callback")
def github_callback(code: str, state: str):
    if not verify_oauth_state(state):
        raise HTTPException(status_code=400, detail="Invalid OAuth state parameter.")
    try:
        token = exchange_code_for_token(code)
        user = fetch_authenticated_user(token)
        save_github_token(token, user["username"], user.get("avatar_url"), "oauth")
        cfg = get_oauth_config()
        return RedirectResponse(url=f"{cfg['frontend_url']}?github_connected=1")
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@app.post("/api/github/token", response_model=GitHubStatusResponse)
def github_connect_token(payload: GitHubTokenRequest) -> GitHubStatusResponse:
    try:
        clean_token = payload.token.strip()
        user = fetch_authenticated_user(clean_token)
        # Verify token has read access to repositories before saving
        list_accessible_repositories(clean_token)
        save_github_token(clean_token, user["username"], user.get("avatar_url"), "pat")
        return GitHubStatusResponse(
            connected=True,
            username=user["username"],
            avatar_url=user.get("avatar_url"),
            auth_mode="pat",
            oauth_configured=is_oauth_configured(),
        )
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
    except Exception as exc:
        # Never log or expose the token in logs or error responses
        logger.error("Unexpected error during GitHub PAT connection: %s", type(exc).__name__)
        raise HTTPException(
            status_code=500,
            detail=f"Failed to persist GitHub connection ({type(exc).__name__}).",
        ) from exc


@app.post("/api/github/disconnect", response_model=GitHubStatusResponse)
def github_disconnect() -> GitHubStatusResponse:
    clear_github_token()
    return GitHubStatusResponse(
        connected=False,
        oauth_configured=is_oauth_configured(),
    )


@app.get("/api/github/repositories")
def github_repositories():
    token, _, _, _ = get_stored_token()
    if not token:
        raise HTTPException(status_code=401, detail="GitHub account not connected.")
    try:
        return list_accessible_repositories(token)
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@app.get("/api/github/repositories/{owner}/{repo}/pulls")
def github_repository_pulls(owner: str, repo: str):
    token, _, _, _ = get_stored_token()
    if not token:
        raise HTTPException(status_code=401, detail="GitHub account not connected.")
    try:
        return list_repository_pulls(token, owner, repo)
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@app.get("/api/github/repositories/{owner}/{repo}/pulls/{pr_number}")
def github_pull_detail(owner: str, repo: str, pr_number: int):
    token, _, _, _ = get_stored_token()
    if not token:
        raise HTTPException(status_code=401, detail="GitHub account not connected.")
    try:
        return fetch_pull_request_python_files(token, owner, repo, pr_number)
    except GitHubAPIError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@app.get("/api/review/history", response_model=list[CodeReview])
def get_review_history() -> list[CodeReview]:
    return load_reviews_from_db()


@app.get("/api/review/{review_id}", response_model=ReviewDetailResponse)
def get_review_by_id(review_id: str) -> ReviewDetailResponse:
    reviews = load_reviews_from_db()
    review = next((r for r in reviews if r.id == review_id), None)
    if not review:
        raise HTTPException(status_code=404, detail="Review not found")
    return ReviewDetailResponse(
        review=review,
        findings=load_findings_from_db(review_id),
        tests=load_tests_from_db(review_id),
    )


@app.get("/api/review/{review_id}/findings", response_model=list[Finding])
def get_review_findings(review_id: str) -> list[Finding]:
    return load_findings_from_db(review_id)


@app.get("/api/review/{review_id}/tests", response_model=list[GeneratedTest])
def get_review_tests(review_id: str) -> list[GeneratedTest]:
    return load_tests_from_db(review_id)


@app.post("/api/review/{review_id}/tests/run", response_model=list[GeneratedTest])
def run_review_tests(review_id: str) -> list[GeneratedTest]:
    tests = load_tests_from_db(review_id)
    if not tests:
        raise HTTPException(status_code=404, detail="No tests found for review")
    availability = detect_tool_availability(store.settings.ollama_base_url)
    executed = run_tests_in_docker_sandbox(tests, store.settings, availability)
    for t in executed:
        execute_write(
            """
            UPDATE tests
            SET sandbox_status = ?, execution_time_ms = ?, stdout = ?, stderr = ?, sandbox_isolation = ?
            WHERE id = ?
            """,
            (t.sandbox_status, t.execution_time_ms, t.stdout, t.stderr, t.sandbox_isolation, t.id),
        )
    return executed


@app.get("/api/analytics", response_model=AnalyticsResponse)
def get_analytics() -> AnalyticsResponse:
    reviews = load_reviews_from_db()
    findings = load_findings_from_db()
    tests = load_tests_from_db()

    total_f = len(findings)
    slm_c = sum(1 for f in findings if f.triage_tier.value == "slm_resolved")
    llm_c = sum(1 for f in findings if f.triage_tier.value == "llm_escalated")

    sev_dist: dict[str, int] = {"critical": 0, "high": 0, "medium": 0, "low": 0, "info": 0}
    tool_dist: dict[str, int] = {"ruff": 0, "bandit": 0, "radon": 0, "python_ast": 0}
    for f in findings:
        sev_dist[f.severity.value] = sev_dist.get(f.severity.value, 0) + 1
        tool_dist[f.tool] = tool_dist.get(f.tool, 0) + 1

    return AnalyticsResponse(
        total_reviews=len(reviews),
        total_findings=total_f,
        slm_resolved_count=slm_c,
        llm_escalated_count=llm_c,
        escalation_percentage=round((llm_c / total_f) * 100, 1) if total_f else 0.0,
        total_tests=len(tests),
        tests_passed=sum(1 for t in tests if t.sandbox_status == "passed"),
        avg_duration_ms=round(
            sum(r.total_duration_ms for r in reviews) / len(reviews), 1
        )
        if reviews
        else 0.0,
        total_estimated_cost_usd=round(sum(r.estimated_cost_usd for r in reviews), 4),
        severity_distribution=sev_dist,
        tool_distribution=tool_dist,
    )


@app.get("/api/findings", response_model=list[Finding])
def list_all_findings() -> list[Finding]:
    return load_findings_from_db()


@app.get("/api/tests", response_model=list[GeneratedTest])
def list_all_tests() -> list[GeneratedTest]:
    return load_tests_from_db()


@app.get("/api/settings", response_model=SettingsConfig)
def get_settings() -> SettingsConfig:
    rows = query_all("SELECT * FROM model_metadata WHERE id = 1")
    if rows:
        r = rows[0]
        store.settings.slm_model = r["slm_model"]
        store.settings.llm_model = r["llm_model"]
        store.settings.ollama_base_url = r["ollama_base_url"]
        store.settings.escalation_confidence_threshold = r["escalation_confidence_threshold"]
        store.settings.max_cyclomatic_complexity = r["max_cyclomatic_complexity"]
        store.settings.docker_image = r["docker_image"]
        store.settings.docker_timeout_seconds = r["docker_timeout_seconds"]
    return store.settings


@app.put("/api/settings", response_model=SettingsConfig)
def update_settings(payload: SettingsConfig) -> SettingsConfig:
    payload.autonomous_merge_allowed = False
    payload.autonomous_code_modification_allowed = False
    store.settings = payload
    execute_write(
        """
        UPDATE model_metadata
        SET slm_model = ?, llm_model = ?, ollama_base_url = ?,
            escalation_confidence_threshold = ?, max_cyclomatic_complexity = ?,
            docker_image = ?, docker_timeout_seconds = ?, updated_at = datetime('now')
        WHERE id = 1
        """,
        (
            payload.slm_model,
            payload.llm_model,
            payload.ollama_base_url,
            payload.escalation_confidence_threshold,
            payload.max_cyclomatic_complexity,
            payload.docker_image,
            payload.docker_timeout_seconds,
        ),
    )
    return store.settings
