import { CheckCircle2, Eye, Lightbulb, RotateCcw } from 'lucide-react'
import { useState } from 'react'

export interface PracticeProblemSpec {
  id: string
  title: string
  difficulty: 'Easy' | 'Medium' | 'Hard'
  statement: string
  examples: Array<{ input: string; output: string; explanation?: string }>
  constraints: string[]
  starterCode: string
  hints: string[]
  solutionCode: string
  compileCommand: string
}

export function LessonPracticeProblem({ problem }: { problem: PracticeProblemSpec }) {
  const [code, setCode] = useState(problem.starterCode)
  const [showHints, setShowHints] = useState(false)
  const [showSolution, setShowSolution] = useState(false)

  return (
    <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ka-border)] px-4 py-3">
        <div className="flex items-center gap-2.5">
          <span className="font-mono text-xs text-[var(--ka-text-subtle)]">{problem.id}</span>
          <h3 className="text-sm font-semibold text-[var(--ka-text)]">{problem.title}</h3>
          <span className="font-mono text-[11px] text-[#4ADE80]">{problem.difficulty}</span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHints((s) => !s)}
            className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 py-1 text-xs text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
          >
            <Lightbulb className="h-3 w-3 text-[#22C55E]" />
            {showHints ? 'Hide Hints' : 'Hints'}
          </button>
          <button
            type="button"
            onClick={() => setShowSolution((s) => !s)}
            className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 py-1 text-xs text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
          >
            <Eye className="h-3 w-3" />
            {showSolution ? 'Hide Solution' : 'Solution'}
          </button>
          <button
            type="button"
            onClick={() => setCode(problem.starterCode)}
            className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 py-1 text-xs text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Split LeetCode-style layout */}
      <div className="grid divide-y divide-[var(--ka-border)] lg:grid-cols-2 lg:divide-x lg:divide-y-0">
        {/* Left: Description, Examples, Constraints */}
        <div className="space-y-4 p-4">
          <p className="whitespace-pre-line text-xs leading-relaxed text-[var(--ka-text-muted)]">
            {problem.statement}
          </p>

          <div className="space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ka-text-subtle)]">
              Examples
            </div>
            {problem.examples.map((ex, i) => (
              <div
                key={i}
                className="space-y-1 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5 font-mono text-[11px]"
              >
                <div className="text-[var(--ka-text-muted)]">
                  <span className="text-[var(--ka-text-subtle)]">Input: </span>
                  {ex.input}
                </div>
                <div className="text-[#4ADE80]">
                  <span className="text-[var(--ka-text-subtle)]">Output: </span>
                  {ex.output}
                </div>
                {ex.explanation && (
                  <div className="font-sans text-[11px] text-[var(--ka-text-subtle)]">
                    {ex.explanation}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="space-y-1.5">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ka-text-subtle)]">
              Constraints
            </div>
            <ul className="space-y-1 text-xs text-[var(--ka-text-muted)]">
              {problem.constraints.map((c) => (
                <li key={c} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#22C55E]" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </div>

          {showHints && (
            <div className="space-y-1 rounded border border-[#22C55E]/30 bg-[#22C55E]/5 p-3 text-xs text-[var(--ka-text-muted)]">
              <div className="font-semibold text-[#4ADE80]">Hints</div>
              {problem.hints.map((h, i) => (
                <p key={i}>• {h}</p>
              ))}
            </div>
          )}
        </div>

        {/* Right: Code Editor + Compile Command */}
        <div className="flex flex-col justify-between space-y-3 p-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[11px] text-[var(--ka-text-subtle)]">
              <span className="font-mono">solution.c</span>
              <span>C (GCC)</span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              spellCheck={false}
              rows={14}
              className="w-full rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)] focus:border-[#22C55E] focus:outline-none"
            />
          </div>

          <div className="space-y-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ka-text-subtle)]">
              Compile & Run on Linux / WSL
            </div>
            <code className="block font-mono text-[11px] text-[#4ADE80]">
              {problem.compileCommand}
            </code>
          </div>

          {showSolution && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-[#4ADE80]">Reference Solution</div>
              <pre className="overflow-x-auto rounded border border-[#22C55E]/30 bg-[var(--ka-bg)] p-3 font-mono text-xs leading-relaxed text-[var(--ka-text)]">
                <code>{problem.solutionCode}</code>
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
