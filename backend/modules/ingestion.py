from __future__ import annotations

from dataclasses import dataclass
from models.schemas import NewReviewRequest


@dataclass(frozen=True)
class IngestedPayload:
    repo_full_name: str
    pr_number: int
    pr_title: str
    branch_head: str
    branch_base: str
    files: dict[str, str]
    read_only_enforced: bool = True


def ingest_review_request(req: NewReviewRequest) -> IngestedPayload:
    """
    Module 1: Repository ingestion (read-only).
    Validates PR metadata and normalizes submitted source files without
    modifying, committing, or pushing to any repository.
    """
    return IngestedPayload(
        repo_full_name=req.repo_full_name.strip(),
        pr_number=req.pr_number,
        pr_title=req.pr_title.strip(),
        branch_head=req.branch_head.strip() or "main",
        branch_base=req.branch_base.strip() or "main",
        files={req.file_path.strip(): req.python_code},
        read_only_enforced=True,
    )
