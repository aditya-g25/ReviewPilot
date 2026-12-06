from __future__ import annotations

from dataclasses import dataclass
import json
import os
import time
import urllib.error
import urllib.request
from typing import Any


@dataclass
class SLMResult:
    status: str
    model_name: str
    classification: str
    confidence: float | None
    requires_escalation: bool
    escalation_reason: str | None
    decision_text: str
    latency_ms: int
    token_usage: int | None = None
    explanation: str = ""
    recommendation: str = ""


def _parse_slm_json(raw_text: str) -> dict[str, Any] | None:
    text = raw_text.strip()
    if not text:
        return None
    try:
        parsed = json.loads(text)
        if isinstance(parsed, dict):
            return parsed
    except json.JSONDecodeError:
        start = text.find("{")
        end = text.rfind("}")
        if start >= 0 and end > start:
            try:
                parsed = json.loads(text[start : end + 1])
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                return None
    return None


def triage_with_slm(
    finding: dict[str, Any],
    slm_model: str,
    ollama_base_url: str | None = None,
) -> SLMResult:
    """
    Call locally hosted Ollama SLM to classify and score a static finding.
    Never fabricates model outputs: if Ollama is unavailable, times out, or
    returns invalid JSON, returns explicit failure status so routing can handle it.
    """
    base_url = (ollama_base_url or os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")).rstrip("/")
    model = os.getenv("OLLAMA_SLM_MODEL", "").strip() or slm_model or "qwen2.5-coder:3b"

    prompt = (
        "You are an expert Python code review assistant. "
        "Analyze the finding using only the supplied code and metadata. "
        "Do not invent missing context. Respond ONLY with valid JSON:\n"
        '{'
        '"classification": "routine|complex|security_risk", '
        '"confidence": 0.0, '
        '"requires_escalation": false, '
        '"summary": "short technical assessment", '
        '"explanation": "Explain exactly what is wrong, why it matters, and how it could affect the program.", '
        '"recommendation": "Give a specific, actionable way to fix the issue.", '
        '"escalation_reason": "Explain why deeper LLM analysis is or is not needed."'
        '}\n\n'
        "Instructions:\n"
        "- Base your explanation on the actual code snippet.\n"
        "- Identify the relevant code behavior.\n"
        "- Give a practical recommendation, not generic advice.\n"
        "- Do not claim that code was executed or tested.\n"
        "- Escalate uncertain, complex, or security-sensitive findings.\n\n"
        f"Rule: {finding['tool']}:{finding['rule_id']} | Severity: {finding['severity']} | Category: {finding.get('category')}\n"
        f"Function: {finding['function_name']} | Title: {finding['title']}\n"
        f"Snippet:\n{finding['code_snippet']}\n"
    )

    start = time.perf_counter()
    try:
        req = urllib.request.Request(
            f"{base_url}/api/generate",
            data=json.dumps(
                {
                    "model": model,
                    "prompt": prompt,
                    "format": "json",
                    "stream": False,
                    "options": {"temperature": 0.1},
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=120.0) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        is_timeout = "timed out" in str(exc.reason).lower()
        return SLMResult(
            status="timeout" if is_timeout else "unavailable",
            model_name=f"ollama/{model}",
            classification="unavailable",
            confidence=None,
            requires_escalation=True,
            escalation_reason=f"Ollama SLM ({model}) {'timed out' if is_timeout else 'unreachable'} at {base_url}.",
            decision_text=f"SLM unavailable ({'timeout' if is_timeout else 'connection refused'} at {base_url}); no SLM output generated.",
            latency_ms=elapsed,
        )
    except Exception as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        is_timeout = isinstance(exc, TimeoutError) or "timed out" in str(exc).lower()
        return SLMResult(
            status="timeout" if is_timeout else "error",
            model_name=f"ollama/{model}",
            classification="error",
            confidence=None,
            requires_escalation=True,
            escalation_reason=f"SLM error ({type(exc).__name__}).",
            decision_text=f"SLM invocation failed ({type(exc).__name__}); no SLM output generated.",
            latency_ms=elapsed,
        )

    elapsed = int((time.perf_counter() - start) * 1000)
    raw_response = str(payload.get("response", ""))
    parsed = _parse_slm_json(raw_response)

    prompt_tokens = int(payload.get("prompt_eval_count") or 0)
    eval_tokens = int(payload.get("eval_count") or 0)
    total_tokens = (prompt_tokens + eval_tokens) or None

    if not parsed:
        return SLMResult(
            status="invalid_response",
            model_name=f"ollama/{model}",
            classification="invalid_response",
            confidence=None,
            requires_escalation=True,
            escalation_reason="Ollama SLM returned non-JSON output.",
            decision_text=f"Ollama ({model}) returned invalid JSON response; escalated.",
            latency_ms=elapsed,
            token_usage=total_tokens,
        )

    raw_conf = parsed.get("confidence")
    try:
        conf = max(0.0, min(1.0, float(raw_conf))) if raw_conf is not None else None
    except (TypeError, ValueError):
        conf = None

    return SLMResult(
        status="ok",
        model_name=f"ollama/{model}",
        classification=str(parsed.get("classification", "routine")),
        confidence=conf,
        requires_escalation=bool(parsed.get("requires_escalation", False)),
        escalation_reason=parsed.get("escalation_reason"),
        decision_text=str(parsed.get("summary") or f"Ollama ({model}) classified finding."),
        latency_ms=elapsed,
        token_usage=total_tokens,
        explanation=str(parsed.get("explanation") or parsed.get("summary") or ""),
        recommendation=str(parsed.get("recommendation") or ""),
    )
