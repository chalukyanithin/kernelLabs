import { CheckCircle2, ChevronDown, ChevronRight, Cpu, Lightbulb, Shield, XCircle } from 'lucide-react'
import { useState } from 'react'
import type { SubmissionRecord } from '../../services/authService'
import type { Problem } from '../../types/problem'
import type { LeftPanelTab } from '../../types/workspace'
import { ChallengeTypeBadge, DifficultyBadge } from '../../components/common/Badges'
import { InlineRichText, MarkdownBlock } from '../../components/common/MarkdownBlock'

interface ProblemDescriptionPaneProps {
  problem: Problem
  activeTab: LeftPanelTab
  onTabChange: (tab: LeftPanelTab) => void
  isSolved?: boolean
  submissions?: SubmissionRecord[]
  authConfigured?: boolean
  isAuthenticated?: boolean
  signInUrl?: string | null
}

export function ProblemDescriptionPane({
  problem,
  activeTab,
  onTabChange,
  isSolved = false,
  submissions = [],
  authConfigured = false,
  isAuthenticated = false,
  signInUrl = null,
}: ProblemDescriptionPaneProps) {
  const [revealedHints, setRevealedHints] = useState<number>(0)

  const tabClass = (tab: LeftPanelTab) =>
    `px-3 py-2 text-xs font-medium border-b-2 transition-colors ${
      activeTab === tab
        ? 'border-emerald-500 text-[var(--ka-text)]'
        : 'border-transparent text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
    }`

  return (
    <div className="flex h-full flex-col bg-[var(--ka-surface)]">
      {/* Tabs Header */}
      <div className="flex items-center border-b border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2">
        <button type="button" onClick={() => onTabChange('description')} className={tabClass('description')}>
          Description
        </button>
        <button type="button" onClick={() => onTabChange('hints')} className={tabClass('hints')}>
          Hints ({problem.hints.length})
        </button>
        <button type="button" onClick={() => onTabChange('solution')} className={tabClass('solution')}>
          Solution
        </button>
        <button type="button" onClick={() => onTabChange('submissions')} className={tabClass('submissions')}>
          Submissions{submissions.length > 0 ? ` (${submissions.length})` : ''}
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="min-h-0 flex-1 overflow-y-auto p-4 space-y-5">
        {/* Title & Metadata */}
        <div className="space-y-2 border-b border-[var(--ka-border)] pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs text-[var(--ka-text-subtle)]">#{problem.id}</span>
            <h1 className="text-base font-semibold text-[var(--ka-text)]">{problem.title}</h1>
            {isSolved && (
              <span className="inline-flex items-center gap-1 font-mono text-[11px] font-medium text-[var(--ka-accent-hi)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Solved
              </span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <DifficultyBadge difficulty={problem.difficulty} />
            <ChallengeTypeBadge type={problem.challengeType} />
            <span className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2 py-0.5 text-[11px] text-[var(--ka-text-muted)]">
              {problem.category}
            </span>
            <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
              ~{problem.estimatedMinutes} min
            </span>
          </div>
        </div>

        {activeTab === 'description' && (
          <div className="space-y-5">
            <MarkdownBlock content={problem.description} />

            {/* Learning Objectives */}
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ka-text)]">
                Learning Objectives
              </h2>
              <ul className="space-y-1.5 text-xs text-[var(--ka-text-muted)]">
                {problem.learningObjectives.map((obj, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-500" />
                    <span>
                      <InlineRichText text={obj} />
                    </span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Expected Behavior */}
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ka-text)]">
                Expected Behavior
              </h2>
              <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--ka-text-muted)]">
                {problem.expectedBehavior.map((item, i) => (
                  <li key={i}>
                    <InlineRichText text={item} />
                  </li>
                ))}
              </ul>
            </section>

            {/* Examples */}
            <section className="space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ka-text)]">
                Examples
              </h2>
              {problem.examples.map((ex, i) => (
                <div
                  key={i}
                  className="rounded border border-[var(--ka-border)] bg-[var(--ka-code-bg)] p-3 space-y-1.5"
                >
                  <div className="text-xs font-medium text-[var(--ka-text)]">{ex.title}</div>
                  {ex.command && (
                    <div className="font-mono text-[11px] text-emerald-500">$ {ex.command}</div>
                  )}
                  <pre className="overflow-x-auto font-mono text-[11px] text-[var(--ka-text-muted)]">
                    {ex.output}
                  </pre>
                  {ex.explanation && (
                    <p className="text-[11px] text-[var(--ka-text-subtle)]">{ex.explanation}</p>
                  )}
                </div>
              ))}
            </section>

            {/* Constraints */}
            <section className="space-y-2">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ka-text)]">
                Constraints &amp; Prerequisites
              </h2>
              <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--ka-text-muted)]">
                {problem.constraints.map((c, i) => (
                  <li key={i}>
                    <InlineRichText text={c} />
                  </li>
                ))}
              </ul>
              <div className="pt-1 text-[11px] text-[var(--ka-text-subtle)]">
                Prerequisites:{' '}
                {problem.prerequisites.map((prereq, idx) => (
                  <span key={prereq}>
                    {idx > 0 && ' · '}
                    <InlineRichText text={prereq} />
                  </span>
                ))}
              </div>
            </section>

            {/* Target Environment */}
            <section className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 space-y-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ka-text)]">
                <Cpu className="h-3.5 w-3.5 text-emerald-500" />
                <span>Target Execution Environment</span>
              </div>
              <div className="grid grid-cols-2 gap-2 font-mono text-[11px] text-[var(--ka-text-muted)]">
                <div>Kernel: {problem.environment.kernelVersion}</div>
                <div>Arch: {problem.environment.architecture}</div>
                <div>Isolation: {problem.environment.isolation}</div>
                <div className="inline-flex items-center gap-1">
                  <Shield className="h-3 w-3" />
                  {problem.environment.privileges}
                </div>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {problem.environment.tools.map((tool) => (
                  <code
                    key={tool}
                    className="rounded bg-[var(--ka-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ka-text-subtle)]"
                  >
                    {tool}
                  </code>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'hints' && (
          <div className="space-y-3">
            <p className="text-xs text-[var(--ka-text-muted)]">
              Reveal hints progressively if you get stuck.
            </p>
            {problem.hints.map((hint, idx) => {
              const isVisible = idx < revealedHints
              return (
                <div
                  key={idx}
                  className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3"
                >
                  <button
                    type="button"
                    onClick={() => setRevealedHints(Math.max(revealedHints, idx + 1))}
                    className="flex w-full items-center justify-between text-left text-xs font-medium text-[var(--ka-text)]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                      Hint {idx + 1}
                    </span>
                    {isVisible ? (
                      <ChevronDown className="h-3.5 w-3.5 text-[var(--ka-text-subtle)]" />
                    ) : (
                      <ChevronRight className="h-3.5 w-3.5 text-[var(--ka-text-subtle)]" />
                    )}
                  </button>
                  {isVisible && (
                    <p className="mt-2 text-xs leading-relaxed text-[var(--ka-text-muted)]">
                      <InlineRichText text={hint} />
                    </p>
                  )}
                </div>
              )
            })}
            {revealedHints < problem.hints.length && (
              <button
                type="button"
                onClick={() => setRevealedHints((n) => n + 1)}
                className="rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--ka-text)] hover:border-emerald-500"
              >
                Reveal Hint {revealedHints + 1}
              </button>
            )}
          </div>
        )}

        {activeTab === 'solution' && (
          <div className="space-y-4">
            <div className="space-y-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ka-text)]">
                Reference Approach
              </h2>
              <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">
                <InlineRichText text={problem.solution.approach} />
              </p>
            </div>

            <div className="space-y-1.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-[var(--ka-text)]">
                Key Takeaways
              </h2>
              <ul className="list-disc space-y-1 pl-5 text-xs text-[var(--ka-text-muted)]">
                {problem.solution.keyTakeaways.map((takeaway, idx) => (
                  <li key={idx}>
                    <InlineRichText text={takeaway} />
                  </li>
                ))}
              </ul>
            </div>

            {problem.solution.referenceFiles.map((file) => (
              <div key={file.path} className="space-y-1.5">
                <div className="font-mono text-xs font-medium text-[var(--ka-text)]">
                  {file.path}
                </div>
                <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-code-bg)] p-3 font-mono text-[11px] leading-relaxed text-[var(--ka-text)]">
                  {file.content}
                </pre>
              </div>
            ))}
          </div>
        )}

        {activeTab === 'submissions' && (
          <div className="space-y-3">
            {authConfigured && !isAuthenticated ? (
              <div className="space-y-2.5 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-4 text-xs">
                <p className="font-medium text-[var(--ka-text)]">
                  Sign in required to save submissions
                </p>
                <p className="text-[var(--ka-text-muted)]">
                  Sign in with Google to submit solutions, record accepted runs, and sync solved
                  problems to your profile.
                </p>
                {signInUrl && (
                  <a
                    href={signInUrl}
                    className="inline-flex items-center rounded border border-[var(--ka-accent)]/60 bg-[var(--ka-accent-muted)] px-3 py-1.5 font-medium text-[var(--ka-accent-hi)] hover:border-[var(--ka-accent)]"
                  >
                    Sign in with Google
                  </a>
                )}
              </div>
            ) : submissions.length === 0 ? (
              <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-4 text-xs text-[var(--ka-text-muted)]">
                No submissions recorded yet. Pass all test cases and click Submit to record your
                solution.
              </div>
            ) : (
              <div className="divide-y divide-[var(--ka-border)] rounded border border-[var(--ka-border)] bg-[var(--ka-bg)]">
                {submissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                  >
                    <div className="flex items-center gap-2">
                      {sub.validationPassed ? (
                        <CheckCircle2 className="h-4 w-4 text-[var(--ka-accent)]" />
                      ) : (
                        <XCircle className="h-4 w-4 text-[var(--ka-danger)]" />
                      )}
                      <div>
                        <div
                          className={`font-medium ${
                            sub.validationPassed
                              ? 'text-[var(--ka-accent-hi)]'
                              : 'text-[var(--ka-danger)]'
                          }`}
                        >
                          {sub.validationPassed ? 'Accepted' : `Failed (${sub.status})`}
                        </div>
                        <div className="font-mono text-[10px] text-[var(--ka-text-subtle)]">
                          {new Date(sub.createdAt).toLocaleString()}
                        </div>
                      </div>
                    </div>
                    {sub.durationMs !== null && (
                      <span className="font-mono text-[11px] text-[var(--ka-text-muted)]">
                        {sub.durationMs} ms
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
