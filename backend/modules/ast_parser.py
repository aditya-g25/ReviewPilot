from __future__ import annotations

import ast
from typing import Any


def _extract_snippet(source_lines: list[str], start: int, end: int) -> str:
    s = max(0, start - 1)
    e = min(len(source_lines), end)
    return "\n".join(source_lines[s:e])


def parse_python_ast(code: str, file_path: str) -> tuple[list[str], list[dict[str, Any]]]:
    """
    Module 3: AST parsing.
    Extracts changed Python functions and detects structural defects
    (SyntaxError, mutable defaults, bare except, high branching, eval/exec).
    """
    lines = code.splitlines()
    functions: list[str] = []
    findings: list[dict[str, Any]] = []

    try:
        tree = ast.parse(code, filename=file_path)
    except SyntaxError as exc:
        findings.append(
            {
                "tool": "python_ast",
                "rule_id": "AST001",
                "category": "Correctness",
                "title": "Python SyntaxError prevents AST parsing",
                "description": f"SyntaxError at line {exc.lineno}: {exc.msg}",
                "why_problem": "Invalid Python syntax causes module import failure at runtime.",
                "recommendation": "Fix the syntax error near the flagged line before merging.",
                "severity": "critical",
                "line_start": exc.lineno or 1,
                "line_end": exc.lineno or 1,
                "function_name": "<module>",
                "code_snippet": _extract_snippet(lines, exc.lineno or 1, (exc.lineno or 1) + 2),
                "confidence": 0.99,
            }
        )
        return functions, findings

    class Visitor(ast.NodeVisitor):
        def __init__(self) -> None:
            self.current_func = "<module>"

        def visit_FunctionDef(self, node: ast.FunctionDef) -> None:
            functions.append(node.name)
            prev = self.current_func
            self.current_func = node.name

            for default in list(node.args.defaults) + [
                d for d in node.args.kw_defaults if d is not None
            ]:
                if isinstance(default, (ast.List, ast.Dict, ast.Set)):
                    findings.append(
                        {
                            "tool": "python_ast",
                            "rule_id": "AST102",
                            "category": "Correctness",
                            "title": "Mutable default argument in function signature",
                            "description": (
                                f"Function '{node.name}' uses a mutable default argument "
                                "(list/dict/set), which is shared across calls."
                            ),
                            "why_problem": "Default container objects are evaluated once at function definition time, leaking state across calls.",
                            "recommendation": "Use `None` as the default value and instantiate a new container inside the function body.",
                            "severity": "high",
                            "line_start": node.lineno,
                            "line_end": node.lineno,
                            "function_name": node.name,
                            "code_snippet": _extract_snippet(lines, node.lineno, node.lineno + 1),
                            "confidence": 0.96,
                        }
                    )

            branch_nodes = sum(
                1
                for child in ast.walk(node)
                if isinstance(child, (ast.If, ast.For, ast.While, ast.ExceptHandler, ast.With))
            )
            if branch_nodes >= 6:
                findings.append(
                    {
                        "tool": "python_ast",
                        "rule_id": "AST204",
                        "category": "Complexity",
                        "title": "High control-flow branching in function",
                        "description": (
                            f"Function '{node.name}' contains {branch_nodes} branching/context "
                            "constructs, increasing cognitive load and edge-case risk."
                        ),
                        "why_problem": "High branching complexity increases the chance of untested edge cases.",
                        "recommendation": "Refactor conditional branches into smaller helper functions or lookup tables.",
                        "severity": "medium",
                        "line_start": node.lineno,
                        "line_end": getattr(node, "end_lineno", node.lineno),
                        "function_name": node.name,
                        "code_snippet": _extract_snippet(
                            lines, node.lineno, min(node.lineno + 5, getattr(node, "end_lineno", node.lineno))
                        ),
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
                findings.append(
                    {
                        "tool": "python_ast",
                        "rule_id": "AST105",
                        "category": "Correctness",
                        "title": "Bare 'except:' clause catches system-exiting exceptions",
                        "description": (
                            "A bare 'except:' catches KeyboardInterrupt and SystemExit. "
                            "Catch specific exception types instead."
                        ),
                        "why_problem": "Swallowing all exceptions masks bugs and blocks graceful process shutdown.",
                        "recommendation": "Catch specific exceptions such as `except (ValueError, KeyError) as exc:`.",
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
                findings.append(
                    {
                        "tool": "python_ast",
                        "rule_id": "AST301",
                        "category": "Security",
                        "title": f"Dynamic code execution via '{node.func.id}()'",
                        "description": (
                            f"Calling '{node.func.id}()' can lead to arbitrary code execution "
                            "if any part of the input is user-controlled."
                        ),
                        "why_problem": "If untrusted data reaches `eval`/`exec`, attackers can execute arbitrary Python code.",
                        "recommendation": "Replace `eval`/`exec` with `ast.literal_eval` or an explicit expression parser.",
                        "severity": "critical",
                        "line_start": node.lineno,
                        "line_end": getattr(node, "end_lineno", node.lineno),
                        "function_name": self.current_func,
                        "code_snippet": _extract_snippet(lines, node.lineno, node.lineno + 1),
                        "confidence": 0.68,
                    }
                )
            self.generic_visit(node)

    Visitor().visit(tree)
    return list(dict.fromkeys(functions)), findings
