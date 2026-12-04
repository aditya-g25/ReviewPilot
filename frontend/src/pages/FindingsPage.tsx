import React, { useState } from 'react';
import { Filter } from 'lucide-react';
import { AnalyzerTool, Finding, Severity, TriageTier } from '../types/reviewpilot';
import {
  Card,
  DataSourcePill,
  EmptyState,
  InfoTooltip,
  SectionHeader,
  SeverityBadge,
  ToolBadge,
  TriageBadge,
} from '../components/ui/Primitives';
import { PythonCodeBlock } from '../components/ui/PythonCodeBlock';

export const FindingsPage: React.FC<{ findings: Finding[] }> = ({ findings }) => {
  const [tierFilter, setTierFilter] = useState<'all' | TriageTier>('all');
  const [toolFilter, setToolFilter] = useState<'all' | AnalyzerTool>('all');
  const [severityFilter, setSeverityFilter] = useState<'all' | Severity>('all');

  const filtered = findings.filter((f) => {
    if (tierFilter !== 'all' && f.triage_tier !== tierFilter) return false;
    if (toolFilter !== 'all' && f.tool !== toolFilter) return false;
    if (severityFilter !== 'all' && f.severity !== severityFilter) return false;
    return true;
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Findings"
        subtitle="Static analysis evidence from Ruff, Bandit, Radon, and Python AST, triaged by SLM and selectively escalated to LLM."
      />

      <Card className="p-4 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5 text-xs text-slate-400 mr-2">
          <Filter className="h-3.5 w-3.5" /> Filters:
        </div>

        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value as 'all' | TriageTier)}
          className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-1.5 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
        >
          <option value="all">All Triage Tiers</option>
          <option value="slm_resolved">SLM Resolved</option>
          <option value="llm_escalated">LLM Escalated</option>
        </select>

        <select
          value={toolFilter}
          onChange={(e) => setToolFilter(e.target.value as 'all' | AnalyzerTool)}
          className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-1.5 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
        >
          <option value="all">All Analyzers</option>
          <option value="ruff">Ruff</option>
          <option value="bandit">Bandit</option>
          <option value="radon">Radon</option>
          <option value="python_ast">Python AST</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value as 'all' | Severity)}
          className="rounded-lg border border-slate-800 bg-[#060913] px-3 py-1.5 text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
        >
          <option value="all">All Severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>
      </Card>

      <div className="space-y-4">
        {filtered.length === 0 ? (
          <EmptyState
            title="No findings match these filters"
            description="Adjust the triage tier, static analyzer, or severity filter to view detected findings."
            action={
              <button
                onClick={() => {
                  setTierFilter('all');
                  setToolFilter('all');
                  setSeverityFilter('all');
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-slate-200 hover:border-teal-500/50 transition"
              >
                Reset Filters
              </button>
            }
          />
        ) : (
          filtered.map((f) => (
            <Card key={f.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <SeverityBadge severity={f.severity} />
                  <TriageBadge tier={f.triage_tier} />
                  <ToolBadge tool={`${f.tool}:${f.rule_id}`} />
                  <span className="font-mono text-[11px] text-slate-400 inline-flex items-center">
                    conf {f.confidence.toFixed(2)}
                    <InfoTooltip text="Heuristic policy confidence used to decide SLM resolution vs LLM escalation." />
                  </span>
                </div>
                <DataSourcePill source={f.data_source} />
              </div>

              <div>
                <h3 className="text-sm font-semibold text-slate-100">{f.title}</h3>
                <p className="text-xs text-slate-400 mt-1">{f.description}</p>
                <div className="font-mono text-[11px] text-cyan-300 mt-1">
                  {f.file_path}:{f.line_start}-{f.line_end} · {f.function_name}()
                </div>
              </div>

              <PythonCodeBlock code={f.code_snippet} showLineNumbers={false} />

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-lg border border-teal-500/20 bg-teal-500/5 p-3 text-xs text-slate-300">
                  <div className="font-semibold text-teal-300 mb-1">SLM Triage Assessment</div>
                  {f.slm_assessment}
                </div>
                {f.llm_deep_analysis && (
                  <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/5 p-3 text-xs text-slate-200">
                    <div className="font-semibold text-cyan-300 mb-1">Selective LLM Analysis</div>
                    {f.llm_deep_analysis}
                  </div>
                )}
              </div>
            </Card>
          ))
        )}
      </div>
    </div>
  );
};
