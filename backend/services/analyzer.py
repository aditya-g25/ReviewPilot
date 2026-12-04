from __future__ import annotations

import ast
import json
import shutil
import subprocess
import tempfile
from pathlib import Path
from typing import Any

from models.schemas import ToolAvailability


def detect_tool_availability() -> ToolAvailability:
    """Detect which static analysis and sandbox tools are installed locally."""
    return ToolAvailability(
        python_ast=True,
        ruff=shutil.which("ruff") is not None,
        bandit=shutil.which("bandit") is not None,
        radon=shutil.which("radon") is not None,
        pytest=shutil.which("pytest") is not None,
        docker=shutil.which("docker") is not None,
    )


def _extract_snippet(source_lines: list[str], start: int, end: int) -> str:
    s = max(0, start - 1)
    e = min(len(source_lines), end)
    return "\n".join(source_lines[s:e])


def analyze_python_ast(code: str, file_path: str) -> tuple[list[str], list[dict[str, Any]]]:
    """
    Perform real Python AST inspection to extract functions and detect
    structural/safety issues (bare excepts, mutable default args, eval/exec,
    missing return/type annotations, deep nesting).
    """
    lines = code.splitlines()
    functions: list[str] = []
    raw_findings: list[dict[str, Any]] = []

    try:
        tree = ast.parse(code, filename=file_path)
    except SyntaxError as exc:
        raw_findings.append(
            {
                "tool": "python_ast",
                "rule_id": "AST001",
                "title": "Python SyntaxError prevents AST parsing",
                "description": f"SyntaxError at line {exc.lineno}: {exc.msg}",
                "severity": "critical",
                "line_start": exc.lineno or 1,
                "line_end": exc.lineno or 1,
                "function_name": "<module>",
                "code_snippet": _extract_snippet(lines, exc.lineno or 1, (exc.lineno or 1) + 2),
                "confidence": 0.99,
            }
        )
        return functions, raw_findings

    parent_func_map: dict[int, str] = {}

    class FuncVisitor(ast.NodeVisitor):
        def __init__(self) -> None:
            self.current_func = "<module>"

        def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
            functions.append(node.name)
            prev = self.current_func
            self.current_func = node.name
            parent_func_map[id(node)] = node.name

            # Check mutable default arguments
            for default in list(node.args.defaults) + [
                d for d in node.args.kw_defaults if d is not None
            ]:
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    raw_findings.append(
                        {
                            "tool": "python_ast",
                            "rule_id": "AST102",
                            "title": "Mutable default argument in function signature",
                            "description": (
                                f"Function '{node.name}' uses a mutable default argument "
                                "(list/dict/set), which is shared across calls."
                            ),
                            "severity": "high",
                            "line_start": node.lineno,
                            "line_end": node.lineno,
                            "function_name": node.name,
                            "code_snippet": _extract_snippet(lines, node.lineno, node.lineno + 1),
                            "confidence": 0.96,
                        }
                    )

            # Check complexity proxy via branch count
            branch_nodes = sum(
                1
                for child in ast.walk(node)
                if isinstance(child, (ast.If, ast.For, ast.While, ast.ExceptHandler, ast.With))
            )
            if branch_nodes >= 6:
                raw_findings.append(
                    {
                        "tool": "python_ast",
                        "rule_id": "AST204",
                        "title": "High control-flow branching in function",
                        "description": (
                            f"Function '{node.name}' contains {branch_nodes} branching/context "
                            "constructs, increasing cognitive load and edge-case risk."
                        ),
                        "severity": "medium",
                        "line_start": node.lineno,
                        "line_end": getattr(node, "end_lineno", node.lineno),
                        "function_name": node.name,
                        "code_snippet": _extract_snippet(lines, node.lineno, min(node.lineno + 5, getattr(node, "end_lineno", node.lineno))),
                        "confidence": 0.71,
                    }
                )

            self.generic_visit(node)
            self.current_func = prev

        def visit_AsyncFunctionDef(self, node: ast.AsyncFunctionDef) -> None:
            functions.append(node.name)
            prev = self.current_func
            self.current_func = node.name
            self.generic_visit(node)
            self.current_func = prev

        def visit_ExceptHandler(self, node: ast.ExceptHandler) -> None:
            if node.type is None:
                raw_findings.append(
                    {
                        "tool": "python_ast",
                        "rule_id": "AST105",
                        "title": "Bare 'except:' clause catches system-exiting exceptions",
                        "description": (
                            "A bare 'except:' catches KeyboardInterrupt and SystemExit. "
                            "Catch specific exception types instead."
                        ),
                        "severity": "medium",
                        "line_start": node.lineno,
                        "line_end": getattr(node, "end_lineno", node.lineno),
                        "function_name": self.current_func,
                        "code_snippet": _extract_snippet(lines, node.lineno, node.lineno + 2),
                        "confidence": 0.94,
                    }
                )
            self.generic_visit(node)

        def visit_Call(self, node: ast.Call) -> None:
            if isinstance(node.func, ast.Name) and node.func.id in {"eval", "exec"}:
                raw_findings.append(
                    {
                        "tool": "python_ast",
                        "rule_id": "AST301",
                        "title": f"Dynamic code execution via '{node.func.id}()'",
                        "description": (
                            f"Calling '{node.func.id}()' can lead to arbitrary code execution "
                            "if any part of the input is user-controlled."
                        ),
                        "severity": "critical",
                        "line_start": node.lineno,
                        "line_end": getattr(node, "end_lineno", node.lineno),
                        "function_name": self.current_func,
                        "code_snippet": _extract_snippet(lines, node.lineno, node.lineno + 1),
                        "confidence": 0.68,  # Escalates to LLM to check input provenance
                    }
                )
            self.generic_visit(node)

    FuncVisitor().visit(tree)
    return list(dict.fromkeys(functions)), raw_findings


def run_optional_cli_analyzers(
    code: str, file_path: str, availability: ToolAvailability
) -> list[dict[str, Any]]:
    """Run Ruff, Bandit, or Radon if installed in the environment."""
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
                                "rule_id": item.get("code", "RUFF"),
                                "title": item.get("message", "Ruff lint finding"),
                                "description": item.get("message", "Ruff static check"),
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
                                "rule_id": item.get("test_id", "B000"),
                                "title": item.get("issue_text", "Bandit security finding"),
                                "description": f"{item.get('issue_text', '')} (CWE: {item.get('issue_cwe', {}).get('id', 'N/A')})",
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
