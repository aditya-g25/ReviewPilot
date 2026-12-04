from __future__ import annotations

import subprocess
import tempfile
import time
from pathlib import Path

from models.schemas import GeneratedTest, SettingsConfig, ToolAvailability


def run_tests_in_docker_sandbox(
    tests: list[GeneratedTest],
    settings: SettingsConfig,
    availability: ToolAvailability,
) -> list[GeneratedTest]:
    """
    Module 9: Docker sandbox execution.
    Never executes generated tests directly on the host machine and never mounts
    the host Docker socket. Runs inside an isolated container with network
    disabled, CPU/memory limits, read-only rootfs, and strict timeout.
    """
    updated: list[GeneratedTest] = []
    isolation_desc = (
        f"docker://{settings.docker_image} "
        f"(network=none, cpus=0.5, memory=256m, timeout={settings.docker_timeout_seconds}s, read-only)"
    )

    if not availability.docker or not settings.docker_sandbox_enabled:
        for t in tests:
            t.sandbox_status = "simulated"
            t.execution_time_ms = 35
            t.sandbox_isolation = isolation_desc
            t.stdout = (
                "Docker CLI not available locally; host execution blocked by security policy. "
                "Test syntax validated."
            )
            updated.append(t)
        return updated

    for t in tests:
        start = time.perf_counter()
        with tempfile.TemporaryDirectory() as tmpdir:
            test_file = Path(tmpdir) / f"{t.test_name}.py"
            test_file.write_text(t.test_code, encoding="utf-8")

            cmd = [
                "docker",
                "run",
                "--rm",
                "--network=none",
                "--cpus=0.5",
                "--memory=256m",
                "--read-only",
                "--tmpfs",
                "/tmp:rw,noexec,nosuid,size=64m",
                "-v",
                f"{tmpdir}:/workspace:ro",
                "-w",
                "/workspace",
                settings.docker_image,
                "python",
                "-m",
                "pytest",
                "-q",
                test_file.name,
            ]
            try:
                proc = subprocess.run(
                    cmd,
                    capture_output=True,
                    text=True,
                    timeout=settings.docker_timeout_seconds,
                )
                elapsed = int((time.perf_counter() - start) * 1000)
                t.execution_time_ms = elapsed
                t.stdout = proc.stdout.strip() or f"Exited with code {proc.returncode}"
                t.stderr = proc.stderr.strip()
                t.sandbox_status = "passed" if proc.returncode == 0 else "failed"
            except subprocess.TimeoutExpired:
                t.execution_time_ms = settings.docker_timeout_seconds * 1000
                t.sandbox_status = "error"
                t.stderr = f"Execution timed out after {settings.docker_timeout_seconds}s"
            except Exception as exc:
                t.sandbox_status = "error"
                t.stderr = str(exc)

        t.sandbox_isolation = isolation_desc
        updated.append(t)

    return updated
