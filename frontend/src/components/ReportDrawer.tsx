import React from 'react';
import { X, Download, ShieldCheck, GitPullRequest, Copy, Check } from 'lucide-react';
import { CodeReview, Finding, GeneratedTest } from '../types/reviewpilot';
import { DataSourcePill, SeverityBadge, TriageBadge, ToolBadge } from './ui/Primitives';
import { PipelineStepper } from './PipelineStepper';

export const ReportDrawer: React.FC<{
  review: CodeReview | null;
  findings: Finding[];
  tests: GeneratedTest[];
  onClose: () => void;
}> = ({ review, findings, tests, onClose }) => {
  const [copied, setCopied] = React.useState(false);

  if (!review) return null;

  const reviewFindings = findings.filter((f) => f.review_id === review.id);
  const reviewTests = tests.filter((t) => t.review_id === review.id);

  const handleCopyMarkdown = () => {
    navigator.clipboard?.writeText(review.report_markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadJson = () => {
    const blob = new Blob(
      [JSON.stringify({ review, findings: reviewFindings, tests: reviewTests }, null, 2)],
      { type: 'application/json' }
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${review.id}-report.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div className="relative flex h-full w-full max-w-3xl flex-col border-l border-slate-800 bg-[#070b14] shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 px-6 py-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <GitPullRequest className="h-4 w-4 text-teal-400" />
              <span className="font-mono text-xs text-slate-300">
                {review.repo_full_name} #{review.pr_number}
              </span>
              <DataSourcePill source={review.data_source} />
            </div>
            <h2 className="text-lg font-semibold text-slate-50">{review.pr_title}</h2>
            <p className="text-xs text-slate-400">
              Branch <code className="text-cyan-300">{review.branch_head}</code> →{' '}
              <code className="text-slate-300">{review.branch_base}</code> · Commit{' '}
              <code className="text-slate-300">{review.commit_sha}</code>
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-slate-800 bg-slate-900/80 p-2 text-slate-400 hover:text-slate-100 transition"
            aria-label="Close report"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Guardrail notice */}
          <div className="flex items-center gap-3 rounded-xl border border-teal-500/25 bg-teal-500/5 px-4 py-3 text-xs text-teal-200">
            <ShieldCheck className="h-4 w-4 text-teal-400 shrink-0" />
            <span>
              <strong>Human-in-the-Loop Enforced:</strong> Autonomous merging and automatic code
              modification are disabled. All findings are evidence-backed for reviewer sign-off.
            </span>
          </div>

          {/* Pipeline */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Workflow Execution
            </h3>
            <PipelineStepper stages={review.pipeline_stages} compact />
          </div>

          {/* Findings */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Evidence-Backed Findings ({reviewFindings.length})
            </h3>
            {reviewFindings.length === 0 ? (
              <div className="rounded-xl border border-slate-800 bg-slate-900/40 p-4 text-sm text-slate-400">
                No static analysis findings triggered for this submission.
              </div>
            ) : (
              <div className="space-y-3">
                {reviewFindings.map((f) => (
                  <div
                    key={f.id}
                    className="rounded-xl border border-slate-800/90 bg-[#0b1120] p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <SeverityBadge severity={f.severity} />
                        <TriageBadge tier={f.triage_tier} />
                        <ToolBadge tool={`${f.tool}:${f.rule_id}`} />
                      </div>
                      <span className="font-mono text-[11px] text-slate-400">
                        {f.file_path}:{f.line_start}
                      </span>
                    </div>
                    <div className="text-sm font-medium text-slate-100">{f.title}</div>
                    <p className="text-xs text-slate-400">{f.description}</p>
                    <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#050811] p-3 font-mono text-xs text-slate-300">
                      {f.code_snippet}
                    </pre>
                    <div className="text-xs text-slate-300 bg-slate-900/70 rounded-lg p-2.5 border border-slate-800/70">
                      <span className="text-teal-300 font-medium">SLM Triage:</span>{' '}
                      {f.slm_assessment}
                      {f.llm_deep_analysis && (
                        <div className="mt-1.5 pt-1.5 border-t border-slate-800 text-cyan-200">
                          <span className="font-medium">LLM Escalation:</span> {f.llm_deep_analysis}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Generated Tests */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">
              Generated Pytest Cases ({reviewTests.length})
            </h3>
            <div className="space-y-3">
              {reviewTests.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-slate-800 bg-[#0b1120] p-4 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-cyan-300">{t.test_name}</span>
                    <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[11px] text-teal-300 uppercase">
                      {t.sandbox_status}
                    </span>
                  </div>
                  <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#050811] p-3 font-mono text-xs text-slate-300">
                    {t.test_code}
                  </pre>
                  <div className="font-mono text-[11px] text-slate-400">{t.stdout}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-800/80 px-6 py-3.5 bg-[#060913]">
          <span className="text-xs text-slate-400">
            Duration: {(review.total_duration_ms / 1000).toFixed(2)}s · Est. Cost: $
            {review.estimated_cost_usd.toFixed(4)}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyMarkdown}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 transition"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-teal-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied MD' : 'Copy Markdown'}
            </button>
            <button
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:opacity-95 transition"
            >
              <Download className="h-3.5 w-3.5" />
              Export JSON
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
