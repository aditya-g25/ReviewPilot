from __future__ import annotations

from datetime import datetime, timezone, timedelta

from models.schemas import (
    CodeReview,
    DataSource,
    Finding,
    GeneratedTest,
    PipelineStage,
    PipelineStageStatus,
    Repository,
    SettingsConfig,
    Severity,
    TriageTier,
)


def _demo_stages() -> list[PipelineStage]:
    return [
        PipelineStage(
            id="pr_ingestion",
            name="GitHub PR & Code Ingestion",
            description="Fetch PR diff and changed Python files",
            status=PipelineStageStatus.COMPLETED,
            duration_ms=310,
            summary="Ingested 3 changed Python files (142 lines added)",
        ),
        PipelineStage(
            id="static_analysis",
            name="Static Analysis",
            description="Ruff, Bandit, Radon & Python AST inspection",
            status=PipelineStageStatus.COMPLETED,
            duration_ms=640,
            summary="Executed Ruff, Bandit, Radon CC, and AST visitors",
        ),
        PipelineStage(
            id="slm_triage",
            name="SLM Triage",
            description="Fast classification via qwen2.5-coder-7b-instruct",
            status=PipelineStageStatus.COMPLETED,
            duration_ms=890,
            summary="Classified 4 findings; resolved 2 locally",
        ),
        PipelineStage(
            id="llm_escalation",
            name="Selective LLM Escalation",
            description="Deep reasoning for uncertain or high-risk findings",
            status=PipelineStageStatus.COMPLETED,
            duration_ms=1840,
            summary="Escalated 2 complex findings for contextual verification",
        ),
        PipelineStage(
            id="test_generation",
            name="Pytest Generation",
            description="Targeted unit & regression test synthesis",
            status=PipelineStageStatus.COMPLETED,
            duration_ms=1120,
            summary="Synthesized 3 targeted pytest test cases",
        ),
        PipelineStage(
            id="sandbox_validation",
            name="Docker Sandbox Validation",
            description="Isolated execution with network disabled",
            status=PipelineStageStatus.COMPLETED,
            duration_ms=2150,
            summary="3/3 generated tests executed in isolated container",
        ),
        PipelineStage(
            id="final_report",
            name="Final Review Report",
            description="Evidence-backed markdown report (no auto-merge)",
            status=PipelineStageStatus.COMPLETED,
            duration_ms=120,
            summary="Report published for human reviewer approval",
        ),
    ]


class InMemoryStore:
    def __init__(self) -> None:
        self.settings = SettingsConfig()
        now = datetime.now(timezone.utc)

        self.repositories: list[Repository] = [
            Repository(
                id="repo-1",
                full_name="fintech-core/ledger-service",
                default_branch="main",
                python_version="3.12",
                webhook_active=True,
                last_reviewed_at=now - timedelta(hours=2),
                total_reviews=28,
                avg_escalation_rate=0.24,
                tools_enabled=["ruff", "bandit", "radon", "python_ast"],
                data_source=DataSource.DEMO,
            ),
            Repository(
                id="repo-2",
                full_name="ml-platform/feature-store",
                default_branch="main",
                python_version="3.11",
                webhook_active=True,
                last_reviewed_at=now - timedelta(days=1),
                total_reviews=19,
                avg_escalation_rate=0.31,
                tools_enabled=["ruff", "bandit", "radon", "python_ast"],
                data_source=DataSource.DEMO,
            ),
            Repository(
                id="repo-3",
                full_name="infra-tools/webhook-relay",
                default_branch="main",
                python_version="3.12",
                webhook_active=False,
                last_reviewed_at=now - timedelta(days=4),
                total_reviews=9,
                avg_escalation_rate=0.18,
                tools_enabled=["ruff", "python_ast"],
                data_source=DataSource.DEMO,
            ),
        ]

        demo_review_1 = CodeReview(
            id="rev-demo-412",
            repo_full_name="fintech-core/ledger-service",
            pr_number=412,
            pr_title="feat(settlement): add idempotent batch payout processor",
            author="m.chen",
            branch_head="feat/batch-payout-idempotency",
            branch_base="main",
            commit_sha="a8f31c9",
            created_at=now - timedelta(hours=2),
            status="completed",
            data_source=DataSource.DEMO,
            changed_files=[
                "src/settlement/processor.py",
                "src/settlement/sql_loader.py",
                "src/settlement/validators.py",
            ],
            changed_functions=[
                "process_payout_batch",
                "build_ledger_query",
                "validate_currency_precision",
            ],
            pipeline_stages=_demo_stages(),
            findings_count=4,
            slm_resolved_count=2,
            llm_escalated_count=2,
            tests_generated_count=3,
            tests_passed_count=3,
            estimated_cost_usd=0.031,
            total_duration_ms=7070,
            report_markdown=(
                "# ReviewPilot AI — Sample Demo Report (PR #412)\n\n"
                "> **Note:** This is illustrative sample demo data.\n\n"
                "## Highlights\n"
                "- **2 findings** resolved directly by SLM triage (`ruff`, `radon`).\n"
                "- **2 findings** escalated to LLM for contextual verification (`bandit B608`, `python_ast AST102`).\n"
                "- **3 pytest cases** generated and validated in isolated Docker sandbox.\n"
            ),
            autonomous_merge_blocked=True,
        )

        demo_review_2 = CodeReview(
            id="rev-demo-189",
            repo_full_name="ml-platform/feature-store",
            pr_number=189,
            pr_title="perf(cache): async redis pipeline for online feature hydration",
            author="r.patel",
            branch_head="perf/redis-pipeline",
            branch_base="main",
            commit_sha="4e90b21",
            created_at=now - timedelta(days=1),
            status="completed",
            data_source=DataSource.DEMO,
            changed_files=["src/store/hydrator.py", "src/store/serializer.py"],
            changed_functions=["hydrate_batch", "decode_feature_vector"],
            pipeline_stages=_demo_stages(),
            findings_count=2,
            slm_resolved_count=1,
            llm_escalated_count=1,
            tests_generated_count=2,
            tests_passed_count=2,
            estimated_cost_usd=0.018,
            total_duration_ms=5420,
            report_markdown=(
                "# ReviewPilot AI — Sample Demo Report (PR #189)\n\n"
                "> **Note:** This is illustrative sample demo data.\n"
            ),
            autonomous_merge_blocked=True,
        )

        self.reviews: list[CodeReview] = [demo_review_1, demo_review_2]

        self.findings: list[Finding] = [
            Finding(
                finding_id="fnd-demo-1",
                id="fnd-demo-1",
                review_id="rev-demo-412",
                file_path="src/settlement/sql_loader.py",
                function_name="build_ledger_query",
                line_number=42,
                line_start=42,
                line_end=47,
                category="Security",
                tool="bandit",
                rule_id="B608",
                title="Potential SQL expression construction via f-string",
                description="Bandit flagged string formatting inside a SQL query builder.",
                severity=Severity.HIGH,
                confidence=0.64,
                triage_tier=TriageTier.LLM_ESCALATED,
                detected_by="Independently Validated",
                detection_origin="Independently Validated",
                slm_decision="SLM confidence 0.64 < 0.78: table_name origin unclear from local diff.",
                slm_assessment="SLM confidence 0.64 < 0.78: table_name origin unclear from local diff.",
                llm_escalation_reason="Requires inter-procedural check to verify if `table_name` is allowlisted.",
                llm_analysis="Verified `table_name` is not constrained by an enum or allowlist before interpolation. Recommend parameterized query or strict `ALLOWED_TABLES` check.",
                llm_deep_analysis="Verified `table_name` is not constrained by an enum or allowlist before interpolation. Recommend parameterized query or strict `ALLOWED_TABLES` check.",
                code_snippet='query = f"SELECT id, amount FROM {table_name} WHERE batch_id = %s"\ncursor.execute(query, (batch_id,))',
                suggested_patch='if table_name not in ALLOWED_TABLES:\n    raise ValueError(f"Unsupported table: {table_name}")',
                recommendation="Validate `table_name` against a strict `ALLOWED_TABLES` allowlist before constructing the SQL statement.",
                why_problem="Interpolating unvalidated table identifiers into SQL strings can allow unauthorized table reads or SQL injection.",
                validation_status="CONFIRMED",
                evidence_verified=True,
                data_source=DataSource.DEMO,
            ),
            Finding(
                finding_id="fnd-demo-2",
                id="fnd-demo-2",
                review_id="rev-demo-412",
                file_path="src/settlement/processor.py",
                function_name="process_payout_batch",
                line_number=18,
                line_start=18,
                line_end=22,
                category="Correctness",
                tool="python_ast",
                rule_id="AST102",
                title="Mutable default argument `seen_ids={}` in function signature",
                description="Default set literal is shared across invocations of `process_payout_batch`.",
                severity=Severity.HIGH,
                confidence=0.97,
                triage_tier=TriageTier.LLM_ESCALATED,
                detected_by="Independently Validated",
                detection_origin="Independently Validated",
                slm_decision="AST detected mutable set default; escalated due to idempotency state risk.",
                slm_assessment="AST detected mutable set default; escalated due to idempotency state risk.",
                llm_escalation_reason="High severity in financial idempotency path.",
                llm_analysis="Shared `seen_ids` across calls causes subsequent batches to silently skip payouts or leak state between requests.",
                llm_deep_analysis="Shared `seen_ids` across calls causes subsequent batches to silently skip payouts or leak state between requests.",
                code_snippet="def process_payout_batch(items: list[dict], seen_ids: set[str] = set()):",
                suggested_patch="def process_payout_batch(items: list[dict], seen_ids: set[str] | None = None):\n    seen_ids = seen_ids if seen_ids is not None else set()",
                recommendation="Use `seen_ids: set[str] | None = None` and initialize `set()` inside the function body.",
                why_problem="Python evaluates default arguments once at function definition time, leaking state across calls.",
                validation_status="CONFIRMED",
                evidence_verified=True,
                data_source=DataSource.DEMO,
            ),
            Finding(
                finding_id="fnd-demo-3",
                id="fnd-demo-3",
                review_id="rev-demo-412",
                file_path="src/settlement/validators.py",
                function_name="validate_currency_precision",
                line_number=11,
                line_start=11,
                line_end=39,
                category="Complexity",
                tool="radon",
                rule_id="CC-B",
                title="Cyclomatic complexity 12 exceeds threshold (10)",
                description="Function `validate_currency_precision` has 12 branches.",
                severity=Severity.MEDIUM,
                confidence=0.89,
                triage_tier=TriageTier.SLM_RESOLVED,
                detected_by="SLM-Supported",
                detection_origin="SLM-Supported",
                slm_decision="SLM resolved directly: complexity stems from currency lookup branches; recommend dictionary dispatch.",
                slm_assessment="SLM resolved directly: complexity stems from currency lookup branches; recommend dictionary dispatch.",
                code_snippet="if currency == 'JPY': ...\nelif currency == 'BHD': ...",
                recommendation="Replace the `if/elif` chain with a `CURRENCY_PRECISION_MAP` dictionary lookup.",
                why_problem="High cyclomatic complexity increases the likelihood of missed currency edge cases.",
                validation_status="SUPPORTED",
                evidence_verified=True,
                data_source=DataSource.DEMO,
            ),
            Finding(
                finding_id="fnd-demo-4",
                id="fnd-demo-4",
                review_id="rev-demo-412",
                file_path="src/settlement/processor.py",
                function_name="process_payout_batch",
                line_number=5,
                line_start=5,
                line_end=5,
                category="Code Quality",
                tool="ruff",
                rule_id="F401",
                title="Unused import `decimal.ROUND_DOWN`",
                description="`ROUND_DOWN` imported but unused in module.",
                severity=Severity.LOW,
                confidence=0.99,
                triage_tier=TriageTier.SLM_RESOLVED,
                detected_by="Static Analysis",
                detection_origin="Static Analysis",
                slm_decision="Deterministic unused import resolved by SLM without LLM escalation.",
                slm_assessment="Deterministic unused import resolved by SLM without LLM escalation.",
                code_snippet="from decimal import Decimal, ROUND_DOWN",
                recommendation="Remove `ROUND_DOWN` from the import statement if not required.",
                why_problem="Unused imports clutter module namespaces and trigger lint failures.",
                validation_status="SUPPORTED",
                evidence_verified=True,
                data_source=DataSource.DEMO,
            ),
            Finding(
                finding_id="fnd-demo-5",
                id="fnd-demo-5",
                review_id="rev-demo-189",
                file_path="src/store/serializer.py",
                function_name="decode_feature_vector",
                line_number=27,
                line_start=27,
                line_end=31,
                category="Security",
                tool="bandit",
                rule_id="B301",
                title="Untrusted deserialization risk with `pickle.loads`",
                description="Bandit B301 detected `pickle.loads` on cached Redis payload.",
                severity=Severity.CRITICAL,
                confidence=0.69,
                triage_tier=TriageTier.LLM_ESCALATED,
                detected_by="LLM-Generated",
                detection_origin="LLM-Generated",
                slm_decision="Escalated to verify whether Redis payload is HMAC-signed.",
                slm_assessment="Escalated to verify whether Redis payload is HMAC-signed.",
                llm_escalation_reason="Critical security rule B301 with confidence < 0.78.",
                llm_analysis="No signature check precedes `pickle.loads`. Recommend switching to `msgpack` or `json`.",
                llm_deep_analysis="No signature check precedes `pickle.loads`. Recommend switching to `msgpack` or `json`.",
                code_snippet="return pickle.loads(raw_bytes)",
                recommendation="Replace `pickle.loads` with `json.loads` or `msgpack.unpackb`, or verify an HMAC signature before decoding.",
                why_problem="Deserializing untrusted bytes with `pickle.loads` can execute arbitrary code.",
                validation_status="UNVERIFIED",
                evidence_verified=False,
                data_source=DataSource.DEMO,
            ),
        ]

        self.tests: list[GeneratedTest] = [
            GeneratedTest(
                id="tst-demo-1",
                review_id="rev-demo-412",
                finding_id="fnd-demo-2",
                file_path="tests/test_processor_generated.py",
                test_name="test_process_payout_batch_isolated_state",
                target_function="process_payout_batch",
                test_code=(
                    "def test_process_payout_batch_isolated_state():\n"
                    "    first = process_payout_batch([{'id': 'tx_1'}])\n"
                    "    second = process_payout_batch([{'id': 'tx_1'}])\n"
                    "    assert len(first) == 1\n"
                    "    assert len(second) == 1  # Fails if seen_ids is shared mutable default\n"
                ),
                sandbox_status="passed",
                execution_time_ms=145,
                stdout="1 passed in 0.14s (isolated docker://python:3.12-slim)",
                stderr="",
                data_source=DataSource.DEMO,
            ),
            GeneratedTest(
                id="tst-demo-2",
                review_id="rev-demo-412",
                finding_id="fnd-demo-1",
                file_path="tests/test_sql_loader_generated.py",
                test_name="test_build_ledger_query_rejects_unknown_table",
                target_function="build_ledger_query",
                test_code=(
                    "import pytest\n\n"
                    "def test_build_ledger_query_rejects_unknown_table():\n"
                    "    with pytest.raises(ValueError):\n"
                    "        build_ledger_query('users; DROP TABLE ledger;--', 'b_1')\n"
                ),
                sandbox_status="passed",
                execution_time_ms=98,
                stdout="1 passed in 0.09s (isolated docker://python:3.12-slim)",
                stderr="",
                data_source=DataSource.DEMO,
            ),
            GeneratedTest(
                id="tst-demo-3",
                review_id="rev-demo-189",
                finding_id="fnd-demo-5",
                file_path="tests/test_serializer_generated.py",
                test_name="test_decode_feature_vector_rejects_arbitrary_bytes",
                target_function="decode_feature_vector",
                test_code=(
                    "import pytest\n\n"
                    "def test_decode_feature_vector_rejects_arbitrary_bytes():\n"
                    "    with pytest.raises(ValueError):\n"
                    "        decode_feature_vector(b'malicious-payload')\n"
                ),
                sandbox_status="passed",
                execution_time_ms=112,
                stdout="1 passed in 0.11s (isolated docker://python:3.12-slim)",
                stderr="",
                data_source=DataSource.DEMO,
            ),
        ]


store = InMemoryStore()
