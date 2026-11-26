import { AlertTriangle, CheckSquare, TerminalSquare, Workflow } from 'lucide-react'
import type { ExecutionOutcome } from '../../types/execution'
import type { Problem } from '../../types/problem'
import type { BottomPanelTab } from '../../types/workspace'
import { PreviewTerminal } from '../../components/terminal/PreviewTerminal'
import { ZombieProcessTreeSim } from '../../components/visualizations/ZombieProcessTreeSim'

interface BottomDiagnosticsPaneProps {
  problem: Problem
  activeTab: BottomPanelTab
  onTabChange: (tab: BottomPanelTab) => void
  lastOutcome: ExecutionOutcome | null
  environmentLabel: string
}

export function BottomDiagnosticsPane({
  problem,
  activeTab,
  onTabChange,
  lastOutcome,
  environmentLabel,
}: BottomDiagnosticsPaneProps) {
  const tabClass = (tab: BottomPanelTab) =>
    `inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border-b-2 transition-colors ${
      activeTab === tab
        ? 'border-emerald-500 text-[var(--ka-text)]'
        : 'border-transparent text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
    }`

  return (
    <div className="flex h-full flex-col bg-[var(--ka-surface)]">
      <div className="flex items-center border-b border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2">
        <button type="button" onClick={() => onTabChange('terminal')} className={tabClass('terminal')}>
          <TerminalSquare className="h-3.5 w-3.5" />
          <span>Terminal</span>
        </button>
        <button type="button" onClick={() => onTabChange('output')} className={tabClass('output')}>
          <span>Output</span>
        </button>
        <button type="button" onClick={() => onTabChange('test-cases')} className={tabClass('test-cases')}>
          <CheckSquare className="h-3.5 w-3.5" />
          <span>Test Cases ({problem.validationSpec.checks.length})</span>
        </button>
        <button type="button" onClick={() => onTabChange('visualization')} className={tabClass('visualization')}>
          <Workflow className="h-3.5 w-3.5" />
          <span>Visualization</span>
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-hidden">
        {activeTab === 'terminal' && (
          <PreviewTerminal problemSlug={problem.slug} environmentLabel={environmentLabel} />
        )}

        {activeTab === 'output' && (
          <div className="h-full overflow-y-auto p-3 text-xs">
            {!lastOutcome ? (
              <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 text-[var(--ka-text-muted)]">
                Click <strong>Run</strong> or <strong>Submit</strong> to invoke the execution
                service. In Iteration 1, this displays the unavailable execution adapter status.
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-start gap-2.5 rounded border border-amber-500/40 bg-amber-500/10 p-3 text-amber-400">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <div className="space-y-1">
                    <div className="font-semibold">Execution Service Not Connected</div>
                    <p className="text-[var(--ka-text-muted)]">{lastOutcome.message}</p>
                  </div>
                </div>
                {lastOutcome.checkResults && lastOutcome.checkResults.length > 0 && (
                  <div className="space-y-1 font-mono text-[11px] text-[var(--ka-text-muted)]">
                    {lastOutcome.checkResults.map((res) => (
                      <div key={res.checkId}>
                        [{res.status.toUpperCase()}] {res.message}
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
            {problem.validationSpec.checks.map((check) => (
              <div
                key={check.id}
                className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium text-[var(--ka-text)]">{check.label}</span>
                  <span className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ka-text-subtle)]">
                    {check.kind}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--ka-text-muted)]">{check.description}</p>
              </div>
            ))}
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
