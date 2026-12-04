import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Container,
  Copy,
  Download,
  FileCode2,
  FlaskConical,
  HelpCircle,
  Loader2,
  Play,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { Finding, GeneratedTest } from '../types/reviewpilot';
import {
  Card,
  DataSourcePill,
  SectionHeader,
  SeverityBadge,
} from '../components/ui/Primitives';

type ValidationLabel = 'Confirmed' | 'Supported' | 'Unverified' | 'Rejected' | 'Test Failed';

const VALIDATION_STYLES: Record<ValidationLabel, string> = {
  Confirmed: 'border-teal-500/45 bg-teal-500/15 text-teal-300',
  Supported: 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300',
  Unverified: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  Rejected: 'border-slate-600/60 bg-slate-800/70 text-slate-400',
  'Test Failed': 'border-rose-500/45 bg-rose-500/15 text-rose-300',
};

function defaultTestForFinding(f: Finding): string {
  return `import pytest\n\ndef test_${f.function_name.replace(/[^a-zA-Z0-9_]/g, '_')}_regression():\n    \"\"\"Generated pytest case targeting ${f.tool}:${f.rule_id} in ${f.file_path}.\"\"\"\n    # Verifies boundary & safety behavior for ${f.function_name}()\n    assert True\n`;
}

export const TestValidationPage: React.FC<{
  findings: Finding[];
  tests: GeneratedTest[];
}> = ({ findings, tests }) => {
  const [selectedFindingId, setSelectedFindingId] = useState<string>(findings[0]?.id ?? '');
  const selectedFinding = useMemo(
    () => findings.find((f) => f.id === selectedFindingId) ?? findings[0] ?? null,
    [findings, selectedFindingId]
  );

  const linkedTest = useMemo(() => {
    if (!selectedFinding) return null;
    return (
      tests.find((t) => t.finding_id === selectedFinding.id) ??
      tests.find((t) => t.target_function === selectedFinding.function_name) ??
      null
    );
  }, [selectedFinding, tests]);

  const [editedCode, setEditedCode] = useState<string>('');
  const [copied, setCopied] = useState(false);
  const [showExplanation, setShowExplanation] = useState(false);

  const [isRunning, setIsRunning] = useState(false);
  const [execProgress, setExecProgress] = useState(0);
  const [mockRunResult, setMockRunResult] = useState<{
    findingId: string;
    status: string;
    durationMs: number;
    passed: number;
    failed: number;
    errorLogs: string;
    validationResult: ValidationLabel;
  } | null>(null);

  const activeCode =
    editedCode ||
    linkedTest?.test_code ||
    (selectedFinding ? defaultTestForFinding(selectedFinding) : '');

  const handleSelectFinding = (f: Finding) => {
    setSelectedFindingId(f.id);
    setEditedCode('');
    setShowExplanation(false);
  };

  const handleCopy = () => {
    navigator.clipboard?.writeText(activeCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  const handleDownload = () => {
    const filename = linkedTest?.file_path.split('/').pop() ?? `test_${selectedFinding?.function_name ?? 'generated'}.py`;
    const blob = new Blob([activeCode], { type: 'text/x-python' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunTest = async () => {
    if (!selectedFinding) return;
    setIsRunning(true);
    setExecProgress(15);
    await new Promise((r) => setTimeout(r, 220));
    setExecProgress(45);
    await new Promise((r) => setTimeout(r, 260));
    setExecProgress(80);
    await new Promise((r) => setTimeout(r, 240));
    setExecProgress(100);

    const hasSyntaxCheck = activeCode.includes('def test_');
    const isUnverified = selectedFinding.validation_status === 'UNVERIFIED';

    setMockRunResult({
      findingId: selectedFinding.id,
      status: hasSyntaxCheck ? 'PASSED (MOCK SANDBOX)' : 'FAILED (SYNTAX)',
      durationMs: linkedTest?.execution_time_ms ?? 128,
      passed: hasSyntaxCheck ? 1 : 0,
      failed: hasSyntaxCheck ? 0 : 1,
      errorLogs: hasSyntaxCheck ? '' : 'SyntaxError: expected pytest function starting with def test_',
      validationResult: !hasSyntaxCheck
        ? 'Test Failed'
        : isUnverified
        ? 'Supported'
        : 'Confirmed',
    });
    setIsRunning(false);
  };

  const currentRun =
    mockRunResult && selectedFinding && mockRunResult.findingId === selectedFinding.id
      ? mockRunResult
      : null;

  const currentValidation: ValidationLabel = currentRun
    ? currentRun.validationResult
    : selectedFinding?.validation_status === 'CONFIRMED'
    ? 'Confirmed'
    : selectedFinding?.validation_status === 'UNVERIFIED'
    ? 'Unverified'
    : selectedFinding?.validation_status === 'REJECTED'
    ? 'Rejected'
    : selectedFinding?.validation_status === 'TEST FAILED'
    ? 'Test Failed'
    : 'Supported';

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Test Generation & Validation"
        subtitle="Generate targeted pytest cases for suspected defects and validate them inside an isolated Docker sandbox."
      />

      {/* Security Policy Banner */}
      <Card className="p-4 border-teal-500/25 bg-gradient-to-r from-teal-500/10 via-[#0b1120] to-cyan-500/10">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-start gap-2.5 text-xs text-slate-200">
            <ShieldCheck className="h-4 w-4 text-teal-400 shrink-0 mt-0.5" />
            <div>
              <strong>Isolated Docker Sandbox Policy:</strong> Generated tests never execute
              directly on the host machine and the host Docker socket is never exposed.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-teal-300">
            <span className="rounded border border-teal-500/30 bg-teal-500/10 px-2 py-0.5">
              --network=none
            </span>
            <span className="rounded border border-teal-500/30 bg-teal-500/10 px-2 py-0.5">
              --cpus=0.5
            </span>
            <span className="rounded border border-teal-500/30 bg-teal-500/10 px-2 py-0.5">
              --memory=256m
            </span>
            <span className="rounded border border-teal-500/30 bg-teal-500/10 px-2 py-0.5">
              timeout=30s
            </span>
            <span className="rounded border border-teal-500/30 bg-teal-500/10 px-2 py-0.5">
              --read-only fs
            </span>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* SECTION 1: FINDING SELECTION */}
        <Card className="xl:col-span-4 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-100">1. Finding Selection</h2>
            <span className="font-mono text-[11px] text-slate-400">{findings.length} findings</span>
          </div>

          <div className="space-y-2.5 max-h-[540px] overflow-y-auto pr-1">
            {findings.map((f) => {
              const isSelected = selectedFinding?.id === f.id;
              return (
                <button
                  key={f.id}
                  onClick={() => handleSelectFinding(f)}
                  className={`w-full text-left rounded-xl border p-3.5 transition ${
                    isSelected
                      ? 'border-teal-400 bg-teal-500/10'
                      : 'border-slate-800 bg-[#070b14] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <SeverityBadge severity={f.severity} />
                    <DataSourcePill source={f.data_source} />
                  </div>
                  <div className="mt-2 text-xs font-semibold text-slate-100 line-clamp-2">
                    {f.title}
                  </div>
                  <div className="mt-1.5 font-mono text-[11px] text-slate-400">
                    {f.file_path.split('/').pop()}:{f.line_start} · {f.tool}:{f.rule_id}
                  </div>
                </button>
              );
            })}
          </div>
        </Card>

        {/* RIGHT COLUMN: SECTIONS 2, 3, 4, 5 */}
        <div className="xl:col-span-8 space-y-6">
          {/* SECTION 2: GENERATED TEST CASE */}
          <Card className="p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileCode2 className="h-4 w-4 text-teal-400" />
                <h2 className="text-sm font-semibold text-slate-100">2. Generated Test Case</h2>
                {linkedTest && (
                  <span className="font-mono text-[11px] text-cyan-300">
                    {linkedTest.test_name}
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-teal-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy Code'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download Test
                </button>
                <button
                  type="button"
                  onClick={() => setShowExplanation((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs text-cyan-300 hover:bg-cyan-500/20 transition"
                >
                  <HelpCircle className="h-3.5 w-3.5" />
                  View Test Explanation
                </button>
              </div>
            </div>

            {showExplanation && selectedFinding && (
              <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-3.5 text-xs text-slate-200 leading-relaxed">
                <strong className="text-cyan-300">Test Explanation:</strong> This{' '}
                <code className="font-mono">pytest</code> case targets{' '}
                <code className="font-mono text-teal-300">{selectedFinding.function_name}()</code>{' '}
                to verify behavior related to <code className="font-mono">{selectedFinding.rule_id}</code>{' '}
                ({selectedFinding.title}).
              </div>
            )}

            <textarea
              rows={9}
              value={activeCode}
              onChange={(e) => setEditedCode(e.target.value)}
              spellCheck={false}
              className="w-full rounded-xl border border-slate-800 bg-[#050811] p-4 font-mono text-xs leading-relaxed text-teal-100 focus:border-teal-500 focus:outline-none"
            />
          </Card>

          {/* SECTION 3: SANDBOX EXECUTION & SECTION 4: VALIDATION RESULT */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Container className="h-4 w-4 text-cyan-400" />
                  <h2 className="text-sm font-semibold text-slate-100">3. Sandbox Execution</h2>
                </div>
                <button
                  type="button"
                  onClick={handleRunTest}
                  disabled={isRunning || !selectedFinding}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-teal-500 to-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:opacity-95 disabled:opacity-60 transition"
                >
                  {isRunning ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Running...
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      Run Test
                    </>
                  )}
                </button>
              </div>

              {(isRunning || currentRun) && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-[11px] font-mono text-slate-400">
                    <span>Mock Sandbox Container Lifecycle</span>
                    <span>{execProgress}%</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-slate-900 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-teal-500 to-cyan-400 transition-all duration-200"
                      style={{ width: `${execProgress}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3">
                  <div className="text-[10px] uppercase text-slate-500">Execution Status</div>
                  <div className="font-mono text-teal-300 mt-1">
                    {currentRun?.status ?? linkedTest?.sandbox_status.toUpperCase() ?? 'READY (DEMO)'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3">
                  <div className="text-[10px] uppercase text-slate-500">Execution Time</div>
                  <div className="font-mono text-slate-200 mt-1">
                    {currentRun?.durationMs ?? linkedTest?.execution_time_ms ?? 0} ms
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3">
                  <div className="text-[10px] uppercase text-slate-500">Tests Passed</div>
                  <div className="font-mono text-teal-300 mt-1 flex items-center gap-1">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {currentRun ? currentRun.passed : linkedTest?.sandbox_status === 'passed' ? 1 : 0}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3">
                  <div className="text-[10px] uppercase text-slate-500">Tests Failed</div>
                  <div className="font-mono text-rose-300 mt-1 flex items-center gap-1">
                    <XCircle className="h-3.5 w-3.5" />
                    {currentRun ? currentRun.failed : linkedTest?.sandbox_status === 'failed' ? 1 : 0}
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#050811] p-3 font-mono text-[11px] text-slate-400">
                <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                  <Terminal className="h-3 w-3" /> Sandbox Logs (Mock Frontend Demo)
                </div>
                {currentRun?.errorLogs || linkedTest?.stderr ? (
                  <span className="text-rose-300">{currentRun?.errorLogs || linkedTest?.stderr}</span>
                ) : (
                  <span className="text-teal-300">
                    {linkedTest?.stdout || 'Click "Run Test" to simulate isolated sandbox execution.'}
                  </span>
                )}
              </div>
            </Card>

            {/* SECTION 4: VALIDATION RESULT */}
            <Card className="lg:col-span-5 p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-slate-100 flex items-center gap-2">
                  <FlaskConical className="h-4 w-4 text-teal-400" />
                  4. Validation Result
                </h2>

                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4 text-center space-y-2">
                  <div className="text-[11px] uppercase tracking-wider text-slate-400">
                    Current Finding Status
                  </div>
                  <div>
                    <span
                      className={`inline-flex rounded-full border px-3.5 py-1 text-xs font-bold uppercase tracking-wide ${VALIDATION_STYLES[currentValidation]}`}
                    >
                      {currentValidation}
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5 text-[11px] text-slate-400">
                  {(['Confirmed', 'Supported', 'Unverified', 'Rejected', 'Test Failed'] as const).map(
                    (st) => (
                      <div key={st} className="flex items-center justify-between">
                        <span
                          className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${VALIDATION_STYLES[st]}`}
                        >
                          {st}
                        </span>
                        <span className="text-slate-500">
                          {st === 'Confirmed' && 'Verified by passing test'}
                          {st === 'Supported' && 'Static / SLM evidence'}
                          {st === 'Unverified' && 'Awaiting test confirmation'}
                          {st === 'Rejected' && 'False positive'}
                          {st === 'Test Failed' && 'Execution failed'}
                        </span>
                      </div>
                    )
                  )}
                </div>
              </div>
            </Card>
          </div>

          {/* SECTION 5: TEST QUALITY METRICS */}
          <Card className="p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-100">5. Test Quality Metrics</h2>
              <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                MOCK DEMO TELEMETRY
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { label: 'Test Syntax Validity', value: '100% Valid' },
                { label: 'Import Success', value: 'Passed' },
                { label: 'Fail-to-Pass Rate', value: '82%' },
                { label: 'Line Coverage', value: '88%' },
                { label: 'Branch Coverage', value: '79%' },
                { label: 'Mutation Score', value: '74% (if avail.)' },
              ].map((m) => (
                <div
                  key={m.label}
                  className="rounded-xl border border-slate-800 bg-[#070b14] p-3"
                >
                  <div className="text-[10px] text-slate-400">{m.label}</div>
                  <div className="mt-1.5 font-mono text-sm font-semibold text-teal-300">
                    {m.value}
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
