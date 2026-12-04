import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  Cpu,
  DollarSign,
  FlaskConical,
  PieChart,
  Scale,
  TrendingUp,
} from 'lucide-react';
import { CodeReview, Finding, GeneratedTest } from '../types/reviewpilot';
import { Card, SectionHeader } from '../components/ui/Primitives';

interface BenchmarkConfig {
  id: 'A' | 'B' | 'C';
  name: string;
  subtitle: string;
  precision: number;
  recall: number;
  f1: number;
  fpr: number;
  latencySec: number;
  llmCallsPerPr: number;
  tokenUsage: string;
  estCostUsd: number;
  testSuccessRate: number;
  escalationPct: number;
}

const BENCHMARK_CONFIGS: BenchmarkConfig[] = [
  {
    id: 'A',
    name: 'Configuration A: Static-Only',
    subtitle: 'Python AST, Ruff, Bandit, Radon',
    precision: 64,
    recall: 58,
    f1: 61,
    fpr: 28,
    latencySec: 0.7,
    llmCallsPerPr: 0,
    tokenUsage: '0',
    estCostUsd: 0.0,
    testSuccessRate: 0,
    escalationPct: 0,
  },
  {
    id: 'B',
    name: 'Configuration B: LLM-Only',
    subtitle: 'Full LLM review without SLM triage',
    precision: 82,
    recall: 86,
    f1: 84,
    fpr: 16,
    latencySec: 18.4,
    llmCallsPerPr: 14,
    tokenUsage: '42,500',
    estCostUsd: 0.145,
    testSuccessRate: 71,
    escalationPct: 100,
  },
  {
    id: 'C',
    name: 'Configuration C: Hybrid ReviewPilot',
    subtitle: 'Static Analysis → SLM → Selective LLM',
    precision: 91,
    recall: 89,
    f1: 90,
    fpr: 7,
    latencySec: 5.8,
    llmCallsPerPr: 3,
    tokenUsage: '11,200',
    estCostUsd: 0.026,
    testSuccessRate: 86,
    escalationPct: 24,
  },
];

export const BenchmarkPage: React.FC<{
  reviews: CodeReview[];
  findings: Finding[];
  tests: GeneratedTest[];
}> = ({ findings, tests }) => {
  const slmCount = findings.filter((f) => f.triage_tier === 'slm_resolved').length;
  const llmCount = findings.filter((f) => f.triage_tier === 'llm_escalated').length;
  const totalFindings = findings.length || 1;
  const slmPct = Math.round((slmCount / totalFindings) * 100);
  const llmPct = 100 - slmPct;

  const severityCounts = [
    { label: 'Critical', count: findings.filter((f) => f.severity === 'critical').length, color: 'bg-rose-500' },
    { label: 'High', count: findings.filter((f) => f.severity === 'high').length, color: 'bg-orange-400' },
    { label: 'Medium', count: findings.filter((f) => f.severity === 'medium').length, color: 'bg-amber-400' },
    { label: 'Low', count: findings.filter((f) => f.severity === 'low').length, color: 'bg-cyan-400' },
  ];

  const testCounts = [
    { label: 'Passed', count: tests.filter((t) => t.sandbox_status === 'passed').length, color: 'bg-teal-400' },
    { label: 'Simulated', count: tests.filter((t) => t.sandbox_status === 'simulated').length, color: 'bg-cyan-400' },
    { label: 'Failed / Error', count: tests.filter((t) => t.sandbox_status === 'failed' || t.sandbox_status === 'error').length, color: 'bg-rose-400' },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Benchmark & Analytics"
        subtitle="Comparative evaluation of Static-only, LLM-only, and Hybrid ReviewPilot configurations."
      />

      {/* Illustrative Notice Banner */}
      <Card className="p-4 border-amber-500/30 bg-amber-500/10 flex items-start gap-3 text-xs text-amber-200">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
        <div>
          <strong>Illustrative Benchmark Notice:</strong> Comparison figures below (Configurations A,
          B, and C) are <strong>illustrative sample data, not experimentally measured results</strong>.
          Severity and test charts on the right reflect your active session&apos;s demo and live records.
        </div>
      </Card>

      {/* Three Configuration Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {BENCHMARK_CONFIGS.map((cfg) => (
          <Card
            key={cfg.id}
            className={`p-5 space-y-2 ${
              cfg.id === 'C'
                ? 'border-teal-500/40 bg-gradient-to-b from-teal-500/10 to-[#0b1120]'
                : ''
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-teal-300">
                Config {cfg.id}
              </span>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] text-amber-300">
                ILLUSTRATIVE
              </span>
            </div>
            <div className="text-base font-semibold text-slate-50">{cfg.name}</div>
            <div className="text-xs text-slate-400">{cfg.subtitle}</div>
            <div className="pt-2 grid grid-cols-3 gap-2 text-center border-t border-slate-800/80">
              <div>
                <div className="text-[10px] text-slate-500">F1</div>
                <div className="font-mono text-sm font-bold text-slate-100">{cfg.f1}%</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Latency</div>
                <div className="font-mono text-sm font-bold text-cyan-300">{cfg.latencySec}s</div>
              </div>
              <div>
                <div className="text-[10px] text-slate-500">Cost/PR</div>
                <div className="font-mono text-sm font-bold text-teal-300">
                  ${cfg.estCostUsd.toFixed(3)}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* 10 Comparison Metrics Table */}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-800/80 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-100">
            10-Metric Configuration Comparison (Illustrative Sample Data)
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#070b14] text-[10px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">Metric</th>
                <th className="px-4 py-3">Config A (Static-Only)</th>
                <th className="px-4 py-3">Config B (LLM-Only)</th>
                <th className="px-4 py-3 text-teal-300">Config C (Hybrid ReviewPilot)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono">
              {[
                ['1. Precision', `${BENCHMARK_CONFIGS[0].precision}%`, `${BENCHMARK_CONFIGS[1].precision}%`, `${BENCHMARK_CONFIGS[2].precision}%`],
                ['2. Recall', `${BENCHMARK_CONFIGS[0].recall}%`, `${BENCHMARK_CONFIGS[1].recall}%`, `${BENCHMARK_CONFIGS[2].recall}%`],
                ['3. F1 Score', `${BENCHMARK_CONFIGS[0].f1}%`, `${BENCHMARK_CONFIGS[1].f1}%`, `${BENCHMARK_CONFIGS[2].f1}%`],
                ['4. False Positive Rate', `${BENCHMARK_CONFIGS[0].fpr}%`, `${BENCHMARK_CONFIGS[1].fpr}%`, `${BENCHMARK_CONFIGS[2].fpr}%`],
                ['5. Average Latency', `${BENCHMARK_CONFIGS[0].latencySec}s`, `${BENCHMARK_CONFIGS[1].latencySec}s`, `${BENCHMARK_CONFIGS[2].latencySec}s`],
                ['6. Number of LLM Calls / PR', `${BENCHMARK_CONFIGS[0].llmCallsPerPr}`, `${BENCHMARK_CONFIGS[1].llmCallsPerPr}`, `${BENCHMARK_CONFIGS[2].llmCallsPerPr}`],
                ['7. Token Usage / PR', BENCHMARK_CONFIGS[0].tokenUsage, BENCHMARK_CONFIGS[1].tokenUsage, BENCHMARK_CONFIGS[2].tokenUsage],
                ['8. Estimated Inference Cost', `$${BENCHMARK_CONFIGS[0].estCostUsd.toFixed(3)}`, `$${BENCHMARK_CONFIGS[1].estCostUsd.toFixed(3)}`, `$${BENCHMARK_CONFIGS[2].estCostUsd.toFixed(3)}`],
                ['9. Test Execution Success Rate', `${BENCHMARK_CONFIGS[0].testSuccessRate}%`, `${BENCHMARK_CONFIGS[1].testSuccessRate}%`, `${BENCHMARK_CONFIGS[2].testSuccessRate}%`],
                ['10. Escalation Percentage', `${BENCHMARK_CONFIGS[0].escalationPct}%`, `${BENCHMARK_CONFIGS[1].escalationPct}%`, `${BENCHMARK_CONFIGS[2].escalationPct}%`],
              ].map(([metric, a, b, c]) => (
                <tr key={metric} className="hover:bg-slate-900/40">
                  <td className="px-4 py-2.5 font-sans font-medium text-slate-200">{metric}</td>
                  <td className="px-4 py-2.5 text-slate-400">{a}</td>
                  <td className="px-4 py-2.5 text-slate-300">{b}</td>
                  <td className="px-4 py-2.5 font-semibold text-teal-300 bg-teal-500/5">{c}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* VISUALIZATIONS ROW 1: Bar Chart, Line Chart, Cost Chart */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 1. Bar chart: Precision, Recall, F1 */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <BarChart3 className="h-4 w-4 text-teal-400" />
            Precision, Recall &amp; F1 Score
          </div>
          <div className="space-y-4">
            {BENCHMARK_CONFIGS.map((cfg) => (
              <div key={cfg.id} className="space-y-1.5">
                <div className="text-xs font-medium text-slate-300">Config {cfg.id}</div>
                {[
                  { label: 'P', val: cfg.precision, color: 'bg-teal-400' },
                  { label: 'R', val: cfg.recall, color: 'bg-cyan-400' },
                  { label: 'F1', val: cfg.f1, color: 'bg-emerald-400' },
                ].map((bar) => (
                  <div key={bar.label} className="flex items-center gap-2 text-[11px]">
                    <span className="w-5 font-mono text-slate-400">{bar.label}</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-900 overflow-hidden">
                      <div className={`h-full rounded-full ${bar.color}`} style={{ width: `${bar.val}%` }} />
                    </div>
                    <span className="w-8 text-right font-mono text-slate-300">{bar.val}%</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </Card>

        {/* 2. Line chart: Latency Comparison */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <TrendingUp className="h-4 w-4 text-cyan-400" />
            Average Latency Comparison (sec)
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4">
            <svg viewBox="0 0 300 150" className="w-full h-36 overflow-visible">
              {/* Grid lines */}
              {[30, 70, 110].map((y) => (
                <line key={y} x1="20" y1={y} x2="280" y2={y} stroke="#1e293b" strokeDasharray="3 3" />
              ))}
              {/* Line path: Config A (0.7s -> y=118), Config B (18.4s -> y=22), Config C (5.8s -> y=90) */}
              <polyline
                fill="none"
                stroke="#14b8a6"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points="45,118 150,22 255,90"
              />
              {[
                { x: 45, y: 118, label: 'Config A (0.7s)' },
                { x: 150, y: 22, label: 'Config B (18.4s)' },
                { x: 255, y: 90, label: 'Config C (5.8s)' },
              ].map((pt) => (
                <g key={pt.label}>
                  <circle cx={pt.x} cy={pt.y} r="5" fill="#06b6d4" stroke="#060913" strokeWidth="2" />
                  <text
                    x={pt.x}
                    y={pt.y - 10}
                    textAnchor="middle"
                    className="fill-slate-300 text-[10px] font-mono"
                  >
                    {pt.label}
                  </text>
                </g>
              ))}
            </svg>
          </div>
          <p className="text-[11px] text-slate-400">
            Hybrid routing avoids full-repo LLM passes on routine findings, cutting illustrative latency
            from 18.4s to 5.8s.
          </p>
        </Card>

        {/* 3. Cost comparison chart */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <DollarSign className="h-4 w-4 text-teal-400" />
            Estimated Cost per PR (USD)
          </div>
          <div className="space-y-4 pt-2">
            {BENCHMARK_CONFIGS.map((cfg) => {
              const widthPct = Math.max(4, Math.round((cfg.estCostUsd / 0.15) * 100));
              return (
                <div key={cfg.id} className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-slate-300">{cfg.name}</span>
                    <span className="font-mono text-teal-300">${cfg.estCostUsd.toFixed(3)}</span>
                  </div>
                  <div className="h-3 w-full rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        cfg.id === 'B'
                          ? 'bg-rose-400/80'
                          : cfg.id === 'C'
                          ? 'bg-gradient-to-r from-teal-500 to-cyan-400'
                          : 'bg-slate-600'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      </div>

      {/* VISUALIZATIONS ROW 2: Pie Chart (SLM vs LLM), Severity Distribution, Test Validation */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 4. Pie chart: SLM vs LLM routing */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <PieChart className="h-4 w-4 text-cyan-400" />
            SLM vs LLM Routing Split
          </div>
          <div className="flex items-center gap-6">
            <div
              className="h-28 w-28 rounded-full shrink-0 border border-slate-800"
              style={{
                background: `conic-gradient(#14b8a6 0% ${slmPct}%, #06b6d4 ${slmPct}% 100%)`,
              }}
            />
            <div className="space-y-2 text-xs">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-teal-500" />
                <span className="text-slate-300">SLM Handled: {slmPct}% ({slmCount})</span>
              </div>
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full bg-cyan-500" />
                <span className="text-slate-300">LLM Escalated: {llmPct}% ({llmCount})</span>
              </div>
            </div>
          </div>
        </Card>

        {/* 5. Finding severity distribution */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Cpu className="h-4 w-4 text-teal-400" />
            Finding Severity Distribution
          </div>
          <div className="space-y-2.5">
            {severityCounts.map((s) => (
              <div key={s.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{s.label}</span>
                  <span className="font-mono text-slate-400">{s.count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${s.color}`}
                    style={{ width: `${Math.round((s.count / totalFindings) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* 6. Test validation results */}
        <Card className="p-5 space-y-4">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <FlaskConical className="h-4 w-4 text-cyan-400" />
            Test Validation Results
          </div>
          <div className="space-y-2.5">
            {testCounts.map((t) => (
              <div key={t.label} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">{t.label}</span>
                  <span className="font-mono text-slate-400">{t.count}</span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-900 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${t.color}`}
                    style={{
                      width: `${tests.length ? Math.round((t.count / tests.length) * 100) : 0}%`,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* QUALITY VS COST TRADE-OFF */}
      <Card className="p-6 border-teal-500/25 bg-gradient-to-br from-[#0b1120] to-teal-950/20 space-y-3">
        <div className="flex items-center gap-2 text-base font-semibold text-slate-100">
          <Scale className="h-5 w-5 text-teal-400" />
          Quality vs Cost Trade-off
        </div>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Static-only analysis (Configuration A) is fast and free, but produces high false-positive
          noise and cannot reason across function boundaries. Pure LLM review (Configuration B)
          improves recall, but invokes expensive large models on every file—including trivial lint
          and style issues.
        </p>
        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          <strong>Hybrid ReviewPilot (Configuration C)</strong> anchors every finding in
          deterministic AST and static analyzer evidence first, resolves routine issues with a fast
          local Small Language Model, and escalates only uncertain, complex, or security-sensitive
          cases to an LLM—preserving review quality while reducing unnecessary large-model calls
          and token costs.
        </p>
      </Card>
    </div>
  );
};
