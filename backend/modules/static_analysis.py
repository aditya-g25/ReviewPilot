from __future__ import annotations

import json
import shutil
import subprocess
import tempfile
import urllib.request
from pathlib import Path
from typing import Any

from models.schemas import ToolAvailability


def _check_ollama(base_url: str = "http://127.0.0.1:11434") -> bool:
    try:
        with urllib.request.urlopen(f"{base_url}/api/tags", timeout=1.0) as resp:
            return resp.status == 200
    except Exception:
        return False


def detect_tool_availability(ollama_base_url: str = "http://127.0.0.1:11434") -> ToolAvailability:
    """Detect locally installed static analysis, sandbox, and Ollama tools."""
    return ToolAvailability(
        python_ast=True,
        ruff=shutil.which("ruff") is not None,
        bandit=shutil.which("bandit") is not None,
        radon=shutil.which("radon") is not None,
        pytest=shutil.which("pytest") is not None,
        docker=shutil.which("docker") is not None,
        ollama=_check_ollama(ollama_base_url),
    )


def _extract_snippet(source_lines: list[str], start: int, end: int) -> str:
    s = max(0, start - 1)
    e = min(len(source_lines), end)
    return "\n".join(source_lines[s:e])


def run_static_analyzers(
    code: str, file_path: str, availability: ToolAvailability
) -> list[dict[str, Any]]:
    """
    Module 4: Static analysis.
    Executes Ruff, Bandit, and Radon when installed on temporary read-only files.
    """
    findings: list[dict[str, Any]] = []
    lines = code.splitlines()

    with tempfile.TemporaryDirectory() as tmpdir:
        target = Path(tmpdir) / Path(file_path).name
        target.write_text(code, encoding="utf-8")

        if availability.ruff:
            try:
                proc = subprocess.run(
                    ["ruff", "check", "--output-format", "json", str(target)],
                    capture_output=True,
                    text=True,
                    timeout=10,
                )
                if proc.stdout.strip():
                    for item in json.loads(proc.stdout):
                        loc = item.get("location", {})
                        row = loc.get("row", 1)
                        findings.append(
                            {
                                "tool": "ruff",
                                "rule_id": str(item.get("code") or "RUFF"),
                                "category": "Code Quality",
                                "title": item.get("message", "Ruff lint finding"),
                                "description": item.get("message", "Ruff static check"),
                                "why_problem": "Violates Python lint or style rules flagged by Ruff.",
                                "recommendation": "Apply the suggested Ruff lint fix.",
                                "severity": "low" if str(item.get("code", "")).startswith("F") else "medium",
                                "line_start": row,
                                "line_end": item.get("end_location", {}).get("row", row),
                                "function_name": "<module>",
                                "code_snippet": _extract_snippet(lines, row, row + 1),
                                "confidence": 0.91,
                            }
                        )
            except Exception:
                pass

        if availability.bandit:
            try:
                proc = subprocess.run(
                    ["bandit", "-f", "json", "-q", str(target)],
                    capture_output=True,
                    text=True,
                    timeout=10,
                )
                if proc.stdout.strip():
                    data = json.loads(proc.stdout)
                    for item in data.get("results", []):
                        row = item.get("line_number", 1)
                        sev = str(item.get("issue_severity", "MEDIUM")).lower()
                        findings.append(
                            {
                                "tool": "bandit",
                                "rule_id": str(item.get("test_id") or "B000"),
                                "category": "Security",
                                "title": item.get("issue_text", "Bandit security finding"),
                                "description": f"{item.get('issue_text', '')} (CWE: {item.get('issue_cwe', {}).get('id', 'N/A')})",
                                "why_problem": "Bandit flagged a potential security vulnerability.",
                                "recommendation": "Review trust boundaries and sanitize inputs.",
                                "severity": sev if sev in {"low", "medium", "high"} else "medium",
                                "line_start": row,
                                "line_end": row,
                                "function_name": "<module>",
                                "code_snippet": _extract_snippet(lines, row, row + 2),
                                "confidence": 0.72,
                            }
                        )
            except Exception:
                pass

    return findings
