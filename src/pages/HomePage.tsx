import { ArrowDown, ArrowRight, Play } from 'lucide-react'
import { useState, type MouseEvent } from 'react'
import { Link } from 'react-router-dom'
import { SystemArchitectureSection } from '../components/architecture/SystemArchitectureSection'
import { ExecutionJourneySection } from '../components/home/ExecutionJourneySection'
import { LEARNING_PATHS } from '../data/learningPaths'
import { PROBLEMS } from '../data/problems'
import { useMotionPreferences } from '../hooks/useMotionPreferences'
import { PROBLEM_CATEGORIES } from '../types/problem'

const START_HERE_SLUGS = [
  'your-first-system-call',
  'create-a-child-process',
  'fix-the-memory-leak',
]

export function HomePage() {
  const { shouldAnimate } = useMotionPreferences()
  const [spotlight, setSpotlight] = useState({ x: 50, y: 30, active: false })

  const startHereProblems = START_HERE_SLUGS.map((slug) =>
    PROBLEMS.find((p) => p.slug === slug),
  ).filter((p): p is NonNullable<typeof p> => Boolean(p))

  const categoryCounts = PROBLEM_CATEGORIES.map((category) => ({
    name: category,
    count: PROBLEMS.filter((p) => p.category === category).length,
  }))

  const handleHeroMouseMove = (e: MouseEvent<HTMLElement>) => {
    if (!shouldAnimate) return
    const rect = e.currentTarget.getBoundingClientRect()
    const x = ((e.clientX - rect.left) / rect.width) * 100
    const y = ((e.clientY - rect.top) / rect.height) * 100
    setSpotlight({ x, y, active: true })
  }

  return (
    <div className="bg-[var(--ka-bg)]">
      {/* Cinematic Restrained Hero */}
      <section
        onMouseMove={handleHeroMouseMove}
        onMouseLeave={() => setSpotlight((s) => ({ ...s, active: false }))}
        className="relative overflow-hidden border-b border-[var(--ka-border)]"
      >
        {shouldAnimate && (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 transition-opacity duration-300"
            style={{
              opacity: spotlight.active ? 1 : 0.45,
              background: `radial-gradient(640px circle at ${spotlight.x}% ${spotlight.y}%, rgba(34, 197, 94, 0.08), transparent 65%)`,
            }}
          />
        )}

        <div className="relative mx-auto max-w-[1440px] px-4 py-20 sm:py-28">
          <div className="grid gap-12 lg:grid-cols-12 lg:items-end">
            <div className="space-y-6 lg:col-span-8">
              <div className="inline-flex items-center gap-2 font-mono text-xs text-[#22C55E]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E]" />
                <span>KernelLabs • Linux Systems Engineering</span>
              </div>

              <h1 className="text-4xl font-semibold tracking-tight text-[var(--ka-text)] sm:text-6xl sm:leading-[1.05]">
                Go beneath the code.
              </h1>

              <p className="max-w-2xl text-base leading-relaxed text-[var(--ka-text-muted)] sm:text-lg">
                Practice Linux internals, systems programming and low-level engineering through
                hands-on challenges.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <Link
                  to="/problems"
                  className="inline-flex items-center gap-2 rounded bg-[#22C55E] px-5 py-2.5 text-sm font-medium text-[#080909] transition-colors hover:bg-[#4ADE80] active:scale-[0.99]"
                >
                  <span>Start solving</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#system-architecture"
                  className="inline-flex items-center gap-2 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] px-5 py-2.5 text-sm font-medium text-[var(--ka-text)] transition-colors hover:border-[#22C55E]/60 hover:bg-[var(--ka-surface-elevated)]"
                >
                  <span>Explore the system</span>
                  <ArrowDown className="h-4 w-4 text-[var(--ka-text-muted)]" />
                </a>
              </div>
            </div>

            {/* Minimal Technical Index */}
            <div className="border-l border-[var(--ka-border)] pl-6 lg:col-span-4">
              <div className="space-y-3 text-xs">
                <div className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
                  System Scope
                </div>
                <div className="space-y-2 text-[var(--ka-text-muted)]">
                  <div className="flex items-center justify-between border-b border-[var(--ka-border)] pb-2">
                    <span>User Space &amp; Syscalls</span>
                    <span className="font-mono text-[var(--ka-text)]">Ring 3</span>
                  </div>
                  <div className="flex items-center justify-between border-b border-[var(--ka-border)] pb-2">
                    <span>Kernel &amp; Process Lifecycle</span>
                    <span className="font-mono text-[var(--ka-text)]">Ring 0</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span>Memory, Cache &amp; I/O</span>
                    <span className="font-mono text-[#22C55E]">Hardware</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Interactive 3D System Architecture */}
      <SystemArchitectureSection />

      {/* Scroll-Driven 4-Layer Technical Storytelling */}
      <ExecutionJourneySection />

      {/* Curated Asymmetric Sections */}
      <div className="mx-auto max-w-[1440px] space-y-20 px-4 py-16">
        {/* Start Here + Featured Interactive Visualization */}
        <section className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="font-mono text-xs text-[#22C55E]">03 / Start Here</div>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
              Three foundational challenges.
            </h2>
            <p className="text-sm leading-relaxed text-[var(--ka-text-muted)]">
              Begin with direct Linux system calls, child process creation, and heap memory
              debugging before moving into concurrency and kernel modules.
            </p>

            <div className="divide-y divide-[var(--ka-border)] border-y border-[var(--ka-border)]">
              {startHereProblems.map((problem) => (
                <Link
                  key={problem.slug}
                  to={`/problems/${problem.slug}`}
                  className="group flex items-center justify-between gap-4 py-3.5 transition-colors hover:bg-[var(--ka-surface)]/60"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2.5">
                      <span className="font-mono text-xs text-[var(--ka-text-subtle)]">
                        #{problem.id}
                      </span>
                      <span className="truncate text-sm font-medium text-[var(--ka-text)] group-hover:text-[#22C55E]">
                        {problem.title}
                      </span>
                    </div>
                    <p className="truncate text-xs text-[var(--ka-text-muted)]">
                      {problem.category} • ~{problem.estimatedMinutes} min
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-[var(--ka-text-subtle)] group-hover:text-[#22C55E]" />
                </Link>
              ))}
            </div>
          </div>

          {/* Featured Interactive System Visualization */}
          <div className="lg:col-span-7">
            <div className="overflow-hidden rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)]">
              <div className="flex items-center justify-between border-b border-[var(--ka-border)] px-4 py-3">
                <div>
                  <div className="font-mono text-[11px] text-[#22C55E]">
                    Featured Interactive Simulation
                  </div>
                  <h3 className="text-sm font-semibold text-[var(--ka-text)]">
                    #3 The Zombie Process — Process Table Lifecycle
                  </h3>
                </div>
                <Link
                  to="/problems/the-zombie-process"
                  className="inline-flex items-center gap-1.5 rounded bg-[#22C55E] px-3 py-1.5 text-xs font-medium text-[#080909] transition-colors hover:bg-[#4ADE80]"
                >
                  <Play className="h-3 w-3" />
                  <span>Open workspace</span>
                </Link>
              </div>

              <div className="grid divide-y divide-[var(--ka-border)] sm:grid-cols-12 sm:divide-x sm:divide-y-0">
                <pre className="overflow-x-auto bg-[var(--ka-code-bg)] p-4 font-mono text-xs leading-6 text-[var(--ka-text-muted)] sm:col-span-7">
                  <code>
                    <span className="text-[var(--ka-text-subtle)]">14 </span>pid_t pid = fork();{'\n'}
                    <span className="text-[var(--ka-text-subtle)]">15 </span>if (pid == 0) _exit(0);{'\n'}
                    <span className="text-[#4ADE80]">16 int status = 0;{'\n'}</span>
                    <span className="text-[#4ADE80]">17 waitpid(pid, &amp;status, 0);{'\n'}</span>
                    <span className="text-[var(--ka-text-subtle)]">18 // task_struct reaped</span>
                  </code>
                </pre>

                <div className="space-y-2.5 p-4 text-xs sm:col-span-5">
                  <div className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
                    Simulated Process States
                  </div>
                  <div className="space-y-2 font-mono text-[11px]">
                    <div className="flex items-center justify-between rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 py-1.5">
                      <span>parent (2103)</span>
                      <span className="text-[#22C55E]">S sleeping</span>
                    </div>
                    <div className="ml-3 flex items-center justify-between rounded border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5">
                      <span>child (2104)</span>
                      <span className="text-amber-500">Z defunct</span>
                    </div>
                    <div className="ml-3 flex items-center justify-between rounded border border-[#22C55E]/30 bg-[#22C55E]/10 px-2.5 py-1.5">
                      <span>waitpid(2104)</span>
                      <span className="text-[#4ADE80]">reaped</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Explore by Subsystem */}
        <section className="space-y-5">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <div className="font-mono text-xs text-[#22C55E]">04 / Subsystems</div>
              <h2 className="text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
                Explore by Linux subsystem
              </h2>
            </div>
            <Link
              to="/problems"
              className="inline-flex items-center gap-1 text-xs font-medium text-[#22C55E] hover:underline"
            >
              <span>View all 15 challenges</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid divide-y divide-[var(--ka-border)] border-y border-[var(--ka-border)] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-3">
            {categoryCounts.map((cat) => (
              <Link
                key={cat.name}
                to={`/problems?category=${encodeURIComponent(cat.name)}`}
                className="flex items-center justify-between border-b border-[var(--ka-border)] px-3 py-3 text-sm transition-colors hover:bg-[var(--ka-surface)] sm:odd:border-r lg:border-r"
              >
                <span className="font-medium text-[var(--ka-text)]">{cat.name}</span>
                <span className="font-mono text-xs text-[var(--ka-text-subtle)]">{cat.count}</span>
              </Link>
            ))}
          </div>
        </section>

        {/* Learning Paths + How KernelLabs Works */}
        <section className="grid gap-12 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-xs text-[#22C55E]">05 / Curriculum</div>
                <h2 className="text-xl font-semibold text-[var(--ka-text)]">Learning paths</h2>
              </div>
              <Link to="/learn" className="text-xs font-medium text-[#22C55E] hover:underline">
                All tracks
              </Link>
            </div>

            <div className="divide-y divide-[var(--ka-border)] border-y border-[var(--ka-border)]">
              {LEARNING_PATHS.slice(0, 4).map((track) => (
                <Link
                  key={track.id}
                  to="/learn"
                  className="flex items-center justify-between py-3 transition-colors hover:bg-[var(--ka-surface)]/50"
                >
                  <div>
                    <div className="text-sm font-medium text-[var(--ka-text)]">{track.title}</div>
                    <div className="text-xs text-[var(--ka-text-muted)]">
                      {track.level} • ~{track.estimatedHours}h
                    </div>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[var(--ka-text-subtle)]" />
                </Link>
              ))}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-6">
            <div>
              <div className="font-mono text-xs text-[#22C55E]">06 / Workflow</div>
              <h2 className="text-xl font-semibold text-[var(--ka-text)]">How KernelLabs works</h2>
            </div>

            <ol className="space-y-3 border-l border-[var(--ka-border)] pl-5">
              {[
                {
                  title: 'Write C in a focused IDE workspace',
                  desc: 'Edit multi-file starter code with Monaco, custom themes, and local draft persistence.',
                },
                {
                  title: 'Inspect behavior in an interactive Linux PTY',
                  desc: 'When connected to the local Docker execution backend, compile with GCC and inspect processes live.',
                },
                {
                  title: 'Validate against server-owned checks',
                  desc: 'Submissions run inside disposable containers with deterministic resource and process-lifecycle checks.',
                },
              ].map((step, i) => (
                <li key={step.title} className="space-y-1">
                  <div className="flex items-center gap-2 text-sm font-medium text-[var(--ka-text)]">
                    <span className="font-mono text-xs text-[#22C55E]">0{i + 1}</span>
                    <span>{step.title}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">{step.desc}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  )
}
