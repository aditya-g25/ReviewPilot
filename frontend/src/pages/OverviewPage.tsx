import React, { useState } from 'react';
import {
  Activity,
  ArrowUpRight,
  BarChart3,
  CheckCircle2,
  FileText,
  FlaskConical,
  GitBranch,
  GitPullRequest,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import {
  CodeReview,
  Finding,
  GeneratedTest,
  NavSection,
  Severity,
  ToolAvailability,
} from '../types/reviewpilot';
import {
  Card,
  DataSourcePill,
  InfoTooltip,
  SectionHeader,
  SeverityBadge,
} from '../components/ui/Primitives';
import { PipelineStepper } from '../components/PipelineStepper';
import { DEMO_PIPELINE_STAGES } from '../data/demoData';

const BENCHMARK_SERIES = [
  {
    approach: 'Static-only analysis',
    shortLabel: 'Static Only',
    precision: 64,
    recall: 58,
    f1: 61,
    latencySec: 0.7,
    costUsd: 0.0,
    barColor: 'from-slate-500 to-slate-400',
  },
  {
    approach: 'LLM-only analysis',
    shortLabel: 'LLM Only',
    precision: 82,
    recall: 86,
    f1: 84,
    latencySec: 18.4,
    costUsd: 0.145,
    barColor: 'from-cyan-500 to-sky-400',
  },
  {
    approach: 'Hybrid ReviewPilot',
    shortLabel: 'Hybrid ReviewPilot',
    precision: 91,
    recall: 89,
    f1: 90,
    latencySec: 5.8,
    costUsd: 0.026,
    barColor: 'from-teal-500 to-cyan-400',
  },
];

const SEVERITY_ORDER: Record<Severity, number> = {
  critical: 4,
  high: 3,
  medium: 2,
  low: 1,
  info: 0,
};

export const OverviewPage: React.FC<{
  reviews: CodeReview[];
  findings: Finding[];
  tests: GeneratedTest[];
  tools: ToolAvailability;
  backendConnected: boolean;
  onNavigate: (tab: NavSection) => void;
  onSelectReview: (review: CodeReview) => void;
}> = ({ reviews, findings, tests, tools, backendConnected, onNavigate, onSelectReview }) => {
  const [chartView, setChartView] = useState<'quality' | 'efficiency'>('quality');

  const latestReview = reviews[0];
  const hasLiveReviews = reviews.some((r) => r.data_source === 'live');

  const totalReviews = reviews.length;
  const issuesDetected = findings.length;
  const criticalFindings = findings.filter(
    (f) => f.severity === 'critical' || f.severity === 'high'
  ).length;
  const testsGenerated = tests.length;
  const testsPassed = tests.filter((t) => t.sandbox_status === 'passed').length;
  const llmEscalated = findings.filter((f) => f.triage_tier === 'llm_escalated').length;
  const escalationRate = issuesDetected
    ? Math.round((llmEscalated / issuesDetected) * 100)
    : 0;

  const statsCards = [
    {
      label: 'Total Reviews',
      value: totalReviews,
      sub: `${reviews.filter((r) => r.data_source === 'live').length} live · ${
        reviews.filter((r) => r.data_source === 'demo').length
      } sample`,
      icon: <GitPullRequest className="h-4 w-4 text-teal-400" />,
      progress: 100,
    },
    {
      label: 'Issues Detected',
      value: issuesDetected,
      sub: 'AST, Ruff, Bandit & Radon',
      icon: <ShieldAlert className="h-4 w-4 text-cyan-400" />,
      progress: Math.min(100, issuesDetected * 12),
    },
    {
      label: 'Critical Findings',
      value: criticalFindings,
      sub: 'Critical & high severity',
      icon: <ShieldAlert className="h-4 w-4 text-rose-400" />,
      progress: issuesDetected ? Math.round((criticalFindings / issuesDetected) * 100) : 0,
    },
    {
      label: 'Tests Generated',
      value: testsGenerated,
      sub: 'Targeted pytest suites',
      icon: <FlaskConical className="h-4 w-4 text-teal-400" />,
      progress: 100,
    },
    {
      label: 'Tests Passed',
      value: `${testsPassed}/${testsGenerated}`,
      sub: testsGenerated ? `${Math.round((testsPassed / testsGenerated) * 100)}% sandbox pass` : 'No tests',
      icon: <CheckCircle2 className="h-4 w-4 text-teal-400" />,
      progress: testsGenerated ? Math.round((testsPassed / testsGenerated) * 100) : 0,
    },
    {
      label: 'LLM Escalation Rate',
      value: `${escalationRate}%`,
      sub: `${llmEscalated} of ${issuesDetected} findings escalated`,
      icon: <Sparkles className="h-4 w-4 text-cyan-400" />,
      progress: escalationRate,
    },
  ];

  const getHighestSeverity = (reviewId: string): Severity => {
    const revFindings = findings.filter((f) => f.review_id === reviewId);
    if (revFindings.length === 0) return 'info';
    return revFindings.reduce<Severity>(
      (best, cur) => (SEVERITY_ORDER[cur.severity] > SEVERITY_ORDER[best] ? cur.severity : best),
      'info'
    );
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Welcome to ReviewPilot"
        subtitle="Monitor your repositories and automated code reviews."
        action={
          <div className="flex items-center gap-2">
            <DataSourcePill source={hasLiveReviews ? 'live' : 'demo'} />
            <button
              onClick={() => onNavigate('new-review')}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-teal-500/15 hover:opacity-95 transition"
            >
              New Review
              <ArrowUpRight className="h-4 w-4" />
            </button>
          </div>
        }
      />

      {/* Backend / Tool Readiness Strip */}
      <Card className="p-3.5 border-teal-500/20 bg-gradient-to-r from-teal-500/10 via-[#0b1120] to-cyan-500/10">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 text-xs">
            <Activity className="h-4 w-4 text-teal-400 shrink-0" />
            <span className="text-slate-200 font-medium">
              {backendConnected
                ? 'FastAPI Backend Connected — live Python AST analysis enabled.'
                : 'Sample Data Mode — connect FastAPI on port 8000 for live PR analysis.'}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono">
            {(['python_ast', 'ruff', 'bandit', 'radon', 'pytest', 'docker'] as const).map((k) => (
              <span
                key={k}
                className={`rounded border px-2 py-0.5 ${
                  tools[k]
                    ? 'border-teal-500/40 bg-teal-500/10 text-teal-300'
                    : 'border-slate-800 bg-slate-900/70 text-slate-500'
                }`}
              >
                {k}: {tools[k] ? 'ready' : 'off'}
              </span>
            ))}
          </div>
        </div>
      </Card>

      {/* 6 STATISTICS CARDS */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {statsCards.map((card) => (
          <Card key={card.label} className="p-4 hover:border-slate-700/90 transition flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-400 inline-flex items-center">
                  {card.label}
                  {card.label === 'LLM Escalation Rate' && (
                    <InfoTooltip text="Percentage of findings escalated from local SLM triage to an LLM for deeper contextual reasoning." />
                  )}
                </span>
                <div className="rounded-lg border border-slate-800 bg-slate-900/80 p-1.5">
                  {card.icon}
                </div>
              </div>
              <div className="mt-2.5 text-2xl font-bold tracking-tight text-slate-50">
                {card.value}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">{card.sub}</div>
            </div>
            <div className="mt-3 h-1 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-400"
                style={{ width: `${Math.max(8, card.progress)}%` }}
              />
            </div>
          </Card>
        ))}
      </div>

      {/* PIPELINE STATUS (7 stages) */}
      <Card className="p-5">
        <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between mb-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Pipeline Status</h2>
            <p className="text-xs text-slate-400">
              Seven-stage ReviewPilot execution trace{' '}
              {latestReview ? `(${latestReview.repo_full_name} #${latestReview.pr_number})` : ''}
            </p>
          </div>
          {latestReview && <DataSourcePill source={latestReview.data_source} />}
        </div>
        <PipelineStepper stages={latestReview?.pipeline_stages ?? DEMO_PIPELINE_STAGES} />
      </Card>

      {/* AI ANALYSIS OVERVIEW */}
      <Card className="p-5 space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-teal-400" />
              <h2 className="text-sm font-semibold text-slate-100">AI Analysis Overview</h2>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                SAMPLE BENCHMARK DATA
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Illustrative comparison of Static-only, LLM-only, and Hybrid ReviewPilot routing.
            </p>
          </div>

          <div className="inline-flex rounded-lg border border-slate-800 bg-[#060913] p-1 text-xs">
            <button
              onClick={() => setChartView('quality')}
              className={`rounded-md px-3 py-1 font-medium transition ${
                chartView === 'quality'
                  ? 'bg-teal-500/20 text-teal-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Quality (P / R / F1)
            </button>
            <button
              onClick={() => setChartView('efficiency')}
              className={`rounded-md px-3 py-1 font-medium transition ${
                chartView === 'efficiency'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Latency &amp; Cost
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          {/* Visual Bar Chart */}
          <div className="lg:col-span-6 space-y-4">
            {BENCHMARK_SERIES.map((row) => (
              <div key={row.approach} className="space-y-2 rounded-xl border border-slate-800/80 bg-[#070b14] p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-100">{row.approach}</span>
                  {chartView === 'quality' ? (
                    <span className="font-mono text-teal-300">F1: {row.f1}%</span>
                  ) : (
                    <span className="font-mono text-cyan-300">
                      {row.latencySec}s · ${row.costUsd.toFixed(3)}
                    </span>
                  )}
                </div>

                {chartView === 'quality' ? (
                  <div className="space-y-1.5">
                    {[
                      { name: 'Precision', val: row.precision },
                      { name: 'Recall', val: row.recall },
                      { name: 'F1 Score', val: row.f1 },
                    ].map((m) => (
                      <div key={m.name} className="flex items-center gap-2 text-[11px]">
                        <span className="w-16 text-slate-400">{m.name}</span>
                        <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                          <div
                            className={`h-full rounded-full bg-gradient-to-r ${row.barColor}`}
                            style={{ width: `${m.val}%` }}
                          />
                        </div>
                        <span className="w-9 text-right font-mono text-slate-300">{m.val}%</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="w-20 text-slate-400">Avg Latency</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${row.barColor}`}
                          style={{ width: `${Math.min(100, (row.latencySec / 20) * 100)}%` }}
                        />
                      </div>
                      <span className="w-12 text-right font-mono text-slate-300">
                        {row.latencySec}s
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[11px]">
                      <span className="w-20 text-slate-400">Est. Cost</span>
                      <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                        <div
                          className={`h-full rounded-full bg-gradient-to-r ${row.barColor}`}
                          style={{ width: `${Math.max(4, (row.costUsd / 0.16) * 100)}%` }}
                        />
                      </div>
                      <span className="w-12 text-right font-mono text-slate-300">
                        ${row.costUsd.toFixed(3)}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Comparison Table */}
          <div className="lg:col-span-6 overflow-x-auto rounded-xl border border-slate-800/80 bg-[#070b14]">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase text-slate-400">
                <tr>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-3 py-3">Precision</th>
                  <th className="px-3 py-3">Recall</th>
                  <th className="px-3 py-3">F1</th>
                  <th className="px-3 py-3">Latency</th>
                  <th className="px-3 py-3">Est. Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 font-mono">
                {BENCHMARK_SERIES.map((row) => (
                  <tr
                    key={row.approach}
                    className={
                      row.approach === 'Hybrid ReviewPilot'
                        ? 'bg-teal-500/10 text-teal-100'
                        : 'text-slate-300'
                    }
                  >
                    <td className="px-4 py-3 font-sans font-medium">{row.shortLabel}</td>
                    <td className="px-3 py-3">{row.precision}%</td>
                    <td className="px-3 py-3">{row.recall}%</td>
                    <td className="px-3 py-3 font-semibold">{row.f1}%</td>
                    <td className="px-3 py-3">{row.latencySec}s</td>
                    <td className="px-3 py-3">${row.costUsd.toFixed(3)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      {/* RECENT REVIEWS TABLE */}
      <Card className="overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-800/80">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Recent Reviews</h2>
            <p className="text-xs text-slate-400">
              Latest Pull Request analyses across connected repositories.
            </p>
          </div>
          <button
            onClick={() => onNavigate('history')}
            className="text-xs text-teal-400 hover:text-teal-300 transition"
          >
            View all →
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#070b14] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Repository</th>
                <th className="px-4 py-3">Pull Request</th>
                <th className="px-4 py-3">Branch</th>
                <th className="px-4 py-3">Review Date</th>
                <th className="px-4 py-3">Total Findings</th>
                <th className="px-4 py-3">Severity</th>
                <th className="px-4 py-3">Review Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {reviews.map((r) => {
                const maxSeverity = getHighestSeverity(r.id);
                return (
                  <tr key={r.id} className="hover:bg-slate-900/40 transition">
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-slate-200">{r.repo_full_name}</div>
                      <div className="mt-1">
                        <DataSourcePill source={r.data_source} />
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="font-mono text-cyan-300">#{r.pr_number}</div>
                      <div className="font-medium text-slate-100 line-clamp-1 max-w-xs">
                        {r.pr_title}
                      </div>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-400">
                      <span className="inline-flex items-center gap-1">
                        <GitBranch className="h-3 w-3 text-teal-400" />
                        {r.branch_head}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-400">
                      {new Date(r.created_at).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-200">
                      {r.findings_count}
                    </td>
                    <td className="px-4 py-3.5">
                      <SeverityBadge severity={maxSeverity} />
                    </td>
                    <td className="px-4 py-3.5">
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/35 bg-teal-500/10 px-2.5 py-0.5 text-[11px] font-medium text-teal-300 capitalize">
                        <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                        {r.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        onClick={() => onSelectReview(r)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-teal-500/50 transition"
                      >
                        <FileText className="h-3.5 w-3.5 text-teal-400" />
                        View Report
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
};
