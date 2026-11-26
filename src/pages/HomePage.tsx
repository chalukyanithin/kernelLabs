import { ArrowRight, Cpu, FolderGit2, Layers, Play, ShieldCheck, Terminal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ChallengeTypeBadge, DifficultyBadge } from '../components/common/Badges'
import { PROBLEMS } from '../data/problems'
import { PROBLEM_CATEGORIES } from '../types/problem'

const FEATURED_SLUGS = [
  'the-zombie-process',
  'your-first-system-call',
  'copy-on-write-investigation',
  'your-first-kernel-module',
]

export function HomePage() {
  const featuredProblems = FEATURED_SLUGS.map((slug) =>
    PROBLEMS.find((p) => p.slug === slug),
  ).filter((p): p is NonNullable<typeof p> => Boolean(p))

  const categoryCounts = PROBLEM_CATEGORIES.map((category) => ({
    name: category,
    count: PROBLEMS.filter((p) => p.category === category).length,
  }))

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-10 space-y-14">
      {/* Hero + Workspace Preview */}
      <section className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="space-y-5 lg:col-span-6">
          <div className="inline-flex items-center gap-2 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-2.5 py-1 font-mono text-xs text-[var(--ka-text-muted)]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            <span>Systems Engineering Practice Environment</span>
          </div>

          <h1 className="text-3xl font-bold tracking-tight text-[var(--ka-text)] sm:text-4xl">
            Master Linux. Engineer the System.
          </h1>

          <p className="max-w-xl text-sm leading-relaxed text-[var(--ka-text-muted)] sm:text-base">
            Practice real-world Linux programming, kernel internals, system debugging and performance
            engineering through hands-on challenges.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/problems"
              className="inline-flex items-center gap-2 rounded border border-emerald-500 bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-500"
            >
              <span>Start Solving</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/learn"
              className="inline-flex items-center gap-2 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] px-4 py-2 text-sm font-medium text-[var(--ka-text)] transition-colors hover:bg-[var(--ka-surface-elevated)]"
            >
              <span>Explore Learning Paths</span>
            </Link>
          </div>
        </div>

        {/* Compact Workspace Preview */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)]">
            <div className="flex items-center justify-between border-b border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-3 py-2 text-xs">
              <div className="flex items-center gap-2 font-mono text-[var(--ka-text-muted)]">
                <Terminal className="h-3.5 w-3.5 text-emerald-500" />
                <span>#3 The Zombie Process</span>
                <span className="text-[var(--ka-text-subtle)]">/</span>
                <span className="text-[var(--ka-text)]">zombie.c</span>
              </div>
              <Link
                to="/problems/the-zombie-process"
                className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-500 hover:bg-emerald-500/20"
              >
                <Play className="h-3 w-3" />
                <span>Open Workspace</span>
              </Link>
            </div>

            <div className="grid divide-y divide-[var(--ka-border)] sm:grid-cols-12 sm:divide-x sm:divide-y-0">
              <div className="p-3 font-mono text-[11px] leading-5 text-[var(--ka-text-muted)] sm:col-span-7 bg-[var(--ka-code-bg)]">
                <div>
                  <span className="text-[var(--ka-text-subtle)]">14 </span>
                  <span className="text-sky-400">pid_t</span> pid = fork();
                </div>
                <div>
                  <span className="text-[var(--ka-text-subtle)]">15 </span>
                  <span className="text-purple-400">if</span> (pid == 0) {'{'} _exit(0); {'}'}
                </div>
                <div className="bg-emerald-500/10 text-[var(--ka-text)]">
                  <span className="text-[var(--ka-text-subtle)]">16 </span>
                  <span className="text-sky-400">int</span> status = 0;
                </div>
                <div className="bg-emerald-500/10 text-[var(--ka-text)]">
                  <span className="text-[var(--ka-text-subtle)]">17 </span>
                  waitpid(pid, &amp;status, 0);
                </div>
                <div>
                  <span className="text-[var(--ka-text-subtle)]">18 </span>
                  <span className="text-[var(--ka-text-subtle)]">// child reaped from /proc</span>
                </div>
              </div>

              <div className="space-y-2 p-3 text-xs sm:col-span-5">
                <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ka-text-subtle)]">
                  Process Tree Simulation
                </div>
                <div className="space-y-1.5 font-mono text-[11px]">
                  <div className="flex items-center justify-between rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2 py-1">
                    <span>parent (2103)</span>
                    <span className="text-emerald-500">S (running)</span>
                  </div>
                  <div className="ml-3 flex items-center justify-between rounded border border-amber-500/30 bg-amber-500/10 px-2 py-1">
                    <span>child (2104)</span>
                    <span className="text-amber-500">Z &lt;defunct&gt;</span>
                  </div>
                  <div className="ml-3 flex items-center justify-between rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-1">
                    <span>waitpid(2104)</span>
                    <span className="text-emerald-500">reaped</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Featured Challenges */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[var(--ka-text)]">Featured Challenges</h2>
            <p className="text-xs text-[var(--ka-text-muted)]">
              Curated systems problems spanning syscalls, process lifecycles, virtual memory, and kernel modules.
            </p>
          </div>
          <Link
            to="/problems"
            className="inline-flex items-center gap-1 font-mono text-xs text-emerald-500 hover:underline"
          >
            <span>All 15 challenges</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-4">
          {featuredProblems.map((problem) => (
            <Link
              key={problem.slug}
              to={`/problems/${problem.slug}`}
              className="group flex flex-col justify-between rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4 transition-colors hover:border-[var(--ka-border-strong)] hover:bg-[var(--ka-surface-elevated)]/60"
            >
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[var(--ka-text-subtle)]">
                    #{problem.id}
                  </span>
                  <DifficultyBadge difficulty={problem.difficulty} />
                </div>
                <h3 className="text-sm font-semibold text-[var(--ka-text)] group-hover:text-emerald-500">
                  {problem.title}
                </h3>
                <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">
                  {problem.shortSummary}
                </p>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-[var(--ka-border)] pt-2.5 text-[11px]">
                <span className="text-[var(--ka-text-subtle)]">{problem.category}</span>
                <ChallengeTypeBadge type={problem.challengeType} />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Linux Engineering Categories */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--ka-text)]">
            Linux Engineering Categories
          </h2>
          <p className="text-xs text-[var(--ka-text-muted)]">
            12 systems domains modeled for progressive mastery. Categories with zero items are reserved for upcoming problem drops.
          </p>
        </div>

        <div className="grid gap-2.5 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {categoryCounts.map((cat) => (
            <Link
              key={cat.name}
              to={`/problems?category=${encodeURIComponent(cat.name)}`}
              className="flex items-center justify-between rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-3.5 py-2.5 text-xs transition-colors hover:border-[var(--ka-border-strong)] hover:bg-[var(--ka-surface-elevated)]"
            >
              <span className="font-medium text-[var(--ka-text)]">{cat.name}</span>
              <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
                {cat.count} {cat.count === 1 ? 'problem' : 'problems'}
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Platform Workflow */}
      <section className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-[var(--ka-text)]">How KernelArena Works</h2>
          <p className="text-xs text-[var(--ka-text-muted)]">
            Designed around real Linux debugging and systems programming workflows.
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-4">
          {[
            {
              icon: Layers,
              step: '01',
              title: 'Select a System Problem',
              desc: 'Filter by subsystem, difficulty, or challenge mode (Implement, Debug, Optimize, Explore).',
            },
            {
              icon: FolderGit2,
              step: '02',
              title: 'Inspect Starter Source',
              desc: 'Review multi-file C, Makefile, and kernel log artifacts in a resizable Monaco workspace.',
            },
            {
              icon: Cpu,
              step: '03',
              title: 'Study Internals & Diagrams',
              desc: 'Use progressive hints, validation specs, and interactive state simulations like the process tree.',
            },
            {
              icon: ShieldCheck,
              step: '04',
              title: 'Isolated Sandbox (Next)',
              desc: 'Future iterations connect the ExecutionService to Linux containers and microVMs for live strace/Valgrind grading.',
            },
          ].map((item) => {
            const Icon = item.icon
            return (
              <div
                key={item.step}
                className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-4 w-4 text-emerald-500" />
                  <span className="font-mono text-xs text-[var(--ka-text-subtle)]">{item.step}</span>
                </div>
                <h3 className="text-sm font-semibold text-[var(--ka-text)]">{item.title}</h3>
                <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">{item.desc}</p>
              </div>
            )
          })}
        </div>
      </section>
    </div>
  )
}
