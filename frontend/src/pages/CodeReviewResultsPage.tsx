import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  FlaskConical,
  GitBranch,
  GitPullRequest,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import {
  CodeReview,
  DetectionOrigin,
  Finding,
  FindingCategory,
  GeneratedTest,
  ValidationStatus,
} from '../types/reviewpilot';
import {
  Card,
  DataSourcePill,
  SeverityBadge,
} from '../components/ui/Primitives';
import { PythonCodeBlock } from '../components/ui/PythonCodeBlock';

const VALIDATION_BADGE_STYLE: Record<ValidationStatus, string> = {
  CONFIRMED: 'border-teal-500/45 bg-teal-500/15 text-teal-300',
  SUPPORTED: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  UNVERIFIED: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  REJECTED: 'border-slate-600/60 bg-slate-800/70 text-slate-400',
  'TEST FAILED': 'border-rose-500/45 bg-rose-500/15 text-rose-300',
};

const ORIGIN_BADGE_STYLE: Record<DetectionOrigin, string> = {
  'Static Analysis': 'border-slate-700 bg-slate-900 text-slate-300',
  'SLM-Supported': 'border-teal-500/35 bg-teal-500/10 text-teal-300',
  'LLM-Generated': 'border-amber-500/35 bg-amber-500/10 text-amber-300',
  'Independently Validated': 'border-cyan-500/40 bg-cyan-500/15 text-cyan-200',
};

function inferCategory(f: Finding): FindingCategory {
  if (f.category) return f.category;
  if (f.tool === 'bandit' || f.rule_id === 'AST301') return 'Security';
  if (f.tool === 'radon' || f.rule_id === 'AST204') return 'Complexity';
  if (f.rule_id === 'AST102' || f.rule_id === 'AST001') return 'Correctness';
  return 'Code Quality';
}

function inferDetectionOrigin(f: Finding, linkedTest?: GeneratedTest): DetectionOrigin {
  if (f.detection_origin) return f.detection_origin;
  if (linkedTest && linkedTest.sandbox_status === 'passed') return 'Independently Validated';
  if (f.triage_tier === 'llm_escalated') return 'LLM-Generated';
  if (f.triage_tier === 'slm_resolved') return 'SLM-Supported';
  return 'Static Analysis';
}

function inferValidationStatus(
  f: Finding,
  origin: DetectionOrigin,
  linkedTest?: GeneratedTest
): ValidationStatus {
  if (f.validation_status) return f.validation_status;
  if (linkedTest?.sandbox_status === 'failed' || linkedTest?.sandbox_status === 'error') {
    return 'TEST FAILED';
  }
  if (origin === 'Independently Validated' && linkedTest?.sandbox_status === 'passed') {
    return 'CONFIRMED';
  }
  if (origin === 'LLM-Generated') {
    // Never present an unverified AI-generated finding as a confirmed defect
    return 'UNVERIFIED';
  }
  return 'SUPPORTED';
}

export const CodeReviewResultsPage: React.FC<{
  review: CodeReview;
  findings: Finding[];
  tests: GeneratedTest[];
  onBack: () => void;
}> = ({ review, findings, tests, onBack }) => {
  const reviewFindings = useMemo(
    () => findings.filter((f) => f.review_id === review.id),
    [findings, review.id]
  );
  const reviewTests = useMemo(
    () => tests.filter((t) => t.review_id === review.id),
    [tests, review.id]
  );

  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(
    reviewFindings[0]?.id ?? null
  );
  const [categoryFilter, setCategoryFilter] = useState<'all' | FindingCategory>('all');

  const enrichedFindings = useMemo(() => {
    return reviewFindings.map((f) => {
      const linkedTest =
        reviewTests.find((t) => t.finding_id === f.id) ??
        reviewTests.find((t) => t.target_function === f.function_name);
      const category = inferCategory(f);
      const origin = inferDetectionOrigin(f, linkedTest);
      const validation = inferValidationStatus(f, origin, linkedTest);
      return { finding: f, linkedTest, category, origin, validation };
    });
  }, [reviewFindings, reviewTests]);

  const filtered = enrichedFindings.filter(
    (item) => categoryFilter === 'all' || item.category === categoryFilter
  );

  const selectedItem =
    enrichedFindings.find((item) => item.finding.id === selectedFindingId) ?? filtered[0] ?? null;

  const counts = {
    total: reviewFindings.length,
    critical: reviewFindings.filter((f) => f.severity === 'critical').length,
    high: reviewFindings.filter((f) => f.severity === 'high').length,
    medium: reviewFindings.filter((f) => f.severity === 'medium').length,
    low: reviewFindings.filter((f) => f.severity === 'low').length,
  };

  return (
    <div className="space-y-6">
      {/* TOP SECTION */}
      <div className="flex flex-col gap-4 border-b border-slate-800/80 pb-5">
        <div className="flex items-center justify-between gap-3">
          <button
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0b1120] px-3 py-1.5 text-xs font-medium text-slate-300 hover:border-teal-500/40 hover:text-slate-100 transition"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back
          </button>
          <DataSourcePill source={review.data_source} />
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="inline-flex items-center gap-1.5 font-mono text-cyan-300">
                <GitPullRequest className="h-3.5 w-3.5 text-teal-400" />
                {review.repo_full_name} #{review.pr_number}
              </span>
              <span className="text-slate-700">·</span>
              <span className="inline-flex items-center gap-1 font-mono text-slate-300">
                <GitBranch className="h-3.5 w-3.5 text-teal-400" />
                {review.branch_head} → {review.branch_base}
              </span>
              <span className="text-slate-700">·</span>
              <span className="inline-flex items-center gap-1 font-mono text-slate-400">
                <Clock className="h-3.5 w-3.5" />
                {new Date(review.created_at).toLocaleString()}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-semibold text-slate-50">{review.pr_title}</h1>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/40 bg-teal-500/10 px-3 py-1 text-xs font-semibold text-teal-300 uppercase">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Status: {review.status}
            </span>
          </div>
        </div>
      </div>

      {/* SUMMARY CARDS */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Total Findings', value: counts.total, accent: 'text-slate-50' },
          { label: 'Critical Issues', value: counts.critical, accent: 'text-rose-400' },
          { label: 'High Severity Issues', value: counts.high, accent: 'text-orange-400' },
          { label: 'Medium Severity Issues', value: counts.medium, accent: 'text-amber-300' },
          { label: 'Low Severity Issues', value: counts.low, accent: 'text-cyan-300' },
        ].map((c) => (
          <Card key={c.label} className="p-4">
            <div className="text-[11px] font-medium text-slate-400">{c.label}</div>
            <div className={`mt-2 text-2xl font-bold tracking-tight ${c.accent}`}>{c.value}</div>
          </Card>
        ))}
      </div>

      {/* HONESTY & VALIDATION LEGEND */}
      <Card className="p-3.5 border-teal-500/20 bg-teal-500/5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-300">
          <ShieldCheck className="h-4 w-4 text-teal-400 shrink-0" />
          <span>
            Unverified AI-generated suggestions are labeled <strong>UNVERIFIED</strong> and are
            never presented as confirmed defects.
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          {(['CONFIRMED', 'SUPPORTED', 'UNVERIFIED', 'REJECTED', 'TEST FAILED'] as const).map(
            (st) => (
              <span
                key={st}
                className={`rounded border px-2 py-0.5 font-semibold ${VALIDATION_BADGE_STYLE[st]}`}
              >
                {st}
              </span>
            )
          )}
        </div>
      </Card>

      {/* FINDINGS TABLE + DETAIL PANEL */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Findings Table */}
        <Card className="xl:col-span-7 overflow-hidden flex flex-col">
          <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3.5 border-b border-slate-800/80">
            <h2 className="text-sm font-semibold text-slate-100">
              Findings ({filtered.length})
            </h2>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | FindingCategory)}
              className="rounded-lg border border-slate-800 bg-[#060913] px-2.5 py-1 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
            >
              <option value="all">All Categories</option>
              <option value="Correctness">Correctness</option>
              <option value="Security">Security</option>
              <option value="Code Quality">Code Quality</option>
              <option value="Complexity">Complexity</option>
              <option value="Performance">Performance</option>
              <option value="Boundary Conditions">Boundary Conditions</option>
            </select>
          </div>

          <div className="overflow-x-auto flex-1">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-400">
                No findings match the selected filter for this review.
              </div>
            ) : (
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#070b14] text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">Finding ID</th>
                    <th className="px-3 py-2.5">File Name</th>
                    <th className="px-3 py-2.5">Line</th>
                    <th className="px-3 py-2.5">Category</th>
                    <th className="px-3 py-2.5">Severity</th>
                    <th className="px-3 py-2.5">Detected By</th>
                    <th className="px-3 py-2.5">Validation Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filtered.map(({ finding, category, origin, validation }) => {
                    const isSelected = selectedItem?.finding.id === finding.id;
                    return (
                      <tr
                        key={finding.id}
                        onClick={() => setSelectedFindingId(finding.id)}
                        className={`cursor-pointer transition ${
                          isSelected
                            ? 'bg-teal-500/10'
                            : 'hover:bg-slate-900/50'
                        }`}
                      >
                        <td className="px-3 py-3 font-mono text-[11px] text-cyan-300">
                          {finding.id}
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-200">
                          {finding.file_path.split('/').pop()}
                        </td>
                        <td className="px-3 py-3 font-mono text-[11px] text-slate-400">
                          L{finding.line_start}
                        </td>
                        <td className="px-3 py-3 text-[11px] text-slate-300">{category}</td>
                        <td className="px-3 py-3">
                          <SeverityBadge severity={finding.severity} />
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-medium ${ORIGIN_BADGE_STYLE[origin]}`}
                          >
                            {origin}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${VALIDATION_BADGE_STYLE[validation]}`}
                          >
                            {validation}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </Card>

        {/* DETAIL PANEL */}
        <Card className="xl:col-span-5 p-5 space-y-4">
          {!selectedItem ? (
            <div className="py-16 text-center text-xs text-slate-400">
              Select a finding from the table to inspect full evidence and test validation.
            </div>
          ) : (
            (() => {
              const { finding, linkedTest, origin, validation } = selectedItem;
              return (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <SeverityBadge severity={finding.severity} />
                      <span
                        className={`inline-flex rounded border px-2 py-0.5 text-[10px] font-semibold ${VALIDATION_BADGE_STYLE[validation]}`}
                      >
                        {validation}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      {finding.tool}:{finding.rule_id}
                    </span>
                  </div>

                  {/* 1. Finding title & 2. Description */}
                  <div>
                    <h3 className="text-base font-semibold text-slate-50">{finding.title}</h3>
                    <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                      {finding.description}
                    </p>
                  </div>

                  {/* 3. Source file & 4. Exact line number */}
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#070b14] p-3 text-xs">
                    <div>
                      <div className="text-[10px] uppercase text-slate-500">Source File</div>
                      <div className="font-mono text-cyan-300 truncate mt-0.5">
                        {finding.file_path}
                      </div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-slate-500">Exact Line Number</div>
                      <div className="font-mono text-slate-200 mt-0.5">
                        Line {finding.line_start}
                        {finding.line_end !== finding.line_start ? `–${finding.line_end}` : ''} (
                        {finding.function_name})
                      </div>
                    </div>
                  </div>

                  {/* 5. Original code snippet */}
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                      Original Code Snippet
                    </div>
                    <PythonCodeBlock code={finding.code_snippet} showLineNumbers={false} />
                  </div>

                  {/* 6. Why this could be a problem */}
                  <div className="rounded-lg border border-slate-800/80 bg-[#070b14] p-3 text-xs space-y-1">
                    <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                      <ShieldAlert className="h-3.5 w-3.5 text-amber-400" />
                      Why This Could Be a Problem
                    </div>
                    <p className="text-slate-400 leading-relaxed">
                      {finding.why_problem || finding.description}
                    </p>
                  </div>

                  {/* 7. Suggested recommendation */}
                  <div className="rounded-lg border border-teal-500/20 bg-teal-500/5 p-3 text-xs space-y-1.5">
                    <div className="font-semibold text-teal-300">Suggested Recommendation</div>
                    <p className="text-slate-300 leading-relaxed">
                      {finding.recommendation ||
                        'Review the flagged control flow and apply explicit validation or safe defaults.'}
                    </p>
                    {finding.suggested_patch && (
                      <pre className="overflow-x-auto rounded border border-slate-800 bg-[#050811] p-2 font-mono text-[11px] text-teal-200">
                        {finding.suggested_patch}
                      </pre>
                    )}
                  </div>

                  {/* 8. Detection source, 9. SLM classification, 10. LLM explanation */}
                  <div className="space-y-2 rounded-lg border border-slate-800 bg-[#070b14] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Detection Source:</span>
                      <span
                        className={`rounded border px-2 py-0.5 text-[10px] font-medium ${ORIGIN_BADGE_STYLE[origin]}`}
                      >
                        {origin}
                      </span>
                    </div>
                    <div>
                      <span className="font-semibold text-teal-300">SLM Classification: </span>
                      <span className="text-slate-300">{finding.slm_assessment}</span>
                    </div>
                    {finding.llm_deep_analysis && (
                      <div className="pt-2 border-t border-slate-800">
                        <span className="font-semibold text-cyan-300 inline-flex items-center gap-1">
                          <Sparkles className="h-3 w-3" /> LLM Escalation Explanation:{' '}
                        </span>
                        <span className="text-slate-200">{finding.llm_deep_analysis}</span>
                      </div>
                    )}
                  </div>

                  {/* 11. Generated test case & 12. Test execution result */}
                  <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-200 inline-flex items-center gap-1.5">
                        <FlaskConical className="h-3.5 w-3.5 text-cyan-400" />
                        Generated Test Case
                      </span>
                      {linkedTest ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-teal-300 uppercase">
                          {linkedTest.sandbox_status === 'passed' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-amber-400" />
                          )}
                          {linkedTest.sandbox_status}
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">No linked test</span>
                      )}
                    </div>

                    {linkedTest ? (
                      <>
                        <pre className="overflow-x-auto rounded border border-slate-800 bg-[#050811] p-2.5 font-mono text-[11px] text-slate-300">
                          {linkedTest.test_code}
                        </pre>
                        <div className="font-mono text-[11px] text-slate-400">
                          <strong>Execution Result:</strong> {linkedTest.stdout}
                        </div>
                      </>
                    ) : (
                      <p className="text-slate-400">
                        No executable pytest case was generated for this finding.
                      </p>
                    )}
                  </div>
                </div>
              );
            })()
          )}
        </Card>
      </div>
    </div>
  );
};
