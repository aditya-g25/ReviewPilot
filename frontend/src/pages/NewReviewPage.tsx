import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Code2,
  FileCode2,
  GitBranch,
  GitPullRequest,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Upload,
  User,
} from 'lucide-react';
import {
  GitHubPullDetail,
  GitHubPullItem,
  GitHubRepoItem,
  GitHubStatus,
  NewReviewRequest,
  PipelineStage,
  ReviewDetailResponse,
} from '../types/reviewpilot';
import {
  connectGitHubToken,
  disconnectGitHub,
  fetchGitHubPullDetail,
  fetchGitHubPulls,
  fetchGitHubRepositories,
  fetchGitHubStatus,
} from '../services/api';
import {
  Card,
  DataSourcePill,
  SectionHeader,
  SeverityBadge,
  TriageBadge,
} from '../components/ui/Primitives';
import { PythonCodeBlock } from '../components/ui/PythonCodeBlock';
import { PipelineStepper } from '../components/PipelineStepper';

type InputMode = 'github' | 'upload';

const PREDEFINED_EXAMPLES = [
  {
    id: 'webhook',
    label: 'Webhook Deduplicator',
    badge: 'AST102 + AST301',
    filePath: 'src/webhooks/normalizer.py',
    code: `from typing import Any

def normalize_webhook_events(events: list[dict[str, Any]], seen: set[str] = set()) -> list[dict[str, Any]]:
    """Normalize incoming webhook payloads and deduplicate by event_id."""
    cleaned = []
    for item in events:
        try:
            event_id = item["id"]
            if event_id in seen:
                continue
            seen.add(event_id)
            if item.get("expr"):
                item["computed"] = eval(item["expr"])
            cleaned.append(item)
        except:
            continue
    return cleaned
`,
  },
  {
    id: 'branching',
    label: 'Complex Pricing Rules',
    badge: 'AST204 Branching',
    filePath: 'src/billing/pricing.py',
    code: `def calculate_tier_discount(plan: str, seats: int, annual: bool, coupon: str | None) -> float:
    discount = 0.0
    if plan == "enterprise":
        discount += 0.15
    if seats > 50:
        discount += 0.10
    if annual:
        discount += 0.08
    if coupon == "LAUNCH25":
        discount += 0.05
    if seats > 200:
        discount += 0.05
    if plan == "startup" and annual:
        discount += 0.03
    return min(discount, 0.40)
`,
  },
  {
    id: 'clean',
    label: 'Clean Helper Function',
    badge: '0 Issues',
    filePath: 'src/utils/formatting.py',
    code: `def format_currency(amount_cents: int, currency: str = "USD") -> str:
    """Format integer cents into a human-readable currency string."""
    if amount_cents < 0:
        raise ValueError("amount_cents must be non-negative")
    dollars = amount_cents / 100
    return f"{currency} {dollars:,.2f}"
`,
  },
];

const INITIAL_STAGES: PipelineStage[] = [
  { id: 'repo_ingestion', name: 'Repository Ingestion', description: 'Ingest PR diff or Python file', status: 'pending' },
  { id: 'ast_extraction', name: 'AST Extraction', description: 'Extract Python functions & AST nodes', status: 'pending' },
  { id: 'static_analysis', name: 'Static Analysis', description: 'Ruff, Bandit, Radon & Python AST', status: 'pending' },
  { id: 'slm_triage', name: 'SLM Triage', description: 'Fast local classification & priority', status: 'pending' },
  { id: 'llm_escalation', name: 'LLM Escalation', description: 'Selective deep reasoning', status: 'pending' },
  { id: 'test_generation', name: 'Test Generation', description: 'Synthesize targeted pytest cases', status: 'pending' },
  { id: 'sandbox_validation', name: 'Sandbox Validation', description: 'Isolated container execution', status: 'pending' },
  { id: 'report_generation', name: 'Report Generation', description: 'Evidence-backed review report', status: 'pending' },
];

export const NewReviewPage: React.FC<{
  backendConnected: boolean;
  onRunReview: (payload: NewReviewRequest) => Promise<ReviewDetailResponse>;
}> = ({ backendConnected, onRunReview }) => {
  const [mode, setMode] = useState<InputMode>('github');

  // GitHub OAuth & Repo/PR state
  const [ghStatus, setGhStatus] = useState<GitHubStatus>({
    connected: false,
    oauth_configured: false,
  });
  const [showTokenInput, setShowTokenInput] = useState(false);
  const [patInput, setPatInput] = useState('');
  const [ghLoading, setGhLoading] = useState(false);

  const [ghRepos, setGhRepos] = useState<GitHubRepoItem[]>([]);
  const [selectedRepo, setSelectedRepo] = useState<string>('');
  const [ghPulls, setGhPulls] = useState<GitHubPullItem[]>([]);
  const [selectedPrNumber, setSelectedPrNumber] = useState<number | ''>('');
  const [prDetail, setPrDetail] = useState<GitHubPullDetail | null>(null);
  const [selectedPyIdx, setSelectedPyIdx] = useState(0);
  const [language, setLanguage] = useState('python');

  // Upload / Standalone Python fields
  const [filePath, setFilePath] = useState(PREDEFINED_EXAMPLES[0].filePath);
  const [pythonCode, setPythonCode] = useState(PREDEFINED_EXAMPLES[0].code);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [isRunning, setIsRunning] = useState(false);
  const [liveStages, setLiveStages] = useState<PipelineStage[]>(INITIAL_STAGES);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<ReviewDetailResponse | null>(null);

  useEffect(() => {
    if (!backendConnected) return;
    fetchGitHubStatus()
      .then((status) => {
        setGhStatus(status);
        if (status.connected) {
          loadRepositories();
        }
      })
      .catch(() => {});
  }, [backendConnected]);

  const loadRepositories = async () => {
    setGhLoading(true);
    setErrorMsg(null);
    try {
      const repos = await fetchGitHubRepositories();
      setGhRepos(repos);
      if (repos.length > 0) {
        setSelectedRepo(repos[0].full_name);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load GitHub repositories.');
    } finally {
      setGhLoading(false);
    }
  };

  useEffect(() => {
    if (!ghStatus.connected || !selectedRepo || !selectedRepo.includes('/')) {
      setGhPulls([]);
      setSelectedPrNumber('');
      setPrDetail(null);
      return;
    }
    const [owner, repo] = selectedRepo.split('/', 2);
    setGhLoading(true);
    setErrorMsg(null);
    fetchGitHubPulls(owner, repo)
      .then((pulls) => {
        setGhPulls(pulls);
        if (pulls.length > 0) {
          setSelectedPrNumber(pulls[0].number);
        } else {
          setSelectedPrNumber('');
          setPrDetail(null);
        }
      })
      .catch((err) => {
        setGhPulls([]);
        setSelectedPrNumber('');
        setPrDetail(null);
        setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch pull requests.');
      })
      .finally(() => setGhLoading(false));
  }, [ghStatus.connected, selectedRepo]);

  useEffect(() => {
    if (!ghStatus.connected || !selectedRepo || !selectedPrNumber) {
      setPrDetail(null);
      return;
    }
    const [owner, repo] = selectedRepo.split('/', 2);
    setGhLoading(true);
    setErrorMsg(null);
    fetchGitHubPullDetail(owner, repo, Number(selectedPrNumber))
      .then((detail) => {
        setPrDetail(detail);
        setSelectedPyIdx(0);
      })
      .catch((err) => {
        setPrDetail(null);
        setErrorMsg(err instanceof Error ? err.message : 'Failed to fetch PR files and diffs.');
      })
      .finally(() => setGhLoading(false));
  }, [ghStatus.connected, selectedRepo, selectedPrNumber]);

  const handleConnectToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!patInput.trim()) return;
    setGhLoading(true);
    setErrorMsg(null);
    try {
      const status = await connectGitHubToken(patInput.trim());
      setGhStatus(status);
      setPatInput('');
      setShowTokenInput(false);
      await loadRepositories();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Invalid GitHub token.');
    } finally {
      setGhLoading(false);
    }
  };

  const handleDisconnect = async () => {
    const status = await disconnectGitHub();
    setGhStatus(status);
    setGhRepos([]);
    setSelectedRepo('');
    setGhPulls([]);
    setSelectedPrNumber('');
    setPrDetail(null);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.name.endsWith('.py')) {
      setErrorMsg('Only Python (.py) files are supported in the initial release.');
      return;
    }
    setErrorMsg(null);
    setUploadedFileName(file.name);
    setFilePath(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPythonCode(reader.result);
      }
    };
    reader.readAsText(file);
  };

  const handleSelectExample = (ex: (typeof PREDEFINED_EXAMPLES)[number]) => {
    setMode('upload');
    setUploadedFileName(null);
    setFilePath(ex.filePath);
    setPythonCode(ex.code);
    setErrorMsg(null);
  };

  const animateProgress = async () => {
    for (let i = 0; i < INITIAL_STAGES.length; i++) {
      setLiveStages(
        INITIAL_STAGES.map((s, idx) => ({
          ...s,
          status: idx < i ? 'completed' : idx === i ? 'running' : 'pending',
        }))
      );
      await new Promise((r) => setTimeout(r, 120));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setResult(null);

    if (language !== 'python') {
      setErrorMsg('Only Python is supported in the initial release.');
      return;
    }

    if (!backendConnected) {
      setErrorMsg(
        'Backend connectivity unavailable: Start the FastAPI server (`uvicorn main:app --reload --port 8000` inside `backend/`) to execute live reviews.'
      );
      return;
    }

    if (mode === 'github') {
      if (!ghStatus.connected) {
        setErrorMsg('Please connect your GitHub account first using OAuth or a read-only Personal Access Token.');
        return;
      }
      if (!prDetail || prDetail.python_files.length === 0) {
        setErrorMsg('Select a Pull Request containing at least one modified Python (.py) file.');
        return;
      }
    } else if (!pythonCode.trim()) {
      setErrorMsg('Please upload a .py file or paste Python code before starting the review.');
      return;
    }

    const activePyFile = prDetail?.python_files[selectedPyIdx];
    const reqPayload: NewReviewRequest =
      mode === 'github' && prDetail && activePyFile
        ? {
            repo_full_name: prDetail.repo_full_name,
            pr_number: prDetail.pr_number,
            pr_title: prDetail.pr_title,
            author: prDetail.author,
            branch_head: prDetail.branch_head,
            branch_base: prDetail.branch_base,
            file_path: activePyFile.filename,
            python_code: activePyFile.content || activePyFile.patch || '',
            run_sandbox_tests: true,
            use_github_pr: true,
          }
        : {
            repo_full_name: selectedRepo || 'standalone/python-file',
            pr_number: 1,
            pr_title: `Standalone Python Review: ${filePath}`,
            branch_head: 'local',
            branch_base: 'main',
            file_path: filePath,
            python_code: pythonCode,
            run_sandbox_tests: true,
            use_github_pr: false,
          };

    setIsRunning(true);
    try {
      const animPromise = animateProgress();
      const apiPromise = onRunReview(reqPayload);
      const [, res] = await Promise.all([animPromise, apiPromise]);
      setLiveStages(res.review.pipeline_stages);
      setResult(res);
    } catch (err) {
      setLiveStages(INITIAL_STAGES);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Failed to communicate with the FastAPI analysis backend.'
      );
    } finally {
      setIsRunning(false);
    }
  };

  const activePrFile = prDetail?.python_files[selectedPyIdx] ?? null;

  return (
    <div className="space-y-6">
      <SectionHeader
        title="New Code Review"
        subtitle="Connect GitHub to review Pull Requests or upload a Python (.py) file for standalone analysis."
      />

      {/* Mode Switcher & Sample Examples */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl border border-slate-800 bg-[#0b1120] p-1">
          <button
            type="button"
            onClick={() => {
              setMode('github');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition ${
              mode === 'github'
                ? 'bg-gradient-to-r from-teal-500/20 to-cyan-500/15 text-teal-300 border border-teal-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <GitPullRequest className="h-3.5 w-3.5" />
            GitHub Pull Request
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('upload');
              setErrorMsg(null);
            }}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-medium transition ${
              mode === 'upload'
                ? 'bg-gradient-to-r from-teal-500/20 to-cyan-500/15 text-teal-300 border border-teal-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="h-3.5 w-3.5" />
            Upload Python File
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] text-slate-400">Sample Python Examples:</span>
          {PREDEFINED_EXAMPLES.map((ex) => (
            <button
              key={ex.id}
              type="button"
              onClick={() => handleSelectExample(ex)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-2.5 py-1.5 text-[11px] text-slate-300 hover:border-teal-500/40 hover:text-teal-300 transition"
            >
              <Code2 className="h-3 w-3 text-teal-400" />
              {ex.label}
              <span className="font-mono text-[10px] text-slate-500">({ex.badge})</span>
            </button>
          ))}
        </div>
      </div>

      {/* Main Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Submission Form */}
        <Card className="p-5 xl:col-span-5 space-y-4">
          {mode === 'github' && (
            <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                  <Lock className="h-3.5 w-3.5 text-teal-400" />
                  GitHub Account
                </div>
                {ghStatus.connected ? (
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/40 bg-teal-500/10 px-2.5 py-0.5 text-[11px] text-teal-300 font-mono">
                      @{ghStatus.username}
                    </span>
                    <button
                      type="button"
                      onClick={handleDisconnect}
                      className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-rose-300 transition"
                    >
                      <LogOut className="h-3 w-3" /> Disconnect
                    </button>
                  </div>
                ) : (
                  <span className="text-[11px] text-slate-500">Not connected</span>
                )}
              </div>

              {!ghStatus.connected && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={ghStatus.oauth_configured ? '/api/github/login' : undefined}
                      onClick={(e) => {
                        if (!ghStatus.oauth_configured) {
                          e.preventDefault();
                          setErrorMsg(
                            'GitHub OAuth requires GITHUB_CLIENT_ID & GITHUB_CLIENT_SECRET on the FastAPI server. You can connect immediately using a read-only Personal Access Token below.'
                          );
                          setShowTokenInput(true);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-white transition cursor-pointer"
                    >
                      Connect GitHub (OAuth)
                    </a>
                    <button
                      type="button"
                      onClick={() => setShowTokenInput((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-200 hover:border-teal-500/40 transition"
                    >
                      <KeyRound className="h-3.5 w-3.5 text-teal-400" />
                      Use Read-Only Token
                    </button>
                  </div>

                  {showTokenInput && (
                    <form onSubmit={handleConnectToken} className="flex gap-2">
                      <input
                        type="password"
                        value={patInput}
                        onChange={(e) => setPatInput(e.target.value)}
                        placeholder="ghp_... (stored server-side only)"
                        className="flex-1 rounded-lg border border-slate-800 bg-[#060913] px-3 py-1.5 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={ghLoading}
                        className="rounded-lg bg-teal-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:opacity-95"
                      >
                        Connect
                      </button>
                    </form>
                  )}
                </div>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'github' ? (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Select Repository ({ghRepos.length} accessible)
                  </label>
                  <select
                    value={selectedRepo}
                    onChange={(e) => setSelectedRepo(e.target.value)}
                    disabled={!ghStatus.connected || ghLoading}
                    className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-100 focus:border-teal-500 focus:outline-none disabled:opacity-50"
                  >
                    {ghRepos.length === 0 ? (
                      <option value="">
                        {ghStatus.connected ? 'No repositories found' : 'Connect GitHub to load repositories'}
                      </option>
                    ) : (
                      ghRepos.map((repo) => (
                        <option key={repo.id} value={repo.full_name}>
                          {repo.full_name} {repo.private ? '(Private)' : '(Public)'}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Select Open Pull Request ({ghPulls.length})
                  </label>
                  <select
                    value={selectedPrNumber}
                    onChange={(e) =>
                      setSelectedPrNumber(e.target.value ? Number(e.target.value) : '')
                    }
                    disabled={!ghStatus.connected || ghPulls.length === 0 || ghLoading}
                    className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none disabled:opacity-50"
                  >
                    {ghPulls.length === 0 ? (
                      <option value="">
                        {selectedRepo ? 'No open Pull Requests in this repository' : 'Select a repository first'}
                      </option>
                    ) : (
                      ghPulls.map((pr) => (
                        <option key={pr.number} value={pr.number}>
                          #{pr.number} — {pr.title} (@{pr.author})
                        </option>
                      ))
                    )}
                  </select>
                </div>

                {prDetail && (
                  <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-2.5 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-cyan-300">
                        {prDetail.repo_full_name} #{prDetail.pr_number}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-400 font-mono">
                        <User className="h-3 w-3" />@{prDetail.author}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
                      <GitBranch className="h-3.5 w-3.5 text-teal-400" />
                      {prDetail.branch_head} → {prDetail.branch_base}
                    </div>
                    <div>
                      <div className="text-[11px] text-slate-400 mb-1">
                        Modified Python Files ({prDetail.python_files.length}):
                      </div>
                      {prDetail.python_files.length === 0 ? (
                        <div className="text-amber-300 text-[11px]">
                          No modified .py files in this PR.
                        </div>
                      ) : (
                        <div className="space-y-1">
                          {prDetail.python_files.map((pf, idx) => (
                            <button
                              key={pf.filename}
                              type="button"
                              onClick={() => setSelectedPyIdx(idx)}
                              className={`w-full text-left flex items-center justify-between rounded-lg border px-2.5 py-1.5 font-mono text-[11px] transition ${
                                selectedPyIdx === idx
                                  ? 'border-teal-500/40 bg-teal-500/10 text-teal-200'
                                  : 'border-slate-800 bg-[#060913] text-slate-300 hover:border-slate-700'
                              }`}
                            >
                              <span className="truncate">{pf.filename}</span>
                              <span className="text-[10px] text-slate-400 shrink-0 ml-2">
                                +{pf.additions} / -{pf.deletions}
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Programming Language
                  </label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 text-xs text-slate-100 focus:border-teal-500 focus:outline-none"
                  >
                    <option value="python">Python (AST, Ruff, Bandit, Radon, Pytest)</option>
                  </select>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Upload Python File (.py)
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".py"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-slate-700 bg-[#060913] p-5 text-center hover:border-teal-500/50 transition"
                  >
                    <Upload className="h-5 w-5 text-teal-400" />
                    <div className="text-xs font-medium text-slate-200">
                      {uploadedFileName
                        ? `Loaded: ${uploadedFileName}`
                        : 'Click to select a .py file for standalone analysis'}
                    </div>
                  </button>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">File Path</label>
                  <input
                    type="text"
                    value={filePath}
                    onChange={(e) => setFilePath(e.target.value)}
                    className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-cyan-300 focus:border-teal-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">
                    Python Source Code
                  </label>
                  <textarea
                    rows={10}
                    value={pythonCode}
                    onChange={(e) => setPythonCode(e.target.value)}
                    spellCheck={false}
                    className="w-full rounded-lg border border-slate-800 bg-[#050811] p-3 font-mono text-xs leading-relaxed text-slate-200 focus:border-teal-500 focus:outline-none"
                  />
                </div>
              </>
            )}

            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900/50 px-3 py-2 text-[11px] text-slate-400">
              <ShieldCheck className="h-4 w-4 text-teal-400 shrink-0" />
              Read-only integration: never modifies, pushes, or merges code.
            </div>

            {errorMsg && (
              <div className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3.5 text-xs text-rose-200 leading-relaxed">
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isRunning || ghLoading}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:opacity-95 disabled:opacity-60 transition"
            >
              {isRunning ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Executing 8-Stage Pipeline...
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  Start Code Review
                </>
              )}
            </button>
          </form>
        </Card>

        {/* Right Side: 8-Stage Pipeline, Diff Preview & Live Results */}
        <div className="xl:col-span-7 space-y-6">
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">8-Stage Review Pipeline</h2>
                <p className="text-xs text-slate-400">
                  Real-time progress from Repository Ingestion through Report Generation.
                </p>
              </div>
              {result ? (
                <DataSourcePill source={result.review.data_source} />
              ) : (
                <span className="rounded-full border border-slate-800 bg-slate-900 px-2.5 py-0.5 font-mono text-[10px] text-slate-400">
                  {isRunning ? 'RUNNING' : 'IDLE'}
                </span>
              )}
            </div>
            <PipelineStepper stages={liveStages} compact />
          </Card>

          {mode === 'github' && activePrFile && !result && (
            <Card className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-100 font-mono">
                  {activePrFile.filename}
                </h3>
                <span className="text-[11px] font-mono text-teal-300">
                  +{activePrFile.additions} / -{activePrFile.deletions}
                </span>
              </div>
              <PythonCodeBlock
                code={activePrFile.patch || activePrFile.content.slice(0, 1500)}
                showLineNumbers={false}
              />
            </Card>
          )}

          {!result ? (
            !activePrFile && (
              <Card className="p-8 flex flex-col items-center justify-center text-center min-h-[240px] border-dashed">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-teal-500/30 bg-teal-500/10 text-teal-300 mb-3">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Awaiting Code Review Submission
                </h3>
                <p className="text-xs text-slate-400 max-w-md mt-1.5 leading-relaxed">
                  Connect your GitHub account to select a repository and Pull Request, or upload a{' '}
                  <code className="text-cyan-300">.py</code> file to run live AST &amp; static analysis.
                </p>
              </Card>
            )
          ) : (
            <>
              <Card className="p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                    <FileCode2 className="h-4 w-4 text-teal-400" />
                    Findings ({result.findings.length})
                  </h3>
                  <span className="font-mono text-xs text-slate-400">
                    {(result.review.total_duration_ms / 1000).toFixed(2)}s · $
                    {result.review.estimated_cost_usd.toFixed(4)}
                  </span>
                </div>

                {result.findings.length === 0 ? (
                  <p className="text-xs text-teal-300">
                    No AST or static analysis defects detected in this Python file.
                  </p>
                ) : (
                  result.findings.map((f) => (
                    <div
                      key={f.id}
                      className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <SeverityBadge severity={f.severity} />
                          <TriageBadge tier={f.triage_tier} />
                          <span className="font-mono text-[11px] text-slate-400">
                            {f.tool}:{f.rule_id}
                          </span>
                        </div>
                        <span className="font-mono text-[11px] text-slate-400">
                          line {f.line_start} · {f.function_name}()
                        </span>
                      </div>
                      <div className="text-sm font-medium text-slate-100">{f.title}</div>
                      <p className="text-xs text-slate-400">{f.description}</p>
                      <PythonCodeBlock code={f.code_snippet} showLineNumbers={false} />
                    </div>
                  ))
                )}
              </Card>

              <Card className="p-5 space-y-3">
                <h3 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <Terminal className="h-4 w-4 text-cyan-400" />
                  Generated Pytest Cases ({result.tests.length})
                </h3>
                {result.tests.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-cyan-300">{t.test_name}</span>
                      <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] uppercase text-teal-300">
                        {t.sandbox_status}
                      </span>
                    </div>
                    <PythonCodeBlock code={t.test_code} showLineNumbers={false} />
                    <div className="text-[11px] font-mono text-slate-400">{t.stdout}</div>
                  </div>
                ))}
              </Card>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
