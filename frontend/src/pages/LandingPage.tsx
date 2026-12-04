import React from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Container,
  Cpu,
  FileCheck2,
  FlaskConical,
  GitPullRequest,
  Layers,
  Lock,
  Radar,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Zap,
} from 'lucide-react';
import { NavSection } from '../types/reviewpilot';

const HERO_PIPELINE = [
  { label: 'GitHub Pull Request', sub: 'Diff & changed Python functions', icon: <GitPullRequest className="h-4 w-4" /> },
  { label: 'Static Analysis', sub: 'Python AST · Ruff · Bandit · Radon', icon: <ShieldAlert className="h-4 w-4" /> },
  { label: 'SLM Triage', sub: 'Fast local classification & priority', icon: <Cpu className="h-4 w-4" /> },
  { label: 'LLM Escalation', sub: 'Selective deep reasoning', icon: <Sparkles className="h-4 w-4" /> },
  { label: 'Automated Test Generation', sub: 'Targeted pytest test cases', icon: <FlaskConical className="h-4 w-4" /> },
  { label: 'Sandbox Validation', sub: 'Isolated container execution', icon: <Container className="h-4 w-4" /> },
];

const FEATURES = [
  {
    title: 'Intelligent Code Analysis',
    description: 'AST, Ruff, Bandit and Radon integration.',
    detail: 'Anchors every finding to exact line numbers, AST nodes, complexity metrics, and security rules.',
    icon: <Terminal className="h-5 w-5 text-teal-400" />,
  },
  {
    title: 'Small Language Model Triage',
    description: 'Fast classification and prioritization.',
    detail: 'Resolves deterministic lint, style, and complexity issues locally with low latency.',
    icon: <Cpu className="h-5 w-5 text-teal-400" />,
  },
  {
    title: 'Selective LLM Reasoning',
    description: 'Complex and uncertain findings are escalated.',
    detail: 'Routes only low-confidence or high-severity security findings to frontier reasoning models.',
    icon: <Sparkles className="h-5 w-5 text-cyan-400" />,
  },
  {
    title: 'Automated Test Generation',
    description: 'Generate targeted pytest test cases.',
    detail: 'Synthesizes focused unit and regression tests around modified Python functions.',
    icon: <FlaskConical className="h-5 w-5 text-cyan-400" />,
  },
  {
    title: 'Secure Test Validation',
    description: 'Execute tests in an isolated environment.',
    detail: 'Runs generated tests inside a network-disabled Docker sandbox for reproducible verification.',
    icon: <Container className="h-5 w-5 text-teal-400" />,
  },
  {
    title: 'Evidence-Based Reporting',
    description: 'Detailed findings with source locations and validation evidence.',
    detail: 'Delivers exportable Markdown and JSON reports for human review without auto-merging.',
    icon: <FileCheck2 className="h-5 w-5 text-cyan-400" />,
  },
];

const SEVEN_STAGES = [
  {
    step: '01',
    title: 'GitHub PR Ingestion',
    description: 'Fetches Pull Request metadata, branch diff, and modified Python files and functions.',
  },
  {
    step: '02',
    title: 'Static Analysis',
    description: 'Runs Python AST visitors alongside Ruff, Bandit, and Radon to gather deterministic evidence.',
  },
  {
    step: '03',
    title: 'SLM Triage',
    description: 'A fast Small Language Model classifies, scores confidence, and resolves routine findings.',
  },
  {
    step: '04',
    title: 'Selective LLM Escalation',
    description: 'Uncertain or high-risk findings escalate to an LLM for inter-procedural context.',
  },
  {
    step: '05',
    title: 'Automated Test Generation',
    description: 'Generates targeted pytest suites tailored to the changed functions and flagged edge cases.',
  },
  {
    step: '06',
    title: 'Sandbox Validation',
    description: 'Executes generated tests in an isolated Docker container with strict resource and network limits.',
  },
  {
    step: '07',
    title: 'Final Review Report',
    description: 'Publishes an evidence-backed report with source locations and test logs for human sign-off.',
  },
];

const WHY_POINTS = [
  {
    title: 'Evidence-first analysis',
    description: 'Every review comment is grounded in AST structure, static analyzer rules, or test output.',
    icon: <CheckCircle2 className="h-4 w-4 text-teal-400" />,
  },
  {
    title: 'Reduced unnecessary LLM calls',
    description: 'Deterministic tools and SLM triage filter out noise before large models are ever invoked.',
    icon: <Zap className="h-4 w-4 text-teal-400" />,
  },
  {
    title: 'Cost-aware AI routing',
    description: 'Confidence thresholds ensure frontier LLM tokens are spent only where deep reasoning adds value.',
    icon: <Layers className="h-4 w-4 text-cyan-400" />,
  },
  {
    title: 'Executable test validation',
    description: 'Findings are paired with runnable pytest cases rather than speculative prose.',
    icon: <FlaskConical className="h-4 w-4 text-cyan-400" />,
  },
  {
    title: 'Security-aware code review',
    description: 'Bandit and AST checks surface injection, deserialization, and unsafe execution patterns early.',
    icon: <Lock className="h-4 w-4 text-teal-400" />,
  },
  {
    title: 'Human-in-the-loop decision making',
    description: 'Autonomous merging and automatic code modification remain disabled by design.',
    icon: <ShieldCheck className="h-4 w-4 text-cyan-400" />,
  },
];

export const LandingPage: React.FC<{
  onStartReviewing: () => void;
  onExploreDashboard: (tab?: NavSection) => void;
}> = ({ onStartReviewing, onExploreDashboard }) => {
  return (
    <div className="min-h-screen bg-[#060913] text-slate-100 relative overflow-x-hidden">
      {/* Ambient background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-40 left-1/2 -translate-x-1/2 h-[520px] w-[900px] rounded-full bg-teal-500/10 blur-[130px]" />
        <div className="absolute top-1/3 -right-40 h-[420px] w-[420px] rounded-full bg-cyan-500/8 blur-[120px]" />
      </div>

      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-800/70 bg-[#060913]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-teal-400 to-cyan-500 text-slate-950 shadow-lg shadow-teal-500/20">
              <Radar className="h-5 w-5" />
            </div>
            <div>
              <span className="text-sm font-bold tracking-tight text-slate-50">ReviewPilot AI</span>
              <span className="hidden sm:inline-block ml-2.5 rounded-full border border-teal-500/30 bg-teal-500/10 px-2 py-0.5 text-[10px] font-medium text-teal-300">
                Python-First
              </span>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-7 text-xs font-medium text-slate-400">
            <a href="#features" className="hover:text-slate-100 transition">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-slate-100 transition">
              How It Works
            </a>
            <a href="#why-reviewpilot" className="hover:text-slate-100 transition">
              Why ReviewPilot
            </a>
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              onClick={() => onExploreDashboard('overview')}
              className="hidden sm:inline-flex rounded-lg border border-slate-800 bg-slate-900/70 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-700 hover:bg-slate-900 transition"
            >
              Explore Dashboard
            </button>
            <button
              onClick={onStartReviewing}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 shadow-lg shadow-teal-500/20 hover:opacity-95 transition"
            >
              Start Reviewing
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10">
        {/* HERO SECTION */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 pt-16 pb-20 lg:pt-24 lg:pb-28">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-12 lg:items-center">
            {/* Left Copy */}
            <div className="lg:col-span-7 space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-500/30 bg-teal-500/10 px-3 py-1 text-xs font-medium text-teal-300">
                <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
                Hybrid SLM–LLM Automated Code Review &amp; Test Generation
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-bold tracking-tight text-slate-50 leading-[1.08]">
                Code Reviews Backed by{' '}
                <span className="bg-gradient-to-r from-teal-300 via-cyan-300 to-teal-400 bg-clip-text text-transparent">
                  Evidence, Not Assumptions.
                </span>
              </h1>

              <p className="text-base sm:text-lg text-slate-400 max-w-2xl leading-relaxed">
                Combine static analysis, intelligent SLM–LLM routing, and executable tests to
                identify potential code defects before they reach production.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-2">
                <button
                  onClick={onStartReviewing}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-teal-500 to-cyan-500 px-6 py-3 text-sm font-semibold text-slate-950 shadow-xl shadow-teal-500/20 hover:opacity-95 transition"
                >
                  Start Reviewing
                  <ArrowRight className="h-4 w-4" />
                </button>
                <button
                  onClick={() => onExploreDashboard('overview')}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700/80 bg-[#0b1120] px-6 py-3 text-sm font-medium text-slate-200 hover:border-teal-500/50 hover:bg-slate-900 transition"
                >
                  Explore Dashboard
                </button>
              </div>

              <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5 text-teal-400" /> No autonomous merging
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Terminal className="h-3.5 w-3.5 text-cyan-400" /> Python AST + Ruff + Bandit + Radon
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Container className="h-3.5 w-3.5 text-teal-400" /> Isolated pytest sandbox
                </span>
              </div>
            </div>

            {/* Right Visual Pipeline */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-800/90 bg-[#0b1120]/90 p-5 sm:p-6 shadow-2xl shadow-black/50 backdrop-blur-sm">
                <div className="flex items-center justify-between border-b border-slate-800/80 pb-3.5 mb-4">
                  <span className="font-mono text-xs font-semibold text-slate-200">
                    ReviewPilot Pipeline
                  </span>
                  <span className="rounded-full border border-teal-500/30 bg-teal-500/10 px-2.5 py-0.5 font-mono text-[10px] text-teal-300">
                    6-STEP FLOW
                  </span>
                </div>

                <div className="space-y-2">
                  {HERO_PIPELINE.map((node, index) => (
                    <React.Fragment key={node.label}>
                      <div className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-[#070b14] px-3.5 py-2.5 hover:border-teal-500/40 transition">
                        <div className="flex items-center gap-3">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-teal-500/30 bg-teal-500/10 text-teal-300">
                            {node.icon}
                          </div>
                          <div>
                            <div className="text-xs font-semibold text-slate-100">{node.label}</div>
                            <div className="text-[11px] text-slate-400">{node.sub}</div>
                          </div>
                        </div>
                        <span className="font-mono text-[10px] text-slate-500">0{index + 1}</span>
                      </div>
                      {index < HERO_PIPELINE.length - 1 && (
                        <div className="flex justify-center">
                          <div className="h-3 w-px bg-gradient-to-b from-teal-500/60 to-cyan-500/30" />
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURE SECTION */}
        <section id="features" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 border-t border-slate-800/60">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-semibold uppercase tracking-widest text-teal-400">
              Platform Capabilities
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Built for Precision Python Code Review
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              Every stage pairs deterministic tooling with selective AI reasoning and executable verification.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feat) => (
              <div
                key={feat.title}
                className="group rounded-2xl border border-slate-800/80 bg-[#0b1120]/80 p-6 hover:border-teal-500/40 transition-all"
              >
                <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-[#070b14] mb-4 group-hover:border-teal-500/40 transition">
                  {feat.icon}
                </div>
                <h3 className="text-base font-semibold text-slate-100">{feat.title}</h3>
                <p className="mt-1 text-xs font-medium text-teal-300">{feat.description}</p>
                <p className="mt-2.5 text-xs text-slate-400 leading-relaxed">{feat.detail}</p>
              </div>
            ))}
          </div>
        </section>

        {/* HOW IT WORKS */}
        <section id="how-it-works" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 border-t border-slate-800/60">
          <div className="max-w-2xl mb-10">
            <span className="text-xs font-semibold uppercase tracking-widest text-cyan-400">
              How It Works
            </span>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
              Seven Stages from Pull Request to Verified Report
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              A transparent, auditable workflow that keeps developers in control of every merge decision.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {SEVEN_STAGES.map((stage) => (
              <div
                key={stage.step}
                className="rounded-xl border border-slate-800/80 bg-[#0b1120]/70 p-5 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-teal-400">STAGE {stage.step}</span>
                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-400/70" />
                </div>
                <h3 className="text-sm font-semibold text-slate-100">{stage.title}</h3>
                <p className="text-xs text-slate-400 leading-relaxed">{stage.description}</p>
              </div>
            ))}
          </div>
        </section>

        {/* WHY REVIEWPILOT */}
        <section id="why-reviewpilot" className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-16 border-t border-slate-800/60">
          <div className="rounded-2xl border border-slate-800/80 bg-gradient-to-br from-[#0b1120] via-[#080d1a] to-teal-950/20 p-6 sm:p-10">
            <div className="max-w-2xl mb-8">
              <span className="text-xs font-semibold uppercase tracking-widest text-teal-400">
                Why ReviewPilot
              </span>
              <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-50">
                Designed for Engineering Rigor and Cost Control
              </h2>
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
              {WHY_POINTS.map((item) => (
                <div
                  key={item.title}
                  className="rounded-xl border border-slate-800/80 bg-[#060913]/80 p-4 space-y-2"
                >
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                    {item.icon}
                    <span>{item.title}</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="relative z-10 border-t border-slate-800/80 bg-[#050811]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <Radar className="h-4 w-4 text-teal-400" />
              <span className="text-sm font-semibold text-slate-100">ReviewPilot AI</span>
            </div>
            <p className="text-xs text-slate-400">
              Hybrid SLM–LLM Automated Code Review &amp; Test Generation Platform · Python-first ·
              FastAPI &amp; React
            </p>
            <p className="text-[11px] text-slate-500">
              Human-in-the-loop enforced: no autonomous merging or automatic code modification.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            <button onClick={onStartReviewing} className="hover:text-teal-300 transition">
              New Code Review
            </button>
            <button
              onClick={() => onExploreDashboard('findings')}
              className="hover:text-teal-300 transition"
            >
              Findings
            </button>
            <button
              onClick={() => onExploreDashboard('tests')}
              className="hover:text-teal-300 transition"
            >
              Test Validation
            </button>
            <button
              onClick={() => onExploreDashboard('analytics')}
              className="hover:text-teal-300 transition"
            >
              Analytics
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
