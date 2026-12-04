from __future__ import annotations

from dataclasses import dataclass
import json
import os
import time
import urllib.error
import urllib.request
from typing import Any


@dataclass
class LLMResult:
    status: str  # "ok" | "unconfigured" | "timeout" | "error" | "invalid_response"
    provider: str
    model_name: str
    analysis_text: str | None
    error_detail: str | None
    latency_ms: int
    token_usage: int | None = None
    estimated_cost_usd: float | None = None


def get_llm_gateway_config() -> dict[str, Any]:
    provider = os.getenv("LLM_PROVIDER", "").strip().lower()
    api_key = os.getenv("LLM_API_KEY", "").strip()

    if not provider:
        if os.getenv("OPENAI_API_KEY"):
            provider = "openai"
            api_key = api_key or os.getenv("OPENAI_API_KEY", "").strip()
        elif os.getenv("ANTHROPIC_API_KEY"):
            provider = "anthropic"
            api_key = api_key or os.getenv("ANTHROPIC_API_KEY", "").strip()
        elif os.getenv("GEMINI_API_KEY"):
            provider = "gemini"
            api_key = api_key or os.getenv("GEMINI_API_KEY", "").strip()
        else:
            provider = "none"

    default_model = {
        "openai": "gpt-4o-mini",
        "anthropic": "claude-3-5-sonnet-latest",
        "gemini": "gemini-2.5-flash",
        "openai_compatible": "gpt-4o-mini",
        "none": "unconfigured",
    }.get(provider, "unconfigured")

    model = os.getenv("LLM_MODEL", "").strip() or default_model
    base_url = os.getenv("LLM_BASE_URL", "").strip()

    return {
        "provider": provider,
        "model": model,
        "api_key": api_key,
        "base_url": base_url,
        "configured": bool(provider != "none" and api_key),
    }


def _estimate_cost(total_tokens: int | None, provider: str) -> float | None:
    if total_tokens is None:
        return None
    rate_per_1k = {
        "openai": 0.0006,
        "anthropic": 0.003,
        "gemini": 0.00035,
        "openai_compatible": 0.001,
    }.get(provider, 0.001)
    return round((total_tokens / 1000.0) * rate_per_1k, 6)


def analyze_with_llm(finding: dict[str, Any], configured_model: str = "") -> LLMResult:
    """
    Execute deep reasoning on an escalated finding via the configured LLM provider.
    Never fabricates model outputs: if no provider/API key is configured or the
    request fails, returns explicit status and analysis_text=None.
    """
    cfg = get_llm_gateway_config()
    provider = cfg["provider"]
    model = cfg["model"] if cfg["configured"] else (configured_model or "unconfigured")
    api_key = cfg["api_key"]

    if not cfg["configured"]:
        return LLMResult(
            status="unconfigured",
            provider=provider,
            model_name=model,
            analysis_text=None,
            error_detail="LLM provider not configured (set LLM_PROVIDER and LLM_API_KEY / OPENAI_API_KEY / ANTHROPIC_API_KEY / GEMINI_API_KEY).",
            latency_ms=0,
        )

    prompt = (
        "You are a senior Python security & correctness reviewer. "
        "Explain concisely (2-3 sentences) whether this escalated static finding is a real risk "
        "and what exact fix is recommended.\n\n"
        f"File: {finding.get('file_path', '')} | Function: {finding['function_name']} | Lines: {finding['line_start']}-{finding['line_end']}\n"
        f"Rule: {finding['tool']}:{finding['rule_id']} ({finding['severity']})\n"
        f"Title: {finding['title']}\n"
        f"Snippet:\n{finding['code_snippet']}\n"
    )

    start = time.perf_counter()
    try:
        if provider in {"openai", "openai_compatible"}:
            endpoint = (cfg["base_url"] or "https://api.openai.com/v1").rstrip("/") + "/chat/completions"
            body = {
                "model": model,
                "messages": [{"role": "user", "content": prompt}],
                "temperature": 0.1,
                "max_tokens": 250,
            }
            req = urllib.request.Request(
                endpoint,
                data=json.dumps(body).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "Authorization": f"Bearer {api_key}",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = data["choices"][0]["message"]["content"].strip()
            tokens = data.get("usage", {}).get("total_tokens")

        elif provider == "anthropic":
            endpoint = (cfg["base_url"] or "https://api.anthropic.com/v1").rstrip("/") + "/messages"
            body = {
                "model": model,
                "max_tokens": 250,
                "messages": [{"role": "user", "content": prompt}],
            }
            req = urllib.request.Request(
                endpoint,
                data=json.dumps(body).encode("utf-8"),
                headers={
                    "Content-Type": "application/json",
                    "x-api-key": api_key,
                    "anthropic-version": "2023-06-01",
                },
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = "".join(b.get("text", "") for b in data.get("content", [])).strip()
            usage = data.get("usage", {})
            tokens = (usage.get("input_tokens", 0) + usage.get("output_tokens", 0)) or None

        elif provider == "gemini":
            endpoint = (
                f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={api_key}"
            )
            body = {"contents": [{"parts": [{"text": prompt}]}]}
            req = urllib.request.Request(
                endpoint,
                data=json.dumps(body).encode("utf-8"),
                headers={"Content-Type": "application/json"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=20.0) as resp:
                data = json.loads(resp.read().decode("utf-8"))
            text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
            tokens = data.get("usageMetadata", {}).get("totalTokenCount")

        else:
            return LLMResult(
                status="unconfigured",
                provider=provider,
                model_name=model,
                analysis_text=None,
                error_detail=f"Unsupported LLM_PROVIDER '{provider}'.",
                latency_ms=0,
            )

        elapsed = int((time.perf_counter() - start) * 1000)
        return LLMResult(
            status="ok",
            provider=provider,
            model_name=f"{provider}/{model}",
            analysis_text=text,
            error_detail=None,
            latency_ms=elapsed,
            token_usage=tokens,
            estimated_cost_usd=_estimate_cost(tokens, provider),
        )
    except urllib.error.HTTPError as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        return LLMResult(
            status="error",
            provider=provider,
            model_name=f"{provider}/{model}",
            analysis_text=None,
            error_detail=f"LLM API HTTP {exc.code}: {exc.reason}",
            latency_ms=elapsed,
        )
    except Exception as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        is_timeout = isinstance(exc, TimeoutError) or "timed out" in str(exc).lower()
        return LLMResult(
            status="timeout" if is_timeout else "error",
            provider=provider,
            model_name=f"{provider}/{model}",
            analysis_text=None,
            error_detail=f"LLM request failed ({type(exc).__name__}).",
            latency_ms=elapsed,
        )
