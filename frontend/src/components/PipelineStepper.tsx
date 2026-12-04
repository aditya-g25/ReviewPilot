import React from 'react';
import {
  CheckCircle2,
  CircleDashed,
  Clock,
  Cpu,
  FileCode2,
  FlaskConical,
  GitPullRequest,
  ShieldAlert,
  Sparkles,
  FileText,
  Container,
} from 'lucide-react';
import { PipelineStage } from '../types/reviewpilot';

const STAGE_ICONS: Record<string, React.ReactNode> = {
  repo_ingestion: <GitPullRequest className="h-4 w-4" />,
  pr_ingestion: <GitPullRequest className="h-4 w-4" />,
  ast_extraction: <FileCode2 className="h-4 w-4" />,
  static_analysis: <ShieldAlert className="h-4 w-4" />,
  slm_triage: <Cpu className="h-4 w-4" />,
  llm_escalation: <Sparkles className="h-4 w-4" />,
  test_generation: <FlaskConical className="h-4 w-4" />,
  sandbox_validation: <Container className="h-4 w-4" />,
  report_generation: <FileText className="h-4 w-4" />,
  final_report: <FileText className="h-4 w-4" />,
};

export const PipelineStepper: React.FC<{
  stages: PipelineStage[];
  compact?: boolean;
}> = ({ stages, compact = false }) => {
  return (
    <div
      className={`grid gap-3 ${
        compact
          ? 'grid-cols-1 md:grid-cols-2 xl:grid-cols-4'
          : 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4'
      }`}
    >
      {stages.map((stage, idx) => {
        const isDone = stage.status === 'completed';
        const isRunning = stage.status === 'running';
        const isSkipped = stage.status === 'skipped';

        return (
          <div
            key={stage.id}
            className={`relative rounded-xl border p-3.5 transition-all duration-200 ${
              isDone
                ? 'border-teal-500/30 bg-gradient-to-b from-teal-500/10 to-[#0b1120]'
                : isRunning
                ? 'border-cyan-400/50 bg-cyan-500/10 shadow-[0_0_20px_-6px_rgba(6,182,212,0.35)]'
                : isSkipped
                ? 'border-slate-800/70 bg-slate-900/40 opacity-70'
                : 'border-slate-800/80 bg-[#0b1120]/70'
            }`}
          >
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2">
                <div
                  className={`flex h-7 w-7 items-center justify-center rounded-lg border ${
                    isDone
                      ? 'border-teal-500/40 bg-teal-500/15 text-teal-300'
                      : isRunning
                      ? 'border-cyan-400/50 bg-cyan-500/20 text-cyan-300'
                      : 'border-slate-700 bg-slate-800/70 text-slate-400'
                  }`}
                >
                  {STAGE_ICONS[stage.id] ?? <FileCode2 className="h-4 w-4" />}
                </div>
                <span className="text-[11px] font-mono text-slate-500">0{idx + 1}</span>
              </div>

              {isDone ? (
                <CheckCircle2 className="h-4 w-4 text-teal-400 shrink-0" />
              ) : isRunning ? (
                <Clock className="h-4 w-4 text-cyan-400 animate-spin shrink-0" />
              ) : (
                <CircleDashed className="h-4 w-4 text-slate-600 shrink-0" />
              )}
            </div>

            <div className="text-xs font-semibold text-slate-100 leading-snug">{stage.name}</div>
            <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
              {stage.summary || stage.description}
            </p>
            <div className="mt-2.5 h-1 w-full rounded-full bg-slate-900 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  isDone
                    ? 'w-full bg-teal-400'
                    : isRunning
                    ? 'w-2/3 bg-cyan-400 animate-pulse'
                    : isSkipped
                    ? 'w-full bg-slate-700'
                    : 'w-0'
                }`}
              />
            </div>
            {typeof stage.duration_ms === 'number' && stage.duration_ms > 0 && (
              <div className="mt-1.5 text-[10px] font-mono text-slate-500">{stage.duration_ms} ms</div>
            )}
          </div>
        );
      })}
    </div>
  );
};
