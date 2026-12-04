from __future__ import annotations

import base64
import json
import os
import secrets
import urllib.error
import urllib.parse
import urllib.request
from typing import Any

from db.database import execute_write, query_all

GITHUB_API_BASE = "https://api.github.com"
_OAUTH_STATES: set[str] = set()


class GitHubAPIError(Exception):
    def __init__(self, status_code: int, message: str) -> None:
        super().__init__(message)
        self.status_code = status_code
        self.message = message


def get_oauth_config() -> dict[str, str]:
    return {
        "client_id": os.getenv("GITHUB_CLIENT_ID", "").strip(),
        "client_secret": os.getenv("GITHUB_CLIENT_SECRET", "").strip(),
        "redirect_uri": os.getenv(
            "GITHUB_REDIRECT_URI", "http://127.0.0.1:8000/api/github/callback"
        ).strip(),
        "frontend_url": os.getenv("FRONTEND_URL", "http://localhost:5173").strip(),
    }


def is_oauth_configured() -> bool:
    cfg = get_oauth_config()
    return bool(cfg["client_id"] and cfg["client_secret"])


def create_oauth_authorize_url() -> str:
    cfg = get_oauth_config()
    if not cfg["client_id"] or not cfg["client_secret"]:
        raise GitHubAPIError(
            400,
            "GitHub OAuth is not configured on the server. Set GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET environment variables, or connect using a read-only Personal Access Token.",
        )
    state = secrets.token_urlsafe(24)
    _OAUTH_STATES.add(state)
    params = urllib.parse.urlencode(
        {
            "client_id": cfg["client_id"],
            "redirect_uri": cfg["redirect_uri"],
            "scope": "read:user repo",
            "state": state,
        }
    )
    return f"https://github.com/login/oauth/authorize?{params}"


def verify_oauth_state(state: str) -> bool:
    if state in _OAUTH_STATES:
        _OAUTH_STATES.discard(state)
        return True
    return False


def exchange_code_for_token(code: str) -> str:
    cfg = get_oauth_config()
    body = urllib.parse.urlencode(
        {
            "client_id": cfg["client_id"],
            "client_secret": cfg["client_secret"],
            "code": code,
            "redirect_uri": cfg["redirect_uri"],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://github.com/login/oauth/access_token",
        data=body,
        headers={"Accept": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except Exception as exc:
        raise GitHubAPIError(502, f"Failed to exchange GitHub OAuth code: {exc}") from exc

    token = data.get("access_token")
    if not token:
        raise GitHubAPIError(401, data.get("error_description", "GitHub OAuth token exchange failed."))
    return str(token)


def save_github_token(token: str, username: str, avatar_url: str | None, auth_mode: str) -> None:
    execute_write(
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
    execute_write(
        """
        INSERT INTO github_auth (id, access_token, username, avatar_url, auth_mode, updated_at)
        VALUES (1, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(id) DO UPDATE SET
            access_token = excluded.access_token,
            username = excluded.username,
            avatar_url = excluded.avatar_url,
            auth_mode = excluded.auth_mode,
            updated_at = datetime('now')
        """,
        (token, username or "github-user", avatar_url or "", auth_mode),
    )


def clear_github_token() -> None:
    try:
        execute_write("DELETE FROM github_auth WHERE id = 1")
    except Exception:
        pass


def get_stored_token() -> tuple[str | None, str | None, str | None, str | None]:
    env_token = os.getenv("GITHUB_TOKEN", "").strip()
    try:
        rows = query_all("SELECT access_token, username, avatar_url, auth_mode FROM github_auth WHERE id = 1")
        if rows:
            r = rows[0]
            return r["access_token"], r["username"], r["avatar_url"], r["auth_mode"]
    except Exception:
        pass
    if env_token:
        return env_token, "env-token", None, "env"
    return None, None, None, None


def _sanitize_token(token: str) -> str:
    cleaned = token.strip()
    if not cleaned:
        raise GitHubAPIError(401, "GitHub token cannot be empty.")
    if any(ord(ch) < 32 or ord(ch) > 126 for ch in cleaned):
        raise GitHubAPIError(400, "Invalid GitHub token format: contains non-ASCII or control characters.")
    return cleaned


def _github_get(path: str, token: str) -> Any:
    clean_token = _sanitize_token(token)
    url = path if path.startswith("http") else f"{GITHUB_API_BASE}{path}"
    req = urllib.request.Request(
        url,
        headers={
            "Authorization": f"Bearer {clean_token}",
            "Accept": "application/vnd.github+json",
            "User-Agent": "ReviewPilot-AI",
            "X-GitHub-Api-Version": "2022-11-28",
        },
        method="GET",
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = ""
        try:
            body = json.loads(exc.read().decode("utf-8"))
            detail = str(body.get("message", ""))
        except Exception:
            detail = str(exc.reason)

        if exc.code == 401:
            raise GitHubAPIError(
                401,
                "GitHub authentication failed: invalid or expired Personal Access Token.",
            ) from exc
        if exc.code == 403:
            remaining = exc.headers.get("X-RateLimit-Remaining")
            if remaining == "0" or "rate limit" in detail.lower():
                raise GitHubAPIError(
                    429,
                    "GitHub API rate limit exceeded. Please wait before retrying.",
                ) from exc
            raise GitHubAPIError(
                403,
                "Insufficient GitHub token permissions. Ensure Metadata (Read-only), Contents (Read-only), and Pull requests (Read-only) are enabled.",
            ) from exc
        if exc.code == 404:
            raise GitHubAPIError(
                404,
                "GitHub repository or Pull Request not found, or token lacks access to private repository.",
            ) from exc
        raise GitHubAPIError(exc.code, f"GitHub API error ({exc.code}): {detail}") from exc
    except GitHubAPIError:
        raise
    except Exception as exc:
        raise GitHubAPIError(502, f"Unable to reach GitHub API: {type(exc).__name__}") from exc


def fetch_authenticated_user(token: str) -> dict[str, Any]:
    data = _github_get("/user", token)
    return {
        "username": data.get("login") or "github-user",
        "avatar_url": data.get("avatar_url"),
    }


def list_accessible_repositories(token: str) -> list[dict[str, Any]]:
    data = _github_get("/user/repos?per_page=50&sort=updated&affiliation=owner,collaborator,organization_member", token)
    return [
        {
            "id": str(repo["id"]),
            "full_name": repo["full_name"],
            "url": repo["html_url"],
            "private": bool(repo.get("private", False)),
            "default_branch": repo.get("default_branch", "main"),
            "language": repo.get("language") or "Unknown",
        }
        for repo in data
    ]


def list_repository_pulls(token: str, owner: str, repo: str) -> list[dict[str, Any]]:
    data = _github_get(f"/repos/{owner}/{repo}/pulls?state=open&per_page=30", token)
    return [
        {
            "number": pr["number"],
            "title": pr["title"],
            "author": pr.get("user", {}).get("login", "unknown"),
            "branch_head": pr.get("head", {}).get("ref", ""),
            "branch_base": pr.get("base", {}).get("ref", "main"),
            "head_sha": pr.get("head", {}).get("sha", ""),
            "updated_at": pr.get("updated_at"),
            "html_url": pr.get("html_url"),
        }
        for pr in data
    ]


def fetch_pull_request_python_files(
    token: str, owner: str, repo: str, pr_number: int
) -> dict[str, Any]:
    pr = _github_get(f"/repos/{owner}/{repo}/pulls/{pr_number}", token)
    files_raw = _github_get(f"/repos/{owner}/{repo}/pulls/{pr_number}/files?per_page=50", token)

    head_sha = pr.get("head", {}).get("sha", "")
    py_files: list[dict[str, Any]] = []

    for f in files_raw:
        filename = f.get("filename", "")
        status = f.get("status", "modified")
        if not filename.endswith(".py") or status == "removed":
            continue

        content = ""
        try:
            content_resp = _github_get(
                f"/repos/{owner}/{repo}/contents/{urllib.parse.quote(filename)}?ref={head_sha}",
                token,
            )
            if content_resp.get("encoding") == "base64" and content_resp.get("content"):
                content = base64.b64decode(content_resp["content"]).decode("utf-8", errors="replace")
        except GitHubAPIError:
            content = ""

        py_files.append(
            {
                "filename": filename,
                "status": status,
                "additions": f.get("additions", 0),
                "deletions": f.get("deletions", 0),
                "patch": f.get("patch", ""),
                "content": content,
            }
        )

    return {
        "repo_full_name": f"{owner}/{repo}",
        "pr_number": pr["number"],
        "pr_title": pr["title"],
        "author": pr.get("user", {}).get("login", "unknown"),
        "branch_head": pr.get("head", {}).get("ref", ""),
        "branch_base": pr.get("base", {}).get("ref", "main"),
        "head_sha": head_sha,
        "changed_files": [pf["filename"] for pf in py_files],
        "python_files": py_files,
    }
