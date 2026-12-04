from modules.ast_parser import parse_python_ast
from services.hybrid_engine import execute_review_pipeline
from models.schemas import NewReviewRequest, SettingsConfig, DataSource, TriageTier


def test_ast_detects_mutable_default_and_bare_except():
    code = '''
def bad_func(items=[]):
    try:
        return eval("1 + 1")
    except:
        return None
'''
    funcs, findings = parse_python_ast(code, "sample.py")
    assert "bad_func" in funcs
    rule_ids = {f["rule_id"] for f in findings}
    assert "AST102" in rule_ids
    assert "AST105" in rule_ids
    assert "AST301" in rule_ids


def test_pipeline_tags_live_data_source_and_blocks_automerge():
    req = NewReviewRequest(
        repo_full_name="acme/python-service",
        pr_number=77,
        pr_title="Add helper",
        file_path="app/helper.py",
        python_code="def greet(name: str, cache={}):\n    return f'hi {name}'\n",
    )
    review, findings, tests = execute_review_pipeline(req, SettingsConfig())
    assert review.data_source == DataSource.LIVE
    assert review.autonomous_merge_blocked is True
    assert len(findings) >= 1
    assert any(f.triage_tier == TriageTier.LLM_ESCALATED for f in findings)
    assert len(tests) >= 1
