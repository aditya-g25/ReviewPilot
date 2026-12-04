from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from typing import Any


def get_llm_config() -> dict[str, Any]:
    api_key = (
        os.getenv("LLM_API_KEY", "").strip()
        or os.getenv("OPENAI_API_KEY", "").strip()
    )
    base_url = (
        os.getenv("LLM_BASE_URL", "").strip()
        or "https://api.openai.com/v1"
    ).rstrip("/")
    model = os.getenv("LLM_MODEL", "").strip() or "gpt-4o-mini"

    return {
        "api_key": api_key,
        "base_url": base_url,
        "model": model,
        "configured": bool(api_key),
    }


def check_llm_health() -> dict[str, Any]:
    """
    Verify cloud LLM connectivity, authentication, and model availability
    using the configured LLM_API_KEY, LLM_BASE_URL, and LLM_MODEL.
    """
    cfg = get_llm_config()
    if not cfg["configured"]:
        return {
            "reachable": False,
            "configured": False,
            "model_available": False,
            "base_url": cfg["base_url"],
            "configured_model": cfg["model"],
            "error": "LLM_API_KEY is not configured in environment variables.",
        }

    req = urllib.request.Request(
        f"{cfg['base_url']}/models",
        headers={
            "Authorization": f"Bearer {cfg['api_key']}",
            "Accept": "application/json",
            "User-Agent": "ReviewPilot-AI",
        },
        method="GET",
    )

    try:
        with urllib.request.urlopen(req, timeout=8.0) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        if exc.code in {401, 403}:
            msg = "LLM authentication failed: invalid or unauthorized LLM_API_KEY."
        elif exc.code == 429:
            msg = "LLM provider rate limit exceeded during health check."
        else:
            msg = f"LLM provider returned HTTP {exc.code}: {exc.reason}"
        return {
            "reachable": exc.code not in {502, 503, 504},
            "configured": True,
            "model_available": False,
            "base_url": cfg["base_url"],
            "configured_model": cfg["model"],
            "error": msg,
        }
    except Exception as exc:
        is_timeout = isinstance(exc, TimeoutError) or "timed out" in str(exc).lower()
        return {
            "reachable": False,
            "configured": True,
            "model_available": False,
            "base_url": cfg["base_url"],
            "configured_model": cfg["model"],
            "error": f"LLM provider {'timed out' if is_timeout else 'unreachable'} ({type(exc).__name__}).",
        }

    models_list = payload.get("data", [])
    model_ids = [str(m.get("id", "")) for m in models_list if isinstance(m, dict) and m.get("id")]
    model_available = True if not model_ids else (
        cfg["model"] in model_ids
        or any(mid.endswith(f"/{cfg['model']}") for mid in model_ids)
    )

    return {
        "reachable": True,
        "configured": True,
        "model_available": model_available,
        "base_url": cfg["base_url"],
        "configured_model": cfg["model"],
        "error": None if model_available else f"Configured model '{cfg['model']}' not listed by provider.",
    }


def analyze_python_code_with_llm(
    code: str,
    task: str = "Perform a deep Python code review focusing on security, correctness, and edge cases.",
    timeout_seconds: float = 30.0,
) -> dict[str, Any]:
    """
    Send Python source code and a code review task to the configured cloud LLM
    via OpenAI-compatible Chat Completions API. Never fabricates or mocks output.
    """
    cfg = get_llm_config()
    if not cfg["configured"]:
        return {
            "status": "unconfigured",
            "model": cfg["model"],
            "base_url": cfg["base_url"],
            "analysis": None,
            "latency_ms": 0,
            "token_usage": None,
            "error": "LLM_API_KEY is not configured in environment variables.",
        }

    prompt = (
        f"Task: {task}\n\n"
        f"Python Source Code:\n```python\n{code}\n```\n\n"
        "Provide an evidence-based code review with exact defect reasoning and remediation."
    )

    body = {
        "model": cfg["model"],
        "messages": [
            {
                "role": "system",
                "content": "You are a senior Python security and correctness code reviewer.",
            },
            {"role": "user", "content": prompt},
        ],
        "temperature": 0.1,
    }

    req = urllib.request.Request(
        f"{cfg['base_url']}/chat/completions",
        data=json.dumps(body).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {cfg['api_key']}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "ReviewPilot-AI",
        },
        method="POST",
    )

    start = time.perf_counter()
    try:
        with urllib.request.urlopen(req, timeout=timeout_seconds) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        if exc.code in {401, 403}:
            status = "auth_error"
            msg = "LLM authentication failed: check LLM_API_KEY."
        elif exc.code == 429:
            status = "rate_limited"
            msg = "LLM rate limit exceeded. Retry later."
        elif exc.code == 404:
            status = "model_not_found"
            msg = f"Configured LLM model '{cfg['model']}' was not found at {cfg['base_url']}."
        else:
            status = "error"
            msg = f"LLM provider HTTP {exc.code}: {exc.reason}"
        return {
            "status": status,
            "model": cfg["model"],
            "base_url": cfg["base_url"],
            "analysis": None,
            "latency_ms": elapsed,
            "token_usage": None,
            "error": msg,
        }
    except Exception as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        is_timeout = isinstance(exc, TimeoutError) or "timed out" in str(exc).lower()
        return {
            "status": "timeout" if is_timeout else "error",
            "model": cfg["model"],
            "base_url": cfg["base_url"],
            "analysis": None,
            "latency_ms": elapsed,
            "token_usage": None,
            "error": f"LLM request {'timed out' if is_timeout else 'failed'} ({type(exc).__name__}).",
        }

    elapsed = int((time.perf_counter() - start) * 1000)
    try:
        choices = payload.get("choices") or []
        content = choices[0]["message"]["content"]
        if not isinstance(content, str) or not content.strip():
            raise ValueError("Empty content")
    except Exception:
        return {
            "status": "invalid_response",
            "model": cfg["model"],
            "base_url": cfg["base_url"],
            "analysis": None,
            "latency_ms": elapsed,
            "token_usage": None,
            "error": "LLM returned a malformed or empty response payload.",
        }

    usage = payload.get("usage") or {}
    total_tokens = usage.get("total_tokens")
    if total_tokens is None and (
        usage.get("prompt_tokens") is not None or usage.get("completion_tokens") is not None
    ):
        total_tokens = int(usage.get("prompt_tokens") or 0) + int(usage.get("completion_tokens") or 0)

    return {
        "status": "ok",
        "model": str(payload.get("model") or cfg["model"]),
        "base_url": cfg["base_url"],
        "analysis": content.strip(),
        "latency_ms": elapsed,
        "token_usage": int(total_tokens) if total_tokens is not None else None,
        "error": None,
    }
