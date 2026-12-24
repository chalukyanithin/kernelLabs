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
import {
  DataTypesByteDiagram,
  LittleEndianIntDiagram,
  MemoryExplorerDiagram,
  PointerExperimentDiagram,
} from '../components/visualizations/MemoryFundamentalsDiagrams'
import { MemoryPlayground } from '../components/visualizations/MemoryPlayground'
import { getModuleBySlug, LESSON_SECTION_META } from '../data/curriculum'
import { getLessonBySlug } from '../data/lessons'
import { getProblemBySlug } from '../data/problems'
import type { LessonDiagramId, LessonSectionId } from '../types/curriculum'
import { WorkspacePage } from './WorkspacePage'

const SECTION_ICONS: Record<LessonSectionId, typeof BookOpen> = {
  learn: BookOpen,
  visualize: Cpu,
  explore: FileCode2,
  practice: Code2,
  debug: Bug,
  interview: HelpCircle,
}

function renderDiagram(diagramId: LessonDiagramId) {
  switch (diagramId) {
    case 'memory-explorer':
      return <MemoryExplorerDiagram />
    case 'little-endian-int':
      return <LittleEndianIntDiagram />
    case 'data-types-bytes':
      return <DataTypesByteDiagram />
    case 'pointer-experiment':
      return <PointerExperimentDiagram />
  }
}

export function LessonPage() {
  const { moduleSlug, lessonSlug } = useParams()
  const lesson = lessonSlug ? getLessonBySlug(lessonSlug) : undefined
  const mod = moduleSlug ? getModuleBySlug(moduleSlug) : undefined

  const [activeSection, setActiveSection] = useState<LessonSectionId>('learn')
  const [revealedDebug, setRevealedDebug] = useState<Record<string, boolean>>({})
  const [revealedAnswers, setRevealedAnswers] = useState<Record<string, boolean>>({})
  const [ansX, setAnsX] = useState('')
  const [ansY, setAnsY] = useState('')
  const [ansP, setAnsP] = useState('')
  const [ansQ, setAnsQ] = useState('')
  const [ansReason, setAnsReason] = useState('')
  const [evalResult, setEvalResult] = useState<{ ok: boolean; feedback: string } | null>(null)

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
      <div className="mx-auto max-w-2xl space-y-3 px-4 py-16 text-center">
        <h1 className="font-mono text-lg font-semibold text-[var(--ka-text)]">Lesson Not Found</h1>
        <p className="text-xs text-[var(--ka-text-muted)]">
          This lesson is not yet published in the KernelLabs curriculum.
        </p>
        <Link
          to="/learn"
          className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] px-3 py-1.5 text-xs text-[var(--ka-text)] hover:border-[var(--ka-accent)]"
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

  const handleEvaluateAssessment = () => {
    const assessment = lesson.interview.assessment
    if (!assessment) return
    const x = Number.parseInt(ansX, 10)
    const y = Number.parseInt(ansY, 10)
    const p = Number.parseInt(ansP, 10)
    const q = Number.parseInt(ansQ, 10)
    const exp = assessment.expectedValues

    if ([x, y, p, q].some(Number.isNaN)) {
      setEvalResult({
        ok: false,
        feedback: 'Enter integer values for all four fields (x, y, *p, *q).',
      })
      return
    }

    const allMatch = x === exp.x && y === exp.y && p === exp.derefP && q === exp.derefQ
    if (allMatch) {
      setEvalResult({
        ok: true,
        feedback: `Correct (x=${exp.x}, y=${exp.y}, *p=${exp.derefP}, *q=${exp.derefQ}). ${assessment.explanation}`,
      })
    } else {
      setEvalResult({
        ok: false,
        feedback: `Not quite. Expected x=${exp.x}, y=${exp.y}, *p=${exp.derefP}, *q=${exp.derefQ}. ${assessment.explanation}`,
      })
    }
  }

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 px-4 py-8">
      {/* Header */}
      <div className="space-y-3 border-b border-[var(--ka-border)] pb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--ka-text-muted)]">
          <Link to="/learn" className="inline-flex items-center gap-1 hover:text-[var(--ka-text)]">
            <ArrowLeft className="h-3.5 w-3.5" />
            Curriculum
          </Link>
          <span>/</span>
          <span>
            Module {mod.number}: {mod.title}
          </span>
        </div>

        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div>
            <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ka-accent)]">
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
                    ? 'border-[var(--ka-accent)] bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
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
        <div className="space-y-8">
          <p className="text-sm leading-relaxed text-[var(--ka-text-muted)]">
            {lesson.learn.motivation}
          </p>

          {lesson.learn.sections.map((sec) => (
            <section key={sec.heading} className="space-y-3 border-t border-[var(--ka-border)] pt-6">
              <h2 className="text-base font-semibold text-[var(--ka-text)]">{sec.heading}</h2>

              {sec.code && (
                <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)]">
                  <code>{sec.code}</code>
                </pre>
              )}

              {sec.body.map((para, i) => (
                <p
                  key={i}
                  className="whitespace-pre-line text-xs leading-relaxed text-[var(--ka-text-muted)]"
                >
                  {para}
                </p>
              ))}

              {sec.callout && (
                <div className="border-l-2 border-[var(--ka-accent)] pl-3 text-xs font-semibold text-[var(--ka-text)]">
                  {sec.callout}
                </div>
              )}

              {sec.table && (
                <div className="overflow-x-auto rounded border border-[var(--ka-border)]">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-[var(--ka-border)] bg-[var(--ka-surface)] text-[var(--ka-text-subtle)]">
                      <tr>
                        {sec.table.headers.map((h) => (
                          <th key={h} className="px-3 py-2 font-medium">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--ka-border)] bg-[var(--ka-bg)]">
                      {sec.table.rows.map((row, rIdx) => (
                        <tr key={rIdx}>
                          <td className="px-3 py-1.5 font-mono text-[var(--ka-accent-hi)]">{row[0]}</td>
                          <td className="px-3 py-1.5 text-[var(--ka-text-muted)]">{row[1]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {sec.diagramId && renderDiagram(sec.diagramId)}
            </section>
          ))}

          <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
            <h3 className="text-xs font-semibold text-[var(--ka-text)]">Key Takeaways</h3>
            <ul className="mt-2 space-y-1.5 text-xs text-[var(--ka-text-muted)]">
              {lesson.learn.takeaways.map((t) => (
                <li key={t} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ka-accent)]" />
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
                <code className="font-mono text-[11px] text-[var(--ka-accent-hi)]">{ref.sourcePath}</code>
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
        <div className="space-y-6">
          <WorkspacePage overrideSlug="c-pointer-swap" embedded />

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
                Related KernelLabs Workspace Challenges
              </h3>
              <div className="divide-y divide-[var(--ka-border)]">
                {lesson.practice.relatedProblemSlugs.map((slug) => {
                  const p = getProblemBySlug(slug)
                  if (!p) return null
                  return (
                    <Link
                      key={slug}
                      to={`/problems/${slug}`}
                      className="flex items-center justify-between py-2 text-xs hover:text-[var(--ka-accent-hi)]"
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
                  className="rounded border border-[var(--ka-border-strong)] bg-[var(--ka-bg)] px-3 py-1 text-xs text-[var(--ka-text)] hover:border-[var(--ka-accent)]"
                >
                  {revealed ? 'Hide Root Cause & Fix' : 'Reveal Root Cause & Fix'}
                </button>

                {revealed && (
                  <div className="space-y-1.5 rounded border border-[var(--ka-accent)]/30 bg-[var(--ka-accent-muted)] p-3 text-xs">
                    <p className="text-[var(--ka-text-muted)]">
                      <span className="font-semibold text-[var(--ka-text)]">Root cause: </span>
                      {sc.rootCause}
                    </p>
                    <p className="text-[var(--ka-accent-hi)]">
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
          {lesson.interview.assessment && (
            <div className="space-y-4 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--ka-text)]">
                  Interview Assessment
                </h2>
                <span className="font-mono text-[11px] text-[var(--ka-accent-hi)]">
                  {lesson.interview.assessment.level}
                </span>
              </div>

              <pre className="overflow-x-auto rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)]">
                <code>{lesson.interview.assessment.code}</code>
              </pre>

              <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">
                {lesson.interview.assessment.prompt}
              </p>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  { label: 'x', val: ansX, set: setAnsX },
                  { label: 'y', val: ansY, set: setAnsY },
                  { label: '*p', val: ansP, set: setAnsP },
                  { label: '*q', val: ansQ, set: setAnsQ },
                ].map((f) => (
                  <label key={f.label} className="space-y-1">
                    <span className="block font-mono text-xs text-[var(--ka-text-muted)]">
                      {f.label}
                    </span>
                    <input
                      type="number"
                      value={f.val}
                      onChange={(e) => f.set(e.target.value)}
                      className="h-8 w-full rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 font-mono text-xs text-[var(--ka-text)] focus:border-[var(--ka-accent)] focus:outline-none"
                    />
                  </label>
                ))}
              </div>

              <label className="block space-y-1">
                <span className="text-xs text-[var(--ka-text-muted)]">
                  Why does changing p to &amp;y not change q? (Optional notes)
                </span>
                <textarea
                  rows={2}
                  value={ansReason}
                  onChange={(e) => setAnsReason(e.target.value)}
                  className="w-full rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5 text-xs text-[var(--ka-text)] focus:border-[var(--ka-accent)] focus:outline-none"
                />
              </label>

              <button
                type="button"
                onClick={handleEvaluateAssessment}
                className="rounded border border-[var(--ka-accent)]/60 bg-[var(--ka-accent-muted)] px-3 py-1.5 text-xs font-medium text-[var(--ka-accent-hi)] hover:bg-[var(--ka-accent)]/20"
              >
                Evaluate my answer
              </button>

              {evalResult && (
                <div
                  className={`rounded border p-3 text-xs leading-relaxed ${
                    evalResult.ok
                      ? 'border-[var(--ka-accent)]/40 bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {evalResult.feedback}
                </div>
              )}
            </div>
          )}

          <div className="space-y-3">
            <h2 className="text-base font-semibold text-[var(--ka-text)]">
              Concept Check Questions
            </h2>
            {lesson.interview.questions.map((q) => {
              const open = Boolean(revealedAnswers[q.id])
              return (
                <div
                  key={q.id}
                  className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-[var(--ka-accent-hi)]">{q.level}</span>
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

          <div className="space-y-2.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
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
                    className="mt-0.5 accent-[var(--ka-accent)]"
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
