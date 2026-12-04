from __future__ import annotations

from typing import Any

from models.schemas import SettingsConfig, TriageTier
from modules.slm_client import SLMResult


def route_finding(
    finding: dict[str, Any],
    slm_result: SLMResult,
    settings: SettingsConfig,
) -> tuple[TriageTier, str | None, str]:
    """
    Confidence- and risk-based routing engine using configurable thresholds.
    Returns: (triage_tier, escalation_reason, routing_basis)
    """
    threshold = settings.escalation_confidence_threshold
    sev = str(finding.get("severity", "medium")).lower()
    category = str(finding.get("category", "Code Quality"))
    reasons: list[str] = []

    if slm_result.status != "ok":
        reasons.append(f"SLM status={slm_result.status}")
    if slm_result.requires_escalation:
        reasons.append("SLM flagged requires_escalation=true")
    if slm_result.confidence is not None and slm_result.confidence < threshold:
        reasons.append(
            f"SLM confidence {slm_result.confidence:.2f} < configured threshold {threshold:.2f}"
        )
    if sev in {"critical", "high"}:
        reasons.append(f"static severity={sev}")
    if category in {"Security", "Complexity"}:
        reasons.append(f"category={category}")

    if reasons:
        basis = "; ".join(reasons)
        return TriageTier.LLM_ESCALATED, f"Escalated to LLM ({basis}).", basis

    conf_str = (
        f"{slm_result.confidence:.2f}" if slm_result.confidence is not None else "n/a"
    )
    basis = (
        f"Handled by SLM: confidence {conf_str} >= threshold {threshold:.2f}, "
        f"severity={sev}, category={category}."
    )
    return TriageTier.SLM_RESOLVED, None, basis
