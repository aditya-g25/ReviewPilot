import React, { useState } from 'react';
import { RotateCcw, Save, ShieldCheck, Check } from 'lucide-react';
import { SettingsConfig } from '../types/reviewpilot';
import { DEFAULT_SETTINGS } from '../data/demoData';
import { Card, ConfirmModal, SectionHeader } from '../components/ui/Primitives';

export const SettingsPage: React.FC<{
  settings: SettingsConfig;
  backendConnected: boolean;
  onSave: (updated: SettingsConfig) => Promise<void>;
}> = ({ settings, backendConnected, onSave }) => {
  const [form, setForm] = useState<SettingsConfig>(settings);
  const [saved, setSaved] = useState(false);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSave(form);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Settings"
        subtitle="Configure SLM/LLM routing thresholds, Python static analyzers, Docker sandbox isolation, and safety guardrails."
      />

      <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl">
        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Hybrid Model Routing</h2>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">SLM Triage Model</label>
              <input
                type="text"
                value={form.slm_model}
                onChange={(e) => setForm({ ...form, slm_model: e.target.value })}
                className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">LLM Escalation Model</label>
              <input
                type="text"
                value={form.llm_model}
                onChange={(e) => setForm({ ...form, llm_model: e.target.value })}
                className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                LLM Escalation Confidence Threshold ({form.escalation_confidence_threshold.toFixed(2)})
              </label>
              <input
                type="range"
                min={0.3}
                max={0.95}
                step={0.01}
                value={form.escalation_confidence_threshold}
                onChange={(e) =>
                  setForm({ ...form, escalation_confidence_threshold: Number(e.target.value) })
                }
                className="w-full accent-teal-500"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">
                Max Cyclomatic Complexity (Radon)
              </label>
              <input
                type="number"
                min={1}
                max={40}
                value={form.max_cyclomatic_complexity}
                onChange={(e) =>
                  setForm({ ...form, max_cyclomatic_complexity: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </Card>

        <Card className="p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-100">Docker Sandbox & Analyzers</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ['enable_ruff', 'Ruff'],
                ['enable_bandit', 'Bandit'],
                ['enable_radon', 'Radon'],
                ['enable_python_ast', 'Python AST'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#070b14] p-3 text-xs text-slate-200 cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={form[key]}
                  onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
                  className="rounded border-slate-700 bg-slate-900 text-teal-500"
                />
                {label}
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs text-slate-400 mb-1">Sandbox Container Image</label>
              <input
                type="text"
                value={form.docker_image}
                onChange={(e) => setForm({ ...form, docker_image: e.target.value })}
                className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs text-slate-400 mb-1">Timeout (seconds)</label>
              <input
                type="number"
                min={5}
                max={120}
                value={form.docker_timeout_seconds}
                onChange={(e) =>
                  setForm({ ...form, docker_timeout_seconds: Number(e.target.value) })
                }
                className="w-full rounded-lg border border-slate-800 bg-[#060913] px-3 py-2 font-mono text-xs text-slate-200 focus:border-teal-500 focus:outline-none"
              />
            </div>
          </div>
        </Card>

        <Card className="p-5 border-teal-500/25 bg-teal-500/5">
          <div className="flex items-start gap-3">
            <ShieldCheck className="h-5 w-5 text-teal-400 shrink-0 mt-0.5" />
            <div className="space-y-1 text-xs text-slate-300">
              <div className="font-semibold text-teal-200">
                Governance Guardrails (Locked)
              </div>
              <p>
                Autonomous PR merging and automatic source-code modification are permanently
                disabled. ReviewPilot AI generates evidence-backed reports and executable pytest
                cases for human review only.
              </p>
            </div>
          </div>
        </Card>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-slate-500">
            {backendConnected
              ? 'Changes persist to FastAPI SQLite backend.'
              : 'Changes apply to local session (backend offline).'}
          </span>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmResetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Defaults
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:opacity-95 transition"
            >
              {saved ? <Check className="h-4 w-4" /> : <Save className="h-4 w-4" />}
              {saved ? 'Saved' : 'Save Configuration'}
            </button>
          </div>
        </div>
      </form>

      <ConfirmModal
        open={confirmResetOpen}
        title="Reset Configuration to Defaults?"
        description="This will restore the default SLM/LLM routing models, confidence threshold, and Docker sandbox settings."
        confirmLabel="Reset Defaults"
        onConfirm={async () => {
          setForm(DEFAULT_SETTINGS);
          await onSave(DEFAULT_SETTINGS);
          setConfirmResetOpen(false);
        }}
        onCancel={() => setConfirmResetOpen(false)}
      />
    </div>
  );
};
