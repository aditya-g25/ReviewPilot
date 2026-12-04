from __future__ import annotations

import json
import os
import time
import urllib.error
import urllib.request
from typing import Any


def get_ollama_config(
    base_url: str | None = None, model: str | None = None
) -> tuple[str, str]:
    resolved_url = (
        base_url
        or os.getenv("OLLAMA_BASE_URL", "http://localhost:11434")
    ).strip().rstrip("/")
    resolved_model = (
        os.getenv("OLLAMA_SLM_MODEL", "").strip()
        or (model or "").strip()
        or "qwen2.5-coder:3b"
    )
    return resolved_url, resolved_model


def check_ollama_health(
    base_url: str | None = None, model: str | None = None
) -> dict[str, Any]:
    """
    Verify that the local Ollama HTTP API is reachable and the configured
    SLM model (default: qwen2.5-coder:3b) is installed.
    """
    url, target_model = get_ollama_config(base_url, model)
    try:
        req = urllib.request.Request(f"{url}/api/tags", method="GET")
        with urllib.request.urlopen(req, timeout=3.0) as resp:
            if resp.status != 200:
                return {
                    "reachable": False,
                    "model_available": False,
                    "base_url": url,
                    "configured_model": target_model,
                    "installed_models": [],
                    "error": f"Ollama returned HTTP {resp.status}",
                }
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.URLError as exc:
        return {
            "reachable": False,
            "model_available": False,
            "base_url": url,
            "configured_model": target_model,
            "installed_models": [],
            "error": f"Ollama unreachable at {url}: {exc.reason}",
        }
    except Exception as exc:
        return {
            "reachable": False,
            "model_available": False,
            "base_url": url,
            "configured_model": target_model,
            "installed_models": [],
            "error": f"Health check failed ({type(exc).__name__})",
        }

    installed = [str(m.get("name", "")) for m in payload.get("models", []) if m.get("name")]
    model_available = any(
        name == target_model or name.startswith(f"{target_model}:")
        for name in installed
    )
    return {
        "reachable": True,
        "model_available": model_available,
        "base_url": url,
        "configured_model": target_model,
        "installed_models": installed,
        "error": None if model_available else f"Model '{target_model}' not found in Ollama.",
    }


def analyze_python_code_with_ollama(
    code: str,
    task: str = "Review this Python code for bugs, security risks, and code quality issues.",
    base_url: str | None = None,
    model: str | None = None,
    timeout_seconds: float = 120.0,
) -> dict[str, Any]:
    """
    Send Python source code and a code review task to the local Ollama HTTP API
    and return the model's actual response without simulation or fallback text.
    """
    url, target_model = get_ollama_config(base_url, model)
    prompt = (
        f"Task: {task}\n\n"
        f"Python Source Code:\n```python\n{code}\n```\n\n"
        "Provide a clear, evidence-based technical code review."
    )

    start = time.perf_counter()
    try:
        req = urllib.request.Request(
            f"{url}/api/generate",
            data=json.dumps(
                {
                    "model": target_model,
                    "prompt": prompt,
                    "stream": False,
                    "options": {"temperature": 0.1},
                }
            ).encode("utf-8"),
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        with urllib.request.urlopen(req, timeout=timeout_seconds) as resp:
            payload = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        return {
            "status": "error",
            "model": target_model,
            "base_url": url,
            "analysis": None,
            "latency_ms": elapsed,
            "token_usage": None,
            "error": f"Ollama HTTP {exc.code}: {exc.reason}",
        }
    except urllib.error.URLError as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        is_timeout = "timed out" in str(exc.reason).lower()
        return {
            "status": "timeout" if is_timeout else "unavailable",
            "model": target_model,
            "base_url": url,
            "analysis": None,
            "latency_ms": elapsed,
            "token_usage": None,
            "error": f"Ollama {'timed out' if is_timeout else 'unreachable'} at {url}.",
        }
    except Exception as exc:
        elapsed = int((time.perf_counter() - start) * 1000)
        is_timeout = isinstance(exc, TimeoutError) or "timed out" in str(exc).lower()
        return {
            "status": "timeout" if is_timeout else "error",
            "model": target_model,
            "base_url": url,
            "analysis": None,
            "latency_ms": elapsed,
            "token_usage": None,
            "error": f"Ollama request failed ({type(exc).__name__}).",
        }

    elapsed = int((time.perf_counter() - start) * 1000)
    response_text = payload.get("response")
    if not isinstance(response_text, str) or not response_text.strip():
        return {
            "status": "invalid_response",
            "model": target_model,
            "base_url": url,
            "analysis": None,
            "latency_ms": elapsed,
            "token_usage": None,
            "error": "Ollama returned an empty or invalid response payload.",
        }

    prompt_tokens = int(payload.get("prompt_eval_count") or 0)
    eval_tokens = int(payload.get("eval_count") or 0)
    total_tokens = (prompt_tokens + eval_tokens) or None

    return {
        "status": "ok",
        "model": target_model,
        "base_url": url,
        "analysis": response_text.strip(),
        "latency_ms": elapsed,
        "token_usage": total_tokens,
        "error": None,
    }
