import {
  CodeReview,
  Finding,
  GeneratedTest,
  PipelineStage,
  Repository,
  SettingsConfig,
} from '../types/reviewpilot';

export const DEMO_PIPELINE_STAGES: PipelineStage[] = [
  {
    id: 'repo_ingestion',
    name: 'Repository Ingestion',
    description: 'Fetch PR diff and changed Python files',
    status: 'completed',
    duration_ms: 310,
    summary: 'Ingested 3 changed Python files (142 lines added)',
  },
  {
    id: 'ast_extraction',
    name: 'AST Extraction',
    description: 'Parse Python AST and changed functions',
    status: 'completed',
    duration_ms: 140,
    summary: 'Extracted 3 target functions from PR diff',
  },
  {
    id: 'static_analysis',
    name: 'Static Analysis',
    description: 'Ruff, Bandit, Radon & Python AST inspection',
    status: 'completed',
    duration_ms: 640,
    summary: 'Executed Ruff, Bandit, Radon CC, and AST visitors',
  },
  {
    id: 'slm_triage',
    name: 'SLM Triage',
    description: 'Fast classification via qwen2.5-coder-7b-instruct',
    status: 'completed',
    duration_ms: 890,
    summary: 'Classified 4 findings; resolved 2 locally',
  },
  {
    id: 'llm_escalation',
    name: 'LLM Escalation',
    description: 'Deep reasoning for uncertain or high-risk findings',
    status: 'completed',
    duration_ms: 1840,
    summary: 'Escalated 2 complex findings for contextual verification',
  },
  {
    id: 'test_generation',
    name: 'Test Generation',
    description: 'Targeted pytest unit & regression synthesis',
    status: 'completed',
    duration_ms: 1120,
    summary: 'Synthesized 3 targeted pytest test cases',
  },
  {
    id: 'sandbox_validation',
    name: 'Sandbox Validation',
    description: 'Isolated execution with network disabled',
    status: 'completed',
    duration_ms: 2150,
    summary: '3/3 generated tests executed in isolated container',
  },
  {
    id: 'report_generation',
    name: 'Report Generation',
    description: 'Evidence-backed markdown report (no auto-merge)',
    status: 'completed',
    duration_ms: 120,
    summary: 'Report published for human reviewer approval',
  },
];

export const DEMO_REPOSITORIES: Repository[] = [
  {
    id: 'repo-1',
    full_name: 'fintech-core/ledger-service',
    default_branch: 'main',
    python_version: '3.12',
    webhook_active: true,
    last_reviewed_at: '2026-11-25T08:40:00Z',
    total_reviews: 28,
    avg_escalation_rate: 0.24,
    tools_enabled: ['ruff', 'bandit', 'radon', 'python_ast'],
    data_source: 'demo',
  },
  {
    id: 'repo-2',
    full_name: 'ml-platform/feature-store',
    default_branch: 'main',
    python_version: '3.11',
    webhook_active: true,
    last_reviewed_at: '2026-11-24T19:15:00Z',
    total_reviews: 19,
    avg_escalation_rate: 0.31,
    tools_enabled: ['ruff', 'bandit', 'radon', 'python_ast'],
    data_source: 'demo',
  },
  {
    id: 'repo-3',
    full_name: 'infra-tools/webhook-relay',
    default_branch: 'main',
    python_version: '3.12',
    webhook_active: false,
    last_reviewed_at: '2026-11-21T14:22:00Z',
    total_reviews: 9,
    avg_escalation_rate: 0.18,
    tools_enabled: ['ruff', 'python_ast'],
    data_source: 'demo',
  },
];

export const DEMO_REVIEWS: CodeReview[] = [
  {
    id: 'rev-demo-412',
    repo_full_name: 'fintech-core/ledger-service',
    pr_number: 412,
    pr_title: 'feat(settlement): add idempotent batch payout processor',
    author: 'm.chen',
    branch_head: 'feat/batch-payout-idempotency',
    branch_base: 'main',
    commit_sha: 'a8f31c9',
    created_at: '2026-11-25T08:40:00Z',
    status: 'completed',
    data_source: 'demo',
    changed_files: [
      'src/settlement/processor.py',
      'src/settlement/sql_loader.py',
      'src/settlement/validators.py',
    ],
    changed_functions: [
      'process_payout_batch',
      'build_ledger_query',
      'validate_currency_precision',
    ],
    pipeline_stages: DEMO_PIPELINE_STAGES,
    findings_count: 4,
    slm_resolved_count: 2,
    llm_escalated_count: 2,
    tests_generated_count: 3,
    tests_passed_count: 3,
    estimated_cost_usd: 0.031,
    total_duration_ms: 7070,
    report_markdown:
      '# ReviewPilot AI — Sample Demo Report (PR #412)\n\n> **Sample Data Notice:** This report is illustrative demo data.\n\n## Summary\n- **SLM Resolved:** 2 deterministic findings (`ruff F401`, `radon CC-B`)\n- **LLM Escalated:** 2 contextual findings (`bandit B608`, `python_ast AST102`)\n- **Sandbox Tests:** 3/3 pytest cases passed in isolated Docker container\n- **Autonomous Merge:** Blocked (human review required)\n',
    autonomous_merge_blocked: true,
  },
  {
    id: 'rev-demo-189',
    repo_full_name: 'ml-platform/feature-store',
    pr_number: 189,
    pr_title: 'perf(cache): async redis pipeline for online feature hydration',
    author: 'r.patel',
    branch_head: 'perf/redis-pipeline',
    branch_base: 'main',
    commit_sha: '4e90b21',
    created_at: '2026-11-24T19:15:00Z',
    status: 'completed',
    data_source: 'demo',
    changed_files: ['src/store/hydrator.py', 'src/store/serializer.py'],
    changed_functions: ['hydrate_batch', 'decode_feature_vector'],
    pipeline_stages: DEMO_PIPELINE_STAGES,
    findings_count: 2,
    slm_resolved_count: 1,
    llm_escalated_count: 1,
    tests_generated_count: 2,
    tests_passed_count: 2,
    estimated_cost_usd: 0.018,
    total_duration_ms: 5420,
    report_markdown:
      '# ReviewPilot AI — Sample Demo Report (PR #189)\n\n> **Sample Data Notice:** This report is illustrative demo data.\n',
    autonomous_merge_blocked: true,
  },
];

export const DEMO_FINDINGS: Finding[] = [
  {
    id: 'fnd-demo-1',
    review_id: 'rev-demo-412',
    file_path: 'src/settlement/sql_loader.py',
    function_name: 'build_ledger_query',
    line_start: 42,
    line_end: 47,
    tool: 'bandit',
    rule_id: 'B608',
    title: 'Potential SQL expression construction via f-string',
    description: 'Bandit flagged string formatting inside a SQL query builder.',
    severity: 'high',
    confidence: 0.64,
    triage_tier: 'llm_escalated',
    slm_assessment: 'SLM confidence 0.64 < 0.78: table_name origin unclear from local diff.',
    llm_escalation_reason: 'Requires inter-procedural check to verify if `table_name` is allowlisted.',
    llm_deep_analysis:
      'Verified `table_name` is not constrained by an enum or allowlist before interpolation. Recommend strict `ALLOWED_TABLES` validation.',
    code_snippet:
      'query = f"SELECT id, amount FROM {table_name} WHERE batch_id = %s"\ncursor.execute(query, (batch_id,))',
    suggested_patch:
      'if table_name not in ALLOWED_TABLES:\n    raise ValueError(f"Unsupported table: {table_name}")',
    category: 'Security',
    detection_origin: 'Independently Validated',
    validation_status: 'CONFIRMED',
    why_problem:
      'Interpolating unvalidated table identifiers into SQL strings can allow unauthorized table reads or SQL injection if upstream callers pass user-controlled input.',
    recommendation:
      'Validate `table_name` against a strict `ALLOWED_TABLES` allowlist before constructing the SQL statement.',
    evidence_verified: true,
    data_source: 'demo',
  },
  {
    id: 'fnd-demo-2',
    review_id: 'rev-demo-412',
    file_path: 'src/settlement/processor.py',
    function_name: 'process_payout_batch',
    line_start: 18,
    line_end: 22,
    tool: 'python_ast',
    rule_id: 'AST102',
    title: 'Mutable default argument `seen_ids=set()` in function signature',
    description: 'Default set literal is shared across invocations of `process_payout_batch`.',
    severity: 'high',
    confidence: 0.97,
    triage_tier: 'llm_escalated',
    slm_assessment: 'AST detected mutable set default; escalated due to idempotency state risk.',
    llm_escalation_reason: 'High severity in financial idempotency path.',
    llm_deep_analysis:
      'Shared `seen_ids` across calls causes subsequent batches to silently skip payouts or leak state between requests.',
    code_snippet: 'def process_payout_batch(items: list[dict], seen_ids: set[str] = set()):',
    suggested_patch:
      'def process_payout_batch(items: list[dict], seen_ids: set[str] | None = None):\n    seen_ids = seen_ids if seen_ids is not None else set()',
    category: 'Correctness',
    detection_origin: 'Independently Validated',
    validation_status: 'CONFIRMED',
    why_problem:
      'Python evaluates default arguments once at function definition time. Mutating `seen_ids` persists state across unrelated batch runs.',
    recommendation:
      'Use `seen_ids: set[str] | None = None` and initialize `set()` inside the function body.',
    evidence_verified: true,
    data_source: 'demo',
  },
  {
    id: 'fnd-demo-3',
    review_id: 'rev-demo-412',
    file_path: 'src/settlement/validators.py',
    function_name: 'validate_currency_precision',
    line_start: 11,
    line_end: 39,
    tool: 'radon',
    rule_id: 'CC-B',
    title: 'Cyclomatic complexity 12 exceeds threshold (10)',
    description: 'Function `validate_currency_precision` has 12 branches.',
    severity: 'medium',
    confidence: 0.89,
    triage_tier: 'slm_resolved',
    slm_assessment:
      'SLM resolved directly: complexity stems from currency lookup branches; recommend dictionary dispatch.',
    code_snippet: "if currency == 'JPY': ...\nelif currency == 'BHD': ...",
    category: 'Complexity',
    detection_origin: 'SLM-Supported',
    validation_status: 'SUPPORTED',
    why_problem:
      'High cyclomatic complexity increases the likelihood of missed currency edge cases and makes unit test coverage harder to maintain.',
    recommendation:
      'Replace the `if/elif` chain with a `CURRENCY_PRECISION_MAP` dictionary lookup.',
    evidence_verified: true,
    data_source: 'demo',
  },
  {
    id: 'fnd-demo-4',
    review_id: 'rev-demo-412',
    file_path: 'src/settlement/processor.py',
    function_name: 'process_payout_batch',
    line_start: 5,
    line_end: 5,
    tool: 'ruff',
    rule_id: 'F401',
    title: 'Unused import `decimal.ROUND_DOWN`',
    description: '`ROUND_DOWN` imported but unused in module.',
    severity: 'low',
    confidence: 0.99,
    triage_tier: 'slm_resolved',
    slm_assessment: 'Deterministic unused import resolved by SLM without LLM escalation.',
    code_snippet: 'from decimal import Decimal, ROUND_DOWN',
    category: 'Code Quality',
    detection_origin: 'Static Analysis',
    validation_status: 'SUPPORTED',
    why_problem:
      'Unused imports clutter module namespaces and can trigger lint failures in CI.',
    recommendation: 'Remove `ROUND_DOWN` from the import statement if not required.',
    evidence_verified: true,
    data_source: 'demo',
  },
  {
    id: 'fnd-demo-5',
    review_id: 'rev-demo-189',
    file_path: 'src/store/serializer.py',
    function_name: 'decode_feature_vector',
    line_start: 27,
    line_end: 31,
    tool: 'bandit',
    rule_id: 'B301',
    title: 'Untrusted deserialization risk with `pickle.loads`',
    description: 'Bandit B301 detected `pickle.loads` on cached Redis payload.',
    severity: 'critical',
    confidence: 0.69,
    triage_tier: 'llm_escalated',
    slm_assessment: 'Escalated to verify whether Redis payload is HMAC-signed.',
    llm_escalation_reason: 'Critical security rule B301 with confidence < 0.78.',
    llm_deep_analysis:
      'No signature check precedes `pickle.loads`. Recommend switching to `msgpack` or `json`.',
    code_snippet: 'return pickle.loads(raw_bytes)',
    category: 'Security',
    detection_origin: 'LLM-Generated',
    validation_status: 'UNVERIFIED',
    why_problem:
      'Deserializing untrusted bytes with `pickle.loads` can execute arbitrary code. Marked UNVERIFIED until Redis trust boundary is confirmed.',
    recommendation:
      'Replace `pickle.loads` with `json.loads` or `msgpack.unpackb`, or verify an HMAC signature before decoding.',
    evidence_verified: false,
    data_source: 'demo',
  },
];

export const DEMO_TESTS: GeneratedTest[] = [
  {
    id: 'tst-demo-1',
    review_id: 'rev-demo-412',
    finding_id: 'fnd-demo-2',
    file_path: 'tests/test_processor_generated.py',
    test_name: 'test_process_payout_batch_isolated_state',
    target_function: 'process_payout_batch',
    test_code:
      "def test_process_payout_batch_isolated_state():\n    first = process_payout_batch([{'id': 'tx_1'}])\n    second = process_payout_batch([{'id': 'tx_1'}])\n    assert len(first) == 1\n    assert len(second) == 1  # Fails if seen_ids is shared mutable default\n",
    sandbox_status: 'passed',
    execution_time_ms: 145,
    stdout: '1 passed in 0.14s (isolated docker://python:3.12-slim)',
    stderr: '',
    sandbox_isolation: 'docker://python:3.12-slim (network=none, read-only)',
    data_source: 'demo',
  },
  {
    id: 'tst-demo-2',
    review_id: 'rev-demo-412',
    finding_id: 'fnd-demo-1',
    file_path: 'tests/test_sql_loader_generated.py',
    test_name: 'test_build_ledger_query_rejects_unknown_table',
    target_function: 'build_ledger_query',
    test_code:
      "import pytest\n\ndef test_build_ledger_query_rejects_unknown_table():\n    with pytest.raises(ValueError):\n        build_ledger_query('users; DROP TABLE ledger;--', 'b_1')\n",
    sandbox_status: 'passed',
    execution_time_ms: 98,
    stdout: '1 passed in 0.09s (isolated docker://python:3.12-slim)',
    stderr: '',
    sandbox_isolation: 'docker://python:3.12-slim (network=none, read-only)',
    data_source: 'demo',
  },
  {
    id: 'tst-demo-3',
    review_id: 'rev-demo-189',
    finding_id: 'fnd-demo-5',
    file_path: 'tests/test_serializer_generated.py',
    test_name: 'test_decode_feature_vector_rejects_arbitrary_bytes',
    target_function: 'decode_feature_vector',
    test_code:
      "import pytest\n\ndef test_decode_feature_vector_rejects_arbitrary_bytes():\n    with pytest.raises(ValueError):\n        decode_feature_vector(b'malicious-payload')\n",
    sandbox_status: 'passed',
    execution_time_ms: 112,
    stdout: '1 passed in 0.11s (isolated docker://python:3.12-slim)',
    stderr: '',
    sandbox_isolation: 'docker://python:3.12-slim (network=none, read-only)',
    data_source: 'demo',
  },
];

export const DEFAULT_SETTINGS: SettingsConfig = {
  slm_model: 'qwen2.5-coder-7b-instruct',
  llm_model: 'claude-3.7-sonnet / gpt-4o',
  escalation_confidence_threshold: 0.78,
  max_cyclomatic_complexity: 10,
  enable_ruff: true,
  enable_bandit: true,
  enable_radon: true,
  enable_python_ast: true,
  docker_sandbox_enabled: true,
  docker_image: 'python:3.12-slim',
  docker_timeout_seconds: 30,
  autonomous_merge_allowed: false,
  autonomous_code_modification_allowed: false,
};

export const SAMPLE_PYTHON_SNIPPET = `import json
from typing import Any

def normalize_webhook_events(events: list[dict[str, Any]], seen: set[str] = set()) -> list[dict[str, Any]]:
    """Normalize incoming webhook payloads and deduplicate by event_id."""
    cleaned = []
    for item in events:
        try:
            event_id = item["id"]
            if event_id in seen:
                continue
            seen.add(event_id)
            if item.get("expr"):
                # Risky dynamic evaluation
                item["computed"] = eval(item["expr"])
            cleaned.append(item)
        except:
            continue
    return cleaned
`;
