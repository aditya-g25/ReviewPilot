import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cpu,
  FlaskConical,
  GitFork,
  Info,
  Lock,
  ShieldAlert,
  Sparkles,
  Zap,
} from 'lucide-react';
import { CodeReview, Finding } from '../types/reviewpilot';
import { Card, DataSourcePill, InfoTooltip, SectionHeader, SeverityBadge, TriageBadge } from '../components/ui/Primitives';

type BranchMode = 'routine' | 'complex';

function computeSignals(f: Finding) {
  const isSecurity = f.tool === 'bandit' || f.rule_id === 'AST301';
  const isComplex = f.tool === 'radon' || f.rule_id === 'AST204';
  const uncertainty = Number((1 - f.confidence).toFixed(2));
  const crossFunc =
    f.triage_tier === 'llm_escalated' && (isSecurity || f.rule_id === 'AST102')
      ? 'High (inter-procedural)'
      : 'Low (local scope)';

  return [
    { label: 'Static severity', value: f.severity.toUpperCase(), highlight: f.severity === 'critical' || f.severity === 'high' },
    { label: 'Model uncertainty', value: `${Math.round(uncertainty * 100)}%`, highlight: uncertainty > 0.25 },
    { label: 'Code complexity', value: isComplex ? 'Elevated (branching)' : 'Normal', highlight: isComplex },
    { label: 'Cross-function dependencies', value: crossFunc, highlight: crossFunc.startsWith('High') },
    { label: 'Security sensitivity', value: isSecurity ? 'High (CWE / Auth / Exec)' : 'Standard', highlight: isSecurity },
    { label: 'Finding confidence', value: `${Math.round(f.confidence * 100)}% (heuristic)`, highlight: f.confidence < 0.75 },
  ];
}

export const RoutingVisualizationPage: React.FC<{
  reviews: CodeReview[];
  findings: Finding[];
}> = ({ reviews, findings }) => {
  const slmFindings = useMemo(
    () => findings.filter((f) => f.triage_tier === 'slm_resolved'),
    [findings]
  );
  const llmFindings = useMemo(
    () => findings.filter((f) => f.triage_tier === 'llm_escalated'),
    [findings]
  );
  const validationRequired = useMemo(
    () =>
      findings.filter(
        (f) => f.validation_status === 'UNVERIFIED' || !f.evidence_verified
      ),
    [findings]
  );

  const [selectedFinding, setSelectedFinding] = useState<Finding | null>(
    llmFindings[0] ?? findings[0] ?? null
  );
  const [branchMode, setBranchMode] = useState<BranchMode>(
    selectedFinding?.triage_tier === 'slm_resolved' ? 'routine' : 'complex'
  );

  const handleSelectFinding = (f: Finding) => {
    setSelectedFinding(f);
    setBranchMode(f.triage_tier === 'slm_resolved' ? 'routine' : 'complex');
  };

  // Analytics
  const totalSlmCalls = findings.length; // Every finding enters SLM triage first
  const totalLlmCalls = llmFindings.length;
  const escalationPct = totalSlmCalls ? Math.round((totalLlmCalls / totalSlmCalls) * 100) : 0;
  const avgProcSec =
    reviews.length > 0
      ? (reviews.reduce((a, r) => a + r.total_duration_ms, 0) / reviews.length / 1000).toFixed(2)
      : '0.00';
  const estInferenceCost = reviews.reduce((a, r) => a + r.estimated_cost_usd, 0);

  const activeSignals = selectedFinding ? computeSignals(selectedFinding) : [];

  return (
    <div className="space-y-6">
      <SectionHeader
        title="SLM–LLM Routing Architecture"
        subtitle="Interactive visualization of how ReviewPilot routes findings between fast local SLM triage and selective LLM escalation."
        action={
          <div className="inline-flex rounded-lg border border-slate-800 bg-[#0b1120] p-1 text-xs">
            <button
              onClick={() => setBranchMode('routine')}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                branchMode === 'routine'
                  ? 'bg-teal-500/20 text-teal-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Trace Routine Path
            </button>
            <button
              onClick={() => setBranchMode('complex')}
              className={`rounded-md px-3 py-1.5 font-medium transition ${
                branchMode === 'complex'
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Trace Escalation Path
            </button>
          </div>
        }
      />

      {/* Analytics Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Total SLM Calls', value: totalSlmCalls, sub: 'All findings triaged', icon: <Cpu className="h-4 w-4 text-teal-400" /> },
          { label: 'Total LLM Calls', value: totalLlmCalls, sub: 'Selective escalations', icon: <Sparkles className="h-4 w-4 text-cyan-400" /> },
          { label: 'Escalation Percentage', value: `${escalationPct}%`, sub: 'Complex / uncertain share', icon: <GitFork className="h-4 w-4 text-cyan-400" /> },
          { label: 'Avg Processing Time', value: `${avgProcSec}s`, sub: 'End-to-end pipeline', icon: <Activity className="h-4 w-4 text-teal-400" /> },
          { label: 'Est. Inference Cost', value: `$${estInferenceCost.toFixed(4)}`, sub: 'Cumulative tracked runs', icon: <Zap className="h-4 w-4 text-teal-400" /> },
        ].map((stat) => (
          <Card key={stat.label} className="p-4">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>{stat.label}</span>
              {stat.icon}
            </div>
            <div className="mt-2 text-2xl font-bold text-slate-50">{stat.value}</div>
            <div className="mt-1 text-[11px] text-slate-400">{stat.sub}</div>
          </Card>
        ))}
      </div>

      {/* Main Architecture + Explanation Panel */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Animated Architecture Diagram */}
        <Card className="xl:col-span-7 p-6">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-sm font-semibold text-slate-100">Decision Flow Diagram</h2>
            <span className="font-mono text-[11px] text-teal-300">
              Active Trace: {branchMode === 'routine' ? 'ROUTINE → SLM' : 'COMPLEX → LLM'}
            </span>
          </div>

          <div className="flex flex-col items-center">
            {/* Top 3 shared nodes */}
            {[
              { title: 'STATIC ANALYSIS', sub: 'Ruff · Bandit · Radon · Python AST', icon: <ShieldAlert className="h-4 w-4 text-teal-300" /> },
              { title: 'FINDINGS', sub: 'Evidence-anchored rule & AST candidates', icon: <Activity className="h-4 w-4 text-teal-300" /> },
              { title: 'SLM TRIAGE', sub: 'Fast local classification & signal scoring', icon: <Cpu className="h-4 w-4 text-teal-300" /> },
            ].map((node, i) => (
              <React.Fragment key={node.title}>
                <div className="w-full max-w-xs rounded-xl border border-teal-500/40 bg-[#070b14] px-4 py-3 text-center shadow-[0_0_20px_-8px_rgba(20,184,166,0.4)]">
                  <div className="flex items-center justify-center gap-2 text-xs font-bold tracking-wider text-slate-100">
                    {node.icon}
                    {node.title}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{node.sub}</div>
                </div>
                {i < 2 && (
                  <div className="h-5 w-0.5 bg-gradient-to-b from-teal-400 to-cyan-500/40" />
                )}
              </React.Fragment>
            ))}

            {/* Fork connector */}
            <div className="relative h-8 w-full max-w-md flex items-center justify-center">
              <div className="h-4 w-0.5 bg-teal-500/50 absolute top-0" />
              <div className="h-0.5 w-1/2 bg-gradient-to-r from-teal-500/60 to-cyan-500/60 absolute top-4" />
              <div className="h-4 w-0.5 bg-teal-500/60 absolute top-4 left-1/4" />
              <div className="h-4 w-0.5 bg-cyan-500/60 absolute top-4 right-1/4" />
            </div>

            {/* Two branches */}
            <div className="grid grid-cols-2 gap-4 sm:gap-8 w-full max-w-xl">
              {/* Left: Routine -> SLM Handles */}
              <div className="flex flex-col items-center space-y-3">
                <div
                  className={`w-full rounded-xl border px-3 py-2.5 text-center transition-all ${
                    branchMode === 'routine'
                      ? 'border-teal-400 bg-teal-500/15 shadow-[0_0_24px_-6px_rgba(20,184,166,0.45)]'
                      : 'border-slate-800 bg-[#070b14] opacity-60'
                  }`}
                >
                  <div className="text-xs font-bold text-teal-300">ROUTINE CASES</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">Local scope, low risk</div>
                </div>

                <div className={`h-5 w-0.5 ${branchMode === 'routine' ? 'bg-teal-400' : 'bg-slate-800'}`} />

                <div
                  className={`w-full rounded-xl border px-3 py-3 text-center transition-all ${
                    branchMode === 'routine'
                      ? 'border-teal-400 bg-teal-500/15 shadow-[0_0_24px_-6px_rgba(20,184,166,0.45)]'
                      : 'border-slate-800 bg-[#070b14] opacity-60'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-100">SLM HANDLES</div>
                  <div className="text-[10px] text-teal-300 mt-0.5">Zero LLM tokens spent</div>
                </div>
              </div>

              {/* Right: Complex -> LLM Escalation -> Deeper Reasoning -> Test Generation */}
              <div className="flex flex-col items-center space-y-2.5">
                {[
                  { title: 'COMPLEX CASES', sub: 'Uncertain or security-sensitive' },
                  { title: 'LLM ESCALATION', sub: 'Routed to frontier model' },
                  { title: 'DEEPER REASONING', sub: 'Inter-procedural context check' },
                  { title: 'TEST GENERATION', sub: 'Targeted pytest synthesis', icon: <FlaskConical className="h-3.5 w-3.5 text-cyan-300 inline mr-1" /> },
                ].map((step, idx) => (
                  <React.Fragment key={step.title}>
                    <div
                      className={`w-full rounded-xl border px-3 py-2.5 text-center transition-all ${
                        branchMode === 'complex'
                          ? 'border-cyan-400 bg-cyan-500/15 shadow-[0_0_24px_-6px_rgba(6,182,212,0.45)]'
                          : 'border-slate-800 bg-[#070b14] opacity-60'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-100">
                        {step.icon}
                        {step.title}
                      </div>
                      <div className="text-[10px] text-slate-400 mt-0.5">{step.sub}</div>
                    </div>
                    {idx < 3 && (
                      <div
                        className={`h-3.5 w-0.5 ${
                          branchMode === 'complex' ? 'bg-cyan-400' : 'bg-slate-800'
                        }`}
                      />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        </Card>

        {/* Routing Signals + Explanation Panel */}
        <div className="xl:col-span-5 space-y-6">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100 flex items-center">
                Routing Signals
                <InfoTooltip text="Heuristic policy signals evaluated during SLM triage to decide whether a finding should be escalated to an LLM." />
              </h2>
              <span className="text-[10px] font-mono text-slate-400">
                Policy Heuristics
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {activeSignals.map((sig) => (
                <div
                  key={sig.label}
                  className={`rounded-lg border p-2.5 text-xs ${
                    sig.highlight
                      ? 'border-cyan-500/40 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#070b14]'
                  }`}
                >
                  <div className="text-[10px] text-slate-400">{sig.label}</div>
                  <div className="font-mono font-semibold text-slate-100 mt-0.5">{sig.value}</div>
                </div>
              ))}
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-slate-800 bg-slate-900/60 p-3 text-[11px] text-slate-400 leading-relaxed">
              <Info className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
              <span>
                Confidence and uncertainty scores are <strong>engineering policy heuristics</strong>{' '}
                used to prioritize escalation—not scientifically calibrated probabilities.
              </span>
            </div>
          </Card>

          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">Escalation Explanation Panel</h2>
              {selectedFinding && <DataSourcePill source={selectedFinding.data_source} />}
            </div>

            {!selectedFinding ? (
              <p className="text-xs text-slate-400">Select any finding below to inspect its routing rationale.</p>
            ) : (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={selectedFinding.severity} />
                  <TriageBadge tier={selectedFinding.triage_tier} />
                  <span className="font-mono text-slate-400">
                    {selectedFinding.tool}:{selectedFinding.rule_id}
                  </span>
                </div>
                <div className="font-semibold text-slate-100 text-sm">{selectedFinding.title}</div>
                {(selectedFinding.model_used || selectedFinding.routing_basis) && (
                  <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-800 bg-[#070b14] p-2.5 text-[11px] font-mono">
                    <div>
                      <span className="text-slate-500">Model Used: </span>
                      <span className="text-cyan-300">{selectedFinding.model_used || 'n/a'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500">Latency / Tokens: </span>
                      <span className="text-slate-200">
                        {selectedFinding.model_latency_ms != null
                          ? `${selectedFinding.model_latency_ms}ms`
                          : 'n/a'}{' '}
                        ·{' '}
                        {selectedFinding.token_usage != null
                          ? `${selectedFinding.token_usage} tok`
                          : 'n/a'}
                      </span>
                    </div>
                    {selectedFinding.routing_basis && (
                      <div className="col-span-2 text-slate-300 font-sans">
                        <strong className="text-teal-300">Routing Basis:</strong>{' '}
                        {selectedFinding.routing_basis}
                      </div>
                    )}
                  </div>
                )}
                <div className="rounded-lg border border-teal-500/20 bg-teal-500/5 p-3 text-slate-300">
                  <strong className="text-teal-300">SLM Triage Decision:</strong>{' '}
                  {selectedFinding.slm_assessment}
                </div>
                {selectedFinding.llm_escalation_reason ? (
                  <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/5 p-3 text-slate-200 space-y-1.5">
                    <div>
                      <strong className="text-cyan-300">Why Escalated:</strong>{' '}
                      {selectedFinding.llm_escalation_reason}
                    </div>
                    {selectedFinding.llm_deep_analysis && (
                      <div className="text-slate-300 border-t border-slate-800 pt-1.5">
                        <strong className="text-cyan-200">LLM Reasoning:</strong>{' '}
                        {selectedFinding.llm_deep_analysis}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 text-slate-400">
                    Resolved directly by SLM triage; no LLM escalation was required.
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Three Separate Finding Sections */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* 1. Findings handled by SLM */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-teal-300 flex items-center gap-2">
              <Cpu className="h-4 w-4" />
              1. Handled by SLM ({slmFindings.length})
            </h3>
          </div>
          <div className="space-y-2.5">
            {slmFindings.map((f) => (
              <button
                key={f.id}
                onClick={() => handleSelectFinding(f)}
                className={`w-full text-left rounded-xl border p-3 transition ${
                  selectedFinding?.id === f.id
                    ? 'border-teal-400 bg-teal-500/10'
                    : 'border-slate-800 bg-[#070b14] hover:border-teal-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <SeverityBadge severity={f.severity} />
                  <span className="font-mono text-[10px] text-slate-400">
                    {f.tool}:{f.rule_id}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-slate-100 line-clamp-2">
                  {f.title}
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* 2. Findings escalated to LLM */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-cyan-300 flex items-center gap-2">
              <Sparkles className="h-4 w-4" />
              2. Escalated to LLM ({llmFindings.length})
            </h3>
          </div>
          <div className="space-y-2.5">
            {llmFindings.map((f) => (
              <button
                key={f.id}
                onClick={() => handleSelectFinding(f)}
                className={`w-full text-left rounded-xl border p-3 transition ${
                  selectedFinding?.id === f.id
                    ? 'border-cyan-400 bg-cyan-500/10'
                    : 'border-slate-800 bg-[#070b14] hover:border-cyan-500/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <SeverityBadge severity={f.severity} />
                  <span className="font-mono text-[10px] text-slate-400">
                    {f.tool}:{f.rule_id}
                  </span>
                </div>
                <div className="mt-1.5 text-xs font-medium text-slate-100 line-clamp-2">
                  {f.title}
                </div>
              </button>
            ))}
          </div>
        </Card>

        {/* 3. Findings requiring additional validation */}
        <Card className="p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-amber-300 flex items-center gap-2">
              <AlertTriangle className="h-4 w-4" />
              3. Needs Validation ({validationRequired.length})
            </h3>
          </div>
          {validationRequired.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4 text-xs text-slate-400 flex items-center gap-2">
              <Lock className="h-4 w-4 text-teal-400 shrink-0" />
              All current findings have supporting static or test evidence.
            </div>
          ) : (
            <div className="space-y-2.5">
              {validationRequired.map((f) => (
                <button
                  key={f.id}
                  onClick={() => handleSelectFinding(f)}
                  className={`w-full text-left rounded-xl border p-3 transition ${
                    selectedFinding?.id === f.id
                      ? 'border-amber-400 bg-amber-500/10'
                      : 'border-slate-800 bg-[#070b14] hover:border-amber-500/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityBadge severity={f.severity} />
                    <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-amber-300">
                      UNVERIFIED
                    </span>
                  </div>
                  <div className="mt-1.5 text-xs font-medium text-slate-100 line-clamp-2">
                    {f.title}
                  </div>
                </button>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};
