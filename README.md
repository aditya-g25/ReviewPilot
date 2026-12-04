# ReviewPilot AI

**Hybrid SLM–LLM Automated Code Review & Test Generation Platform**  
*Evidence-backed code review. Selective reasoning. Executable tests.*

## Architecture

ReviewPilot AI implements a Python-first, 7-stage Pull Request analysis workflow:

1. **GitHub PR & Code Ingestion** — Collects PR metadata, changed Python files, and target functions.
2. **Static Analysis** — Runs Python AST inspection and optional CLI analyzers (`ruff`, `bandit`, `radon`).
3. **SLM Triage** — Resolves deterministic lint, style, and complexity findings locally.
4. **Selective LLM Escalation** — Escalates only low-confidence or high/critical-risk findings for contextual reasoning.
5. **Pytest Generation** — Synthesizes targeted unit/regression test cases.
6. **Sandbox Validation** — Executes or validates generated tests in an isolated Docker sandbox (`network=none`).
7. **Final Review Report** — Produces an exportable Markdown/JSON report for human sign-off. Autonomous merging and automatic code modification are disabled by policy.

## Running Locally

### 1. Backend (FastAPI)
```bash
cd backend
pip install -r requirements.txt
# Optional: GitHub OAuth credentials for live PR & private repo access
# set GITHUB_CLIENT_ID=your_client_id
# set GITHUB_CLIENT_SECRET=your_client_secret
uvicorn main:app --reload --port 8000
```

### 2. Frontend (React + Vite + Tailwind)
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:5173`. Demo records are clearly badged `SAMPLE DEMO`, while submissions executed via FastAPI are badged `LIVE ANALYSIS`.
