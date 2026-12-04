from __future__ import annotations

IGNORED_DIRS = {".git", ".venv", "venv", "__pycache__", "node_modules", ".pytest_cache"}


def extract_python_files(files: dict[str, str]) -> dict[str, str]:
    """
    Module 2: Python file extraction.
    Filters out non-Python files and ignored cache/venv directories.
    """
    extracted: dict[str, str] = {}
    for path, content in files.items():
        parts = set(path.replace("\\", "/").split("/"))
        if parts & IGNORED_DIRS:
            continue
        if path.endswith(".py"):
            extracted[path] = content
    return extracted
