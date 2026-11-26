import { ArrowRight, BookOpen, Clock } from 'lucide-react'
import { Link } from 'react-router-dom'
import { DifficultyBadge, StatusIndicator } from '../components/common/Badges'
import { LEARNING_PATHS } from '../data/learningPaths'
import { getProblemBySlug } from '../data/problems'
import { useProblemProgress } from '../hooks/useProblemProgress'

export function LearnPage() {
  const { getStatus } = useProblemProgress()

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6">
      <div>
        <h1 className="text-xl font-semibold text-[var(--ka-text)]">Learning Paths</h1>
        <p className="mt-1 text-xs text-[var(--ka-text-muted)]">
          Structured systems engineering tracks connecting Linux fundamentals to kernel internals and performance tuning.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {LEARNING_PATHS.map((track) => {
          const allSlugs = track.modules.flatMap((m) => m.problemSlugs)
          const completedCount = allSlugs.filter((slug) => getStatus(slug) === 'completed').length

          return (
            <section
              key={track.id}
              className="flex flex-col justify-between rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-5 space-y-4"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2 py-0.5 font-mono text-[11px] text-[var(--ka-text-muted)]">
                    <BookOpen className="h-3 w-3 text-emerald-500" />
                    {track.level}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ka-text-subtle)]">
                    <Clock className="h-3 w-3" />
                    ~{track.estimatedHours}h • {completedCount}/{allSlugs.length} local
                  </span>
                </div>

                <div>
                  <h2 className="text-base font-semibold text-[var(--ka-text)]">{track.title}</h2>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ka-text-muted)]">
                    {track.description}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-mono text-[var(--ka-text-subtle)]">Prerequisites:</span>
                  {track.prerequisites.map((prereq) => (
                    <span
                      key={prereq}
                      className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-1.5 py-0.5 text-[var(--ka-text-muted)]"
                    >
                      {prereq}
                    </span>
                  ))}
                </div>

                <div className="space-y-2.5 pt-1">
                  {track.modules.map((mod, idx) => (
                    <div
                      key={mod.id}
                      className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 space-y-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-xs font-semibold text-[var(--ka-text)]">
                            Module {idx + 1}: {mod.title}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--ka-text-muted)]">
                            {mod.summary}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-1">
                        {mod.topics.map((topic) => (
                          <code
                            key={topic}
                            className="rounded bg-[var(--ka-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ka-text-subtle)]"
                          >
                            {topic}
                          </code>
                        ))}
                      </div>

                      <div className="space-y-1 border-t border-[var(--ka-border)] pt-2">
                        {mod.problemSlugs.map((slug) => {
                          const problem = getProblemBySlug(slug)
                          if (!problem) return null
                          return (
                            <Link
                              key={slug}
                              to={`/problems/${slug}`}
                              className="flex items-center justify-between rounded px-2 py-1 text-xs transition-colors hover:bg-[var(--ka-surface-elevated)]"
                            >
                              <span className="inline-flex items-center gap-2">
                                <StatusIndicator status={getStatus(slug)} />
                                <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
                                  #{problem.id}
                                </span>
                                <span className="font-medium text-[var(--ka-text)]">
                                  {problem.title}
                                </span>
                              </span>
                              <span className="inline-flex items-center gap-2">
                                <DifficultyBadge difficulty={problem.difficulty} />
                                <ArrowRight className="h-3 w-3 text-[var(--ka-text-subtle)]" />
                              </span>
                            </Link>
                          )
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )
        })}
      </div>
    </div>
  )
}
