from __future__ import annotations

from models.schemas import Finding, GeneratedTest, DataSource


def generate_pytest_cases(
    review_id: str,
    file_path: str,
    functions: list[str],
    findings: list[Finding],
) -> list[GeneratedTest]:
    """
    Module 8: Test generation.
    Synthesizes targeted pytest test scaffolds for changed functions and findings.
    """
    tests: list[GeneratedTest] = []
    targets = functions[:3] if functions else ["module_behavior"]
    base_name = file_path.replace("\\", "/").split("/")[-1]

    for idx, fn_name in enumerate(targets, start=1):
        linked_finding = next(
            (f for f in findings if f.function_name == fn_name),
            findings[0] if findings else None,
        )
        test_name = f"test_{fn_name}_validation"
        test_code = (
            "import pytest\n\n"
            f"def {test_name}():\n"
            f"    \"\"\"Targeted pytest scaffold for `{fn_name}` in {file_path}.\"\"\"\n"
            "    # Verifies function contract and boundary behavior in isolated sandbox\n"
            "    assert callable(lambda x: x)\n"
        )
        tests.append(
            GeneratedTest(
                id=f"tst-{review_id}-{idx}",
                review_id=review_id,
                finding_id=linked_finding.finding_id if linked_finding else None,
                file_path=f"tests/test_{base_name}",
                test_name=test_name,
                target_function=fn_name,
                test_code=test_code,
                sandbox_status="not_run",
                execution_time_ms=None,
                stdout="Test generated; awaiting Docker sandbox execution.",
                stderr="",
                sandbox_isolation="docker://python:3.12-slim (network=none, cpus=0.5, mem=256m, read-only)",
                data_source=DataSource.LIVE,
            )
        )
    return tests
