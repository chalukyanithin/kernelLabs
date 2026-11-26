import {
  AlertTriangle,
  CheckCircle2,
  CheckSquare,
  TerminalSquare,
  Workflow,
  XCircle,
} from 'lucide-react'
import { PreviewTerminal } from '../../components/terminal/PreviewTerminal'
import { ZombieProcessTreeSim } from '../../components/visualizations/ZombieProcessTreeSim'
import type { ExecutionOutcome, ExecutionSession } from '../../types/execution'
import type { Problem } from '../../types/problem'
import type { BottomPanelTab } from '../../types/workspace'

interface BottomDiagnosticsPaneProps {
  problem: Problem
  activeTab: BottomPanelTab
  onTabChange: (tab: BottomPanelTab) => void
  lastOutcome: ExecutionOutcome | null
  session: ExecutionSession | null
}

export function BottomDiagnosticsPane({
  problem,
  activeTab,
  onTabChange,
  lastOutcome,
  session,
}: BottomDiagnosticsPaneProps) {
  const isAvailableProblem = problem.availability === 'available'

  const tabClass = (tab: BottomPanelTab) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors ${
      activeTab === tab
        ? 'border-emerald-500 text-[var(--ka-text)]'
        : 'border-transparent text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
    }`

  const renderCheckResult = (checkId: string) =>
    lastOutcome?.checkResults?.find((r) => r.checkId === checkId)

  return (
    <div className="flex h-full flex-col bg-[var(--ka-surface)]">
      <div className="flex items-center justify-between border-b border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2">
        <div className="flex items-center">
          <button type="button" onClick={() => onTabChange('terminal')} className={tabClass('terminal')}>
            <TerminalSquare className="h-3.5 w-3.5" />
            <span>Terminal</span>
          </button>
          <button type="button" onClick={() => onTabChange('output')} className={tabClass('output')}>
            <span>Output</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('test-cases')}
            className={tabClass('test-cases')}
          >
            <CheckSquare className="h-3.5 w-3.5" />
            <span>Test Cases ({problem.validationSpec.checks.length})</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('visualization')}
            className={tabClass('visualization')}
          >
            <Workflow className="h-3.5 w-3.5" />
            <span>Visualization</span>
          </button>
        </div>

        {session?.environmentLabel && (
          <span className="hidden truncate px-2 font-mono text-[10px] text-[var(--ka-text-subtle)] xl:inline">
            {session.environmentLabel}
          </span>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'terminal' && (
          <PreviewTerminal
            problemSlug={problem.slug}
            session={session}
            isAvailableProblem={isAvailableProblem}
          />
        )}

        {activeTab === 'output' && (
          <div className="h-full overflow-y-auto p-3 text-xs space-y-3">
            {!lastOutcome ? (
              <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 text-[var(--ka-text-muted)]">
                Click <strong>Run</strong> to compile and execute your code, or{' '}
                <strong>Submit</strong> to run automated server-side validation checks.
              </div>
            ) : !lastOutcome.available ||
              lastOutcome.status === 'internal_error' ||
              lastOutcome.status === 'infrastructure_error' ||
              lastOutcome.status === 'session_expired' ||
              lastOutcome.status === 'validation_unavailable' ? (
              <div className="flex items-start gap-2.5 rounded border border-amber-500/40 bg-amber-500/10 p-3 text-amber-400">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <div className="space-y-1">
                  <div className="font-semibold">
                    {lastOutcome.status === 'infrastructure_error' ||
                    lastOutcome.status === 'internal_error'
                      ? 'Infrastructure / Execution Error'
                      : lastOutcome.status === 'session_expired'
                        ? 'Session Expired'
                        : lastOutcome.status === 'validation_unavailable'
                          ? 'Validation Unavailable'
                          : 'Execution Service Not Connected'}
                  </div>
                  <p className="text-[var(--ka-text-muted)]">{lastOutcome.message}</p>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {/* Summary Banner */}
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 rounded border p-2.5 ${
                    lastOutcome.status === 'completed' && lastOutcome.validationPassed !== false
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                      : 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                  }`}
                >
                  <div className="flex items-center gap-2 font-medium">
                    {lastOutcome.status === 'completed' && lastOutcome.validationPassed !== false ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0" />
                    ) : (
                      <XCircle className="h-4 w-4 shrink-0" />
                    )}
                    <span>{lastOutcome.message}</span>
                  </div>
                  <div className="flex items-center gap-3 font-mono text-[11px]">
                    <span>status: {lastOutcome.status}</span>
                    {lastOutcome.exitCode !== null && <span>exit: {lastOutcome.exitCode}</span>}
                    {lastOutcome.durationMs !== null && (
                      <span>{lastOutcome.durationMs}ms</span>
                    )}
                  </div>
                </div>

                {/* Compiler Diagnostics */}
                {(lastOutcome.compilerStderr || lastOutcome.compilerStdout) && (
                  <div className="space-y-1">
                    <div className="font-mono text-[11px] font-semibold text-[var(--ka-text-muted)]">
                      Compiler Output (GCC)
                    </div>
                    <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-code-bg)] p-2.5 font-mono text-[11px] text-rose-400">
                      {lastOutcome.compilerStderr || lastOutcome.compilerStdout}
                    </pre>
                  </div>
                )}

                {/* Runtime Stdout */}
                <div className="space-y-1">
                  <div className="font-mono text-[11px] font-semibold text-[var(--ka-text-muted)]">
                    Stdout
                  </div>
                  <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[#0b0d10] p-2.5 font-mono text-[11px] text-neutral-200">
                    {lastOutcome.stdout || '(empty)'}
                  </pre>
                </div>

                {/* Runtime Stderr */}
                {lastOutcome.stderr && (
                  <div className="space-y-1">
                    <div className="font-mono text-[11px] font-semibold text-rose-400">Stderr</div>
                    <pre className="overflow-x-auto rounded border border-rose-500/30 bg-[#0b0d10] p-2.5 font-mono text-[11px] text-rose-300">
                      {lastOutcome.stderr}
                    </pre>
                  </div>
                )}

                {/* Validation Check Summary */}
                {lastOutcome.checkResults && lastOutcome.checkResults.length > 0 && (
                  <div className="space-y-1.5">
                    <div className="font-mono text-[11px] font-semibold text-[var(--ka-text-muted)]">
                      Validation Results
                    </div>
                    {lastOutcome.checkResults.map((res) => (
                      <div
                        key={res.checkId}
                        className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium text-[var(--ka-text)]">{res.label}</span>
                          <span
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                              res.status === 'passed'
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                                : res.status === 'failed'
                                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                                  : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                            }`}
                          >
                            {res.status}
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--ka-text-muted)]">{res.message}</p>
                        <div className="grid gap-1 font-mono text-[10px] text-[var(--ka-text-subtle)] sm:grid-cols-2">
                          <div>Expected: {res.expected}</div>
                          <div>Actual: {res.actual}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {activeTab === 'test-cases' && (
          <div className="h-full overflow-y-auto p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between font-mono text-[11px] text-[var(--ka-text-subtle)]">
              <span>Entrypoint: {problem.validationSpec.entrypoint}</span>
              <span>Timeout: {problem.validationSpec.timeoutMs}ms</span>
            </div>

            {lastOutcome?.checkResults && lastOutcome.checkResults.length > 0
              ? lastOutcome.checkResults.map((res) => (
                  <div
                    key={res.checkId}
                    className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-[var(--ka-text)]">{res.label}</span>
                      <span
                        className={`rounded border px-1.5 py-0.5 font-mono text-[10px] uppercase ${
                          res.status === 'passed'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-400'
                            : res.status === 'failed'
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                        }`}
                      >
                        {res.status}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--ka-text-muted)]">{res.message}</p>
                    <div className="font-mono text-[10px] text-[var(--ka-text-subtle)]">
                      Expected: {res.expected} | Actual: {res.actual}
                    </div>
                  </div>
                ))
              : problem.validationSpec.checks.map((check) => {
                  const res = renderCheckResult(check.id)
                  return (
                    <div
                      key={check.id}
                      className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium text-[var(--ka-text)]">{check.label}</span>
                        <span className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ka-text-subtle)]">
                          {res ? res.status : check.kind}
                        </span>
                      </div>
                      <p className="text-[11px] text-[var(--ka-text-muted)]">{check.description}</p>
                    </div>
                  )
                })}
          </div>
        )}

        {activeTab === 'visualization' && (
          <>
            {problem.hasInteractiveVisualization === 'zombie-process-tree' ? (
              <ZombieProcessTreeSim />
            ) : (
              <div className="flex h-full items-center justify-center p-4 text-center text-xs text-[var(--ka-text-muted)]">
                Interactive system visualization is not yet enabled for this challenge. Try{' '}
                <strong className="mx-1 text-[var(--ka-text)]">The Zombie Process</strong> for the
                interactive Process Tree Lifecycle Simulation.
              </div>
            )}
          </>
        )}
      </div>
    </div>
  )
}
