import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bug,
  CheckCircle2,
  Code2,
  Cpu,
  FileCode2,
  HelpCircle,
} from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { MemoryPlayground } from '../components/visualizations/MemoryPlayground'
import { getModuleBySlug, LESSON_SECTION_META } from '../data/curriculum'
import { getLessonBySlug } from '../data/lessons'
import { getProblemBySlug } from '../data/problems'
import type { LessonSectionId } from '../types/curriculum'

const SECTION_ICONS: Record<LessonSectionId, typeof BookOpen> = {
  learn: BookOpen,
  visualize: Cpu,
  explore: FileCode2,
  practice: Code2,
  debug: Bug,
  interview: HelpCircle,
}

export function LessonPage() {
  const { moduleSlug, lessonSlug } = useParams()
  const lesson = lessonSlug ? getLessonBySlug(lessonSlug) : undefined
  const mod = moduleSlug ? getModuleBySlug(moduleSlug) : undefined

  const [activeSection, setActiveSection] = useState<LessonSectionId>('learn')
  const [revealedDebug, setRevealedDebug] = useState<Record<string, boolean>>({})
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({})
  const [checkedMastery, setCheckedMastery] = useState<Record<string, boolean>>(() => {
    try {
      const raw = localStorage.getItem(`kl_lesson_mastery_${lessonSlug ?? ''}`)
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {}
    } catch {
      return {}
    }
  })

  if (!lesson || !mod) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center space-y-3">
        <h1 className="font-mono text-lg font-semibold text-[var(--ka-text)]">Lesson Not Found</h1>
        <p className="text-xs text-[var(--ka-text-muted)]">
          This lesson is not yet published in the KernelLabs curriculum.
        </p>
        <Link
          to="/learn"
          className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] px-3 py-1.5 text-xs text-[var(--ka-text)] hover:border-[#22C55E]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Curriculum
        </Link>
      </div>
    )
  }

  const toggleMastery = (item: string) => {
    setCheckedMastery((prev) => {
      const next = { ...prev, [item]: !prev[item] }
      try {
        localStorage.setItem(`kl_lesson_mastery_${lesson.slug}`, JSON.stringify(next))
      } catch {
        // ignore storage quota
      }
      return next
    })
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-8">
      {/* Header */}
      <div className="space-y-3 border-b border-[var(--ka-border)] pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ka-text-muted)]">
          <Link
            to="/learn"
            className="inline-flex items-center gap-1 hover:text-[var(--ka-text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Mission Google Syllabus
          </Link>
          <span>/</span>
          <span>
            Module {mod.number}: {mod.title}
          </span>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-[#22C55E]">
              Lesson {lesson.number}
            </div>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
              {lesson.title}
            </h1>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[var(--ka-text-muted)]">
              {lesson.subtitle}
            </p>
          </div>
          <span className="font-mono text-xs text-[var(--ka-text-subtle)]">
            ~{lesson.estimatedMinutes} min
          </span>
        </div>

        {/* 6-Section Tabs */}
        <div className="flex flex-wrap gap-1 pt-2" role="tablist" aria-label="Lesson sections">
          {LESSON_SECTION_META.map((sec) => {
            const Icon = SECTION_ICONS[sec.id]
            const active = activeSection === sec.id
            return (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveSection(sec.id)}
                className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#22C55E] bg-[#22C55E]/10 text-[#4ADE80]'
                    : 'border-[var(--ka-border)] bg-[var(--ka-surface)] text-[var(--ka-text-muted)] hover:border-[var(--ka-border-strong)] hover:text-[var(--ka-text)]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{sec.label}</span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Section 1: Learn */}
      {activeSection === 'learn' && (
        <div className="space-y-6">
          <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
            <h2 className="text-sm font-semibold text-[var(--ka-text)]">Why This Matters</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--ka-text-muted)]">
              {lesson.learn.motivation}
            </p>
          </div>

          {lesson.learn.sections.map((sec) => (
            <section key={sec.heading} className="space-y-2.5">
              <h2 className="text-base font-semibold text-[var(--ka-text)]">{sec.heading}</h2>
              {sec.body.map((para, i) => (
                <p
                  key={i}
                  className="whitespace-pre-line text-xs leading-relaxed text-[var(--ka-text-muted)]"
                >
                  {para}
                </p>
              ))}
              {sec.code && (
                <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)]">
                  <code>{sec.code}</code>
                </pre>
              )}
            </section>
          ))}

          <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
            <h3 className="text-xs font-semibold text-[var(--ka-text)]">Key Takeaways</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-[var(--ka-text-muted)]">
              {lesson.learn.takeaways.map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#22C55E]" />
                  <span>{t}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Section 2: Visualize */}
      {activeSection === 'visualize' && (
        <div className="space-y-4">
          <div>
            <h2 className="text-base font-semibold text-[var(--ka-text)]">
              {lesson.visualize.title}
            </h2>
            <p className="mt-1 text-xs text-[var(--ka-text-muted)]">
              {lesson.visualize.description}
            </p>
          </div>
          {lesson.visualize.componentId === 'memory-playground' && <MemoryPlayground />}
        </div>
      )}

      {/* Section 3: Explore */}
      {activeSection === 'explore' && (
        <div className="space-y-4">
          <p className="text-xs text-[var(--ka-text-muted)]">{lesson.explore.summary}</p>
          {lesson.explore.references.map((ref) => (
            <div
              key={ref.title}
              className="space-y-2.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[var(--ka-text)]">{ref.title}</h3>
                <code className="font-mono text-[11px] text-[#4ADE80]">{ref.sourcePath}</code>
              </div>
              <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">
                {ref.explanation}
              </p>
              <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)]">
                <code>{ref.snippet}</code>
              </pre>
            </div>
          ))}
        </div>
      )}

      {/* Section 4: Practice */}
      {activeSection === 'practice' && (
        <div className="space-y-5">
          {lesson.practice.experiments.map((exp) => (
            <div
              key={exp.title}
              className="space-y-2.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4"
            >
              <h3 className="text-sm font-semibold text-[var(--ka-text)]">{exp.title}</h3>
              <p className="text-xs text-[var(--ka-text-muted)]">{exp.objective}</p>
              <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)]">
                <code>{exp.code}</code>
              </pre>
              <div className="text-[11px] text-[var(--ka-text-subtle)]">
                <span className="font-semibold text-[var(--ka-text-muted)]">Expected: </span>
                {exp.expectedObservation}
              </div>
            </div>
          ))}

          {lesson.practice.relatedProblemSlugs.length > 0 && (
            <div className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
              <h3 className="text-xs font-semibold text-[var(--ka-text)]">
                Related KernelLabs Challenges
              </h3>
              <div className="divide-y divide-[var(--ka-border)]">
                {lesson.practice.relatedProblemSlugs.map((slug) => {
                  const p = getProblemBySlug(slug)
                  if (!p) return null
                  return (
                    <Link
                      key={slug}
                      to={`/problems/${slug}`}
                      className="flex items-center justify-between py-2 text-xs hover:text-[#4ADE80]"
                    >
                      <span>
                        <span className="mr-2 font-mono text-[var(--ka-text-subtle)]">#{p.id}</span>
                        <span className="font-medium text-[var(--ka-text)]">{p.title}</span>
                      </span>
                      <ArrowRight className="h-3.5 w-3.5 text-[var(--ka-text-subtle)]" />
                    </Link>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Section 5: Debug */}
      {activeSection === 'debug' && (
        <div className="space-y-4">
          {lesson.debug.scenarios.map((sc) => {
            const revealed = Boolean(revealedDebug[sc.id])
            return (
              <div
                key={sc.id}
                className="space-y-3 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[var(--ka-text)]">{sc.title}</h3>
                  <p className="mt-1 text-xs text-[var(--ka-text-muted)]">
                    <span className="font-semibold text-[var(--ka-text)]">Symptom: </span>
                    {sc.symptom}
                  </p>
                </div>

                <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)]">
                  <code>{sc.buggyCode}</code>
                </pre>

                <button
                  type="button"
                  onClick={() =>
                    setRevealedDebug((prev) => ({ ...prev, [sc.id]: !prev[sc.id] }))
                  }
                  className="rounded border border-[var(--ka-border-strong)] bg-[var(--ka-bg)] px-3 py-1 text-xs text-[var(--ka-text)] hover:border-[#22C55E]"
                >
                  {revealed ? 'Hide Root Cause & Fix' : 'Reveal Root Cause & Fix'}
                </button>

                {revealed && (
                  <div className="space-y-1.5 rounded border border-[#22C55E]/30 bg-[#22C55E]/5 p-3 text-xs">
                    <p className="text-[var(--ka-text-muted)]">
                      <span className="font-semibold text-[var(--ka-text)]">Root cause: </span>
                      {sc.rootCause}
                    </p>
                    <p className="text-[#4ADE80]">
                      <span className="font-semibold">Fix: </span>
                      {sc.fix}
                    </p>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {/* Section 6: Interview */}
      {activeSection === 'interview' && (
        <div className="space-y-6">
          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[var(--ka-text)]">
              Interview Questions
            </h2>
            {lesson.interview.questions.map((q) => {
              const open = Boolean(revealedAnswers[q.id])
              return (
                <div
                  key={q.id}
                  className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[#4ADE80]">{q.level}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedAnswers((prev) => ({ ...prev, [q.id]: !prev[q.id] }))
                      }
                      className="text-xs text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
                    >
                      {open ? 'Hide answer' : 'Show answer'}
                    </button>
                  </div>
                  <p className="text-xs font-medium text-[var(--ka-text)]">{q.question}</p>
                  {open && (
                    <p className="border-t border-[var(--ka-border)] pt-2 text-xs leading-relaxed text-[var(--ka-text-muted)]">
                      {q.answer}
                    </p>
                  )}
                </div>
              )
            })}
          </div>

          <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4 space-y-2.5">
            <h3 className="text-sm font-semibold text-[var(--ka-text)]">Mastery Checklist</h3>
            <div className="space-y-2">
              {lesson.interview.masteryChecklist.map((item) => (
                <label
                  key={item}
                  className="flex cursor-pointer items-start gap-2.5 text-xs text-[var(--ka-text-muted)]"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(checkedMastery[item])}
                    onChange={() => toggleMastery(item)}
                    className="mt-0.5 accent-[#22C55E]"
                  />
                  <span className={checkedMastery[item] ? 'text-[var(--ka-text)]' : ''}>
                    {item}
                  </span>
                </label>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
