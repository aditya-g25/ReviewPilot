import React from 'react';
import { HelpCircle, Inbox, X } from 'lucide-react';
import { DataSource, Severity, TriageTier } from '../../types/reviewpilot';

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div
    className={`rounded-xl border border-slate-800/80 bg-[#0b1120]/90 backdrop-blur-sm shadow-[0_1px_0_0_rgba(255,255,255,0.03)_inset] ${className}`}
  >
    {children}
  </div>
);

export const SectionHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between mb-6">
    <div>
      <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-50">{title}</h1>
      {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
    </div>
    {action && <div className="flex items-center gap-2 shrink-0">{action}</div>}
  </div>
);

export const DataSourcePill: React.FC<{ source: DataSource }> = ({ source }) => {
  if (source === 'live') {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-500/40 bg-teal-500/10 px-2.5 py-0.5 text-[11px] font-medium text-teal-300">
        <span className="h-1.5 w-1.5 rounded-full bg-teal-400" />
        LIVE ANALYSIS
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-medium text-amber-300">
      <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
      SAMPLE DEMO
    </span>
  );
};

export const SeverityBadge: React.FC<{ severity: Severity }> = ({ severity }) => {
  const styles: Record<Severity, string> = {
    critical: 'border-rose-500/40 bg-rose-500/15 text-rose-300',
    high: 'border-orange-500/40 bg-orange-500/15 text-orange-300',
    medium: 'border-amber-500/35 bg-amber-500/10 text-amber-300',
    low: 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300',
    info: 'border-slate-600/50 bg-slate-800/60 text-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wider ${styles[severity]}`}
    >
      {severity}
    </span>
  );
};

export const TriageBadge: React.FC<{ tier: TriageTier }> = ({ tier }) => {
  if (tier === 'llm_escalated') {
    return (
      <span className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2 py-0.5 text-[11px] font-medium text-cyan-300">
        LLM Escalated
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-md border border-teal-500/35 bg-teal-500/10 px-2 py-0.5 text-[11px] font-medium text-teal-300">
      SLM Resolved
    </span>
  );
};

export const ToolBadge: React.FC<{ tool: string }> = ({ tool }) => (
  <span className="inline-flex items-center rounded-md border border-slate-700/80 bg-slate-900/90 px-2 py-0.5 font-mono text-[11px] text-slate-300">
    {tool}
  </span>
);

export const InfoTooltip: React.FC<{ text: string }> = ({ text }) => (
  <span className="relative group inline-flex items-center ml-1 align-middle">
    <HelpCircle className="h-3.5 w-3.5 text-slate-500 hover:text-teal-300 cursor-help transition" />
    <span className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-150 absolute bottom-full left-1/2 -translate-x-1/2 mb-2 w-56 rounded-lg border border-slate-700 bg-[#050811] px-2.5 py-2 text-[11px] font-normal text-slate-200 shadow-xl z-50 leading-relaxed">
      {text}
    </span>
  </span>
);

export const EmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-800 bg-[#070b14]/70 px-6 py-12 text-center">
    <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-800 bg-slate-900 text-slate-400 mb-3">
      <Inbox className="h-5 w-5" />
    </div>
    <div className="text-sm font-semibold text-slate-200">{title}</div>
    <p className="mt-1 max-w-md text-xs text-slate-400 leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const ConfirmModal: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, description, confirmLabel = 'Confirm', onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0b1120] p-6 shadow-2xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-100">{title}</h3>
          <button
            onClick={onCancel}
            className="rounded-lg p-1 text-slate-400 hover:text-slate-100"
            aria-label="Close modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="text-xs text-slate-400 leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:opacity-95 transition"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};
