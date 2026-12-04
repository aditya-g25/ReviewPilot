from __future__ import annotations

import json
import sqlite3
from pathlib import Path
from typing import Any

DB_PATH = Path(__file__).resolve().parent.parent / "reviewpilot.db"


def get_connection() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH, check_same_thread=False)
    conn.row_factory = sqlite3.Row
    return conn


def init_db() -> None:
    conn = get_connection()
    cur = conn.cursor()

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS repositories (
            id TEXT PRIMARY KEY,
            full_name TEXT UNIQUE NOT NULL,
            url TEXT NOT NULL,
            default_branch TEXT NOT NULL DEFAULT 'main',
            python_version TEXT NOT NULL DEFAULT '3.12',
            webhook_active INTEGER NOT NULL DEFAULT 0,
            tools_enabled_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS reviews (
            id TEXT PRIMARY KEY,
            repo_full_name TEXT NOT NULL,
            pr_number INTEGER NOT NULL,
            pr_title TEXT NOT NULL,
            author TEXT NOT NULL,
            branch_head TEXT NOT NULL,
            branch_base TEXT NOT NULL,
            commit_sha TEXT NOT NULL,
            created_at TEXT NOT NULL,
            status TEXT NOT NULL,
            changed_files_json TEXT NOT NULL,
            changed_functions_json TEXT NOT NULL,
            pipeline_stages_json TEXT NOT NULL,
            findings_count INTEGER NOT NULL,
            slm_resolved_count INTEGER NOT NULL,
            llm_escalated_count INTEGER NOT NULL,
            tests_generated_count INTEGER NOT NULL,
            tests_passed_count INTEGER NOT NULL,
            estimated_cost_usd REAL NOT NULL,
            total_duration_ms INTEGER NOT NULL,
            report_markdown TEXT NOT NULL,
            slm_model TEXT NOT NULL,
            llm_model TEXT NOT NULL
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS findings (
            finding_id TEXT PRIMARY KEY,
            review_id TEXT NOT NULL,
            file_path TEXT NOT NULL,
            line_number INTEGER NOT NULL,
            line_end INTEGER NOT NULL,
            function_name TEXT NOT NULL,
            category TEXT NOT NULL,
            severity TEXT NOT NULL,
            title TEXT NOT NULL,
            description TEXT NOT NULL,
            detected_by TEXT NOT NULL,
            tool TEXT NOT NULL,
            rule_id TEXT NOT NULL,
            confidence REAL NOT NULL,
            triage_tier TEXT NOT NULL,
            slm_decision TEXT NOT NULL,
            llm_analysis TEXT,
            llm_escalation_reason TEXT,
            generated_test TEXT,
            validation_status TEXT NOT NULL,
            recommendation TEXT NOT NULL,
            why_problem TEXT,
            code_snippet TEXT NOT NULL,
            model_used TEXT,
            routing_basis TEXT,
            model_latency_ms INTEGER,
            token_usage INTEGER,
            estimated_cost_usd REAL,
            model_status TEXT,
            FOREIGN KEY (review_id) REFERENCES reviews(id)
        )
        """
    )

    # Safe schema migration for existing SQLite databases
    existing_cols = {
        r[1] for r in cur.execute("PRAGMA table_info(findings)").fetchall()
    }
    for col_name, col_type in [
        ("model_used", "TEXT"),
        ("routing_basis", "TEXT"),
        ("model_latency_ms", "INTEGER"),
        ("token_usage", "INTEGER"),
        ("estimated_cost_usd", "REAL"),
        ("model_status", "TEXT"),
    ]:
        if col_name not in existing_cols:
            cur.execute(f"ALTER TABLE findings ADD COLUMN {col_name} {col_type}")

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS tests (
            id TEXT PRIMARY KEY,
            review_id TEXT NOT NULL,
            finding_id TEXT,
            file_path TEXT NOT NULL,
            test_name TEXT NOT NULL,
            target_function TEXT NOT NULL,
            test_code TEXT NOT NULL,
            sandbox_status TEXT NOT NULL,
            execution_time_ms INTEGER,
            stdout TEXT NOT NULL,
            stderr TEXT NOT NULL,
            sandbox_isolation TEXT NOT NULL,
            FOREIGN KEY (review_id) REFERENCES reviews(id)
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS model_metadata (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            slm_model TEXT NOT NULL,
            llm_model TEXT NOT NULL,
            ollama_base_url TEXT NOT NULL,
            escalation_confidence_threshold REAL NOT NULL,
            max_cyclomatic_complexity INTEGER NOT NULL,
            docker_image TEXT NOT NULL,
            docker_timeout_seconds INTEGER NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS github_auth (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            access_token TEXT NOT NULL,
            username TEXT NOT NULL,
            avatar_url TEXT,
            auth_mode TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )
        """
    )

    # Seed default model metadata if empty
    cur.execute("SELECT COUNT(*) FROM model_metadata")
    if cur.fetchone()[0] == 0:
        cur.execute(
            """
            INSERT INTO model_metadata (
                id, slm_model, llm_model, ollama_base_url,
                escalation_confidence_threshold, max_cyclomatic_complexity,
                docker_image, docker_timeout_seconds, updated_at
            ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
            """,
            (
                "qwen2.5-coder:3b",
                "claude-3.7-sonnet / gpt-4o",
                "http://localhost:11434",
                0.78,
                10,
                "python:3.12-slim",
                30,
            ),
        )

    conn.commit()
    conn.close()


def query_all(sql: str, params: tuple[Any, ...] = ()) -> list[dict[str, Any]]:
    conn = get_connection()
    rows = [dict(r) for r in conn.execute(sql, params).fetchall()]
    conn.close()
    return rows


def execute_write(sql: str, params: tuple[Any, ...] = ()) -> None:
    conn = get_connection()
    conn.execute(sql, params)
    conn.commit()
    conn.close()


def dumps_json(data: Any) -> str:
    return json.dumps(data)
