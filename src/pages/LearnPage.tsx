import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronRight,
  Clock,
  Layers,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { DifficultyBadge, StatusIndicator } from '../components/common/Badges'
import { LESSON_SECTION_META, SYLLABUS_MODULES } from '../data/curriculum'
import { LEARNING_PATHS } from '../data/learningPaths'
import { getProblemBySlug } from '../data/problems'
import { useProblemProgress } from '../hooks/useProblemProgress'

export function LearnPage() {
  const { getStatus } = useProblemProgress()
  const [expandedModuleId, setExpandedModuleId] = useState<string>('mod-1')

  return (
    <div className="mx-auto max-w-[1440px] space-y-12 px-4 py-8">
      {/* Header */}
      <section className="space-y-6 border-b border-[var(--ka-border)] pb-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <h1 className="text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
              Systems Engineering Curriculum
            </h1>
            <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">
              A practical ground for low-level systems engineering—covering C, computer
              architecture, operating systems, Linux kernel internals, device drivers, firmware, and
              debugging. Every topic follows six sections: Learn, Visualize, Explore, Practice,
              Debug, and Interview.
            </p>
          </div>

          <Link
            to="/learn/c-low-level/c-process-memory"
            className="inline-flex items-center gap-2 rounded border border-[var(--ka-accent)]/60 bg-[var(--ka-accent-muted)] px-3.5 py-2 text-xs font-medium text-[var(--ka-accent-hi)] transition-colors hover:bg-[var(--ka-accent)]/20"
          >
            <span>Start Lesson 1: C Process Memory</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* 6-Section Architecture Strip */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ka-text-subtle)]">
            Six-Section Lesson Architecture
          </div>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {LESSON_SECTION_META.map((sec) => (
              <div key={sec.id} className="text-xs">
                <span className="font-mono font-medium text-[var(--ka-text)]">{sec.label}</span>
                <span className="block text-[11px] text-[var(--ka-text-subtle)]">
                  {sec.purpose}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Master Syllabus (12 Modules) */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold tracking-tight text-[var(--ka-text)]">
              Master Syllabus (12 Modules)
            </h2>
            <p className="text-xs text-[var(--ka-text-muted)]">
              Click any module to inspect topics, practical projects, and interactive lessons.
            </p>
          </div>
        </div>

        <div className="divide-y divide-[var(--ka-border)] rounded border border-[var(--ka-border)] bg-[var(--ka-surface)]">
          {SYLLABUS_MODULES.map((mod) => {
            const isOpen = expandedModuleId === mod.id
            return (
              <div key={mod.id}>
                <button
                  type="button"
                  onClick={() => setExpandedModuleId(isOpen ? '' : mod.id)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 px-4 py-3 text-left transition-colors hover:bg-[var(--ka-surface-elevated)]"
                >
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs text-[var(--ka-text-subtle)]">
                      {String(mod.number).padStart(2, '0')}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-[var(--ka-text)]">
                          {mod.title}
                        </span>
                        <span className="font-mono text-[10px] text-[var(--ka-text-subtle)]">
                          · {mod.priority}
                        </span>
                        {mod.lessons.length > 0 && (
                          <span className="font-mono text-[10px] text-[var(--ka-accent-hi)]">
                            · {mod.lessons.length} lesson ready
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs text-[var(--ka-text-muted)]">{mod.summary}</p>
                    </div>
                  </div>
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[var(--ka-text-subtle)]" />
                  ) : (
                    <ChevronRight className="h-4 w-4 shrink-0 text-[var(--ka-text-subtle)]" />
                  )}
                </button>

                {isOpen && (
                  <div className="space-y-4 border-t border-[var(--ka-border)] bg-[var(--ka-bg)] px-4 py-4">
                    {/* Interactive Lessons */}
                    {mod.lessons.length > 0 && (
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ka-accent-hi)]">
                          Lessons
                        </div>
                        <div className="space-y-2">
                          {mod.lessons.map((lesson) => (
                            <Link
                              key={lesson.slug}
                              to={`/learn/${mod.slug}/${lesson.slug}`}
                              className="flex items-center justify-between gap-3 rounded border border-[var(--ka-accent)]/40 bg-[var(--ka-accent-muted)] px-3.5 py-2.5 transition-colors hover:border-[var(--ka-accent)]"
                            >
                              <div>
                                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ka-text)]">
                                  <Layers className="h-3.5 w-3.5 text-[var(--ka-accent)]" />
                                  <span>
                                    Lesson {lesson.number}: {lesson.title}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] text-[var(--ka-text-muted)]">
                                  {lesson.subtitle}
                                </p>
                              </div>
                              <span className="inline-flex shrink-0 items-center gap-1.5 font-mono text-xs text-[var(--ka-accent-hi)]">
                                <span>Open</span>
                                <ArrowRight className="h-3.5 w-3.5" />
                              </span>
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Topics or Subsections */}
                    {mod.subsections ? (
                      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
                        {mod.subsections.map((sub) => (
                          <div
                            key={sub.title}
                            className="space-y-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-3"
                          >
                            <div className="text-xs font-semibold text-[var(--ka-text)]">
                              {sub.title}
                            </div>
                            <ul className="space-y-1 text-[11px] text-[var(--ka-text-muted)]">
                              {sub.topics.map((t) => (
                                <li key={t}>• {t}</li>
                              ))}
                            </ul>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ka-text-subtle)]">
                          Syllabus Topics
                        </div>
                        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                          {mod.topics.map((t) => (
                            <div key={t} className="text-xs text-[var(--ka-text-muted)]">
                              • {t}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Practical Projects */}
                    <div className="flex flex-wrap items-center gap-2 border-t border-[var(--ka-border)] pt-3 text-xs">
                      <span className="font-semibold text-[var(--ka-text-subtle)]">
                        Practical projects:
                      </span>
                      {mod.projects.map((proj) => (
                        <span
                          key={proj}
                          className="font-mono text-[11px] text-[var(--ka-text)]"
                        >
                          [{proj}]
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      {/* Existing Learning Tracks linked to Problem Bank */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-[var(--ka-text)]">
            Challenge Learning Tracks
          </h2>
          <p className="text-xs text-[var(--ka-text-muted)]">
            Structured problem sequences connecting Linux fundamentals to kernel internals and
            performance tuning.
          </p>
        </div>

        <div className="grid gap-5 lg:grid-cols-2">
          {LEARNING_PATHS.map((track) => {
            const allSlugs = track.modules.flatMap((m) => m.problemSlugs)
            const completedCount = allSlugs.filter(
              (slug) => getStatus(slug) === 'completed',
            ).length

            return (
              <section
                key={track.id}
                className="flex flex-col justify-between space-y-4 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-5"
              >
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[var(--ka-text-muted)]">
                      <BookOpen className="h-3 w-3 text-[var(--ka-accent)]" />
                      {track.level}
                    </span>
                    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[var(--ka-text-subtle)]">
                      <Clock className="h-3 w-3" />~{track.estimatedHours}h • {completedCount}/
                      {allSlugs.length} completed
                    </span>
                  </div>

                  <div>
                    <h3 className="text-base font-semibold text-[var(--ka-text)]">{track.title}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--ka-text-muted)]">
                      {track.description}
                    </p>
                  </div>

                  <div className="space-y-2.5 pt-1">
                    {track.modules.map((mod, idx) => (
                      <div
                        key={mod.id}
                        className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3"
                      >
                        <div>
                          <div className="text-xs font-semibold text-[var(--ka-text)]">
                            Module {idx + 1}: {mod.title}
                          </div>
                          <p className="mt-0.5 text-[11px] text-[var(--ka-text-muted)]">
                            {mod.summary}
                          </p>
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
      </section>
    </div>
  )
}
