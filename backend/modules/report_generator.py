from __future__ import annotations

from models.schemas import Finding, GeneratedTest, ToolAvailability


def generate_review_report(
    repo_full_name: str,
    pr_number: int,
    pr_title: str,
    functions: list[str],
    findings: list[Finding],
    tests: list[GeneratedTest],
    availability: ToolAvailability,
) -> str:
    """
    Module 10: Report generation.
    Builds an evidence-backed Markdown summary for human review.
    """
    slm_count = sum(1 for f in findings if f.triage_tier.value == "slm_resolved")
    llm_count = sum(1 for f in findings if f.triage_tier.value == "llm_escalated")
    passed = sum(1 for t in tests if t.sandbox_status == "passed")

    tools_used = ["Python AST"]
    if availability.ruff:
        tools_used.append("Ruff")
    if availability.bandit:
        tools_used.append("Bandit")
    if availability.radon:
        tools_used.append("Radon")

    return (
        f"# ReviewPilot AI — Evidence-Backed Review Report\n\n"
        f"**Repository:** `{repo_full_name}` · **PR #{pr_number}:** {pr_title}\n"
        f"**Analyzers Used:** {', '.join(tools_used)}\n\n"
        f"## Summary\n"
        f"- **Functions Extracted:** {', '.join(functions) if functions else 'Module-level'}\n"
        f"- **Total Findings:** {len(findings)} ({slm_count} SLM-resolved, {llm_count} LLM-escalated)\n"
        f"- **Generated Pytest Cases:** {len(tests)} ({passed} passed in Docker sandbox)\n"
        f"- **Read-Only Policy:** Autonomous merge and automatic code modification are disabled.\n"
    )
