import { Pause, Play, RotateCcw, SkipBack, SkipForward } from 'lucide-react'
import { useEffect, useState } from 'react'

interface SimProcess {
  pid: number
  ppid: number
  name: string
  stat: 'R' | 'S' | 'Z'
  comm: string
  resources: string
}

interface SimStep {
  title: string
  syscall: string
  explanation: string
  processes: SimProcess[]
}

const SIMULATION_STEPS: SimStep[] = [
  {
    title: '1. Parent Process Running',
    syscall: 'main() executing in PID 2103',
    explanation:
      'The parent process (PID 2103) is running normally in user space before calling fork().',
    processes: [
      {
        pid: 2103,
        ppid: 1840,
        name: 'parent',
        stat: 'R',
        comm: 'zombie_demo',
        resources: 'VM + FDs active',
      },
    ],
  },
  {
    title: '2. fork() Spawns Child Process',
    syscall: 'fork() -> returns 2104 in parent, 0 in child',
    explanation:
      'The kernel duplicates the parent task_struct to create child PID 2104. Both processes are runnable.',
    processes: [
      {
        pid: 2103,
        ppid: 1840,
        name: 'parent',
        stat: 'S',
        comm: 'zombie_demo',
        resources: 'VM + FDs active',
      },
      {
        pid: 2104,
        ppid: 2103,
        name: 'child',
        stat: 'R',
        comm: 'zombie_demo',
        resources: 'CoW VM + FDs active',
      },
    ],
  },
  {
    title: '3. Child Exits -> Zombie State (Z)',
    syscall: '_exit(0) in PID 2104 (parent has not called waitpid)',
    explanation:
      'Child 2104 terminates. Its memory and file descriptors are freed, but its task_struct stays in the process table as Z <defunct> holding exit code 0.',
    processes: [
      {
        pid: 2103,
        ppid: 1840,
        name: 'parent',
        stat: 'S',
        comm: 'zombie_demo (sleeping)',
        resources: 'VM + FDs active',
      },
      {
        pid: 2104,
        ppid: 2103,
        name: 'child',
        stat: 'Z',
        comm: 'zombie_demo <defunct>',
        resources: 'VM freed; task_struct retained',
      },
    ],
  },
  {
    title: '4. Parent Calls waitpid(2104, &status, 0)',
    syscall: 'wait4(2104, &status, 0, NULL) -> returns 2104',
    explanation:
      'The parent invokes waitpid(). The kernel copies the child exit status (0) into status and sends SIGCHLD cleanup.',
    processes: [
      {
        pid: 2103,
        ppid: 1840,
        name: 'parent',
        stat: 'R',
        comm: 'zombie_demo (reaping)',
        resources: 'Collected exit=0',
      },
      {
        pid: 2104,
        ppid: 2103,
        name: 'child',
        stat: 'Z',
        comm: 'reaping in progress...',
        resources: 'Releasing task_struct',
      },
    ],
  },
  {
    title: '5. Child Removed from Process Table',
    syscall: 'PID 2104 slot freed',
    explanation:
      'The child task_struct is deallocated. Zero zombie entries remain in the Linux process table.',
    processes: [
      {
        pid: 2103,
        ppid: 1840,
        name: 'parent',
        stat: 'R',
        comm: 'zombie_demo',
        resources: 'Clean process table',
      },
    ],
  },
]

export function ZombieProcessTreeSim() {
  const [stepIndex, setStepIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)

  useEffect(() => {
    if (!isPlaying) return
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= SIMULATION_STEPS.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, 1800)
    return () => window.clearInterval(timer)
  }, [isPlaying])

  const step = SIMULATION_STEPS[stepIndex]

  const statBadgeClass = (stat: SimProcess['stat']) => {
    if (stat === 'Z') {
      return 'border-amber-500/40 bg-amber-500/15 text-amber-400'
    }
    if (stat === 'R') {
      return 'border-emerald-500/40 bg-emerald-500/15 text-emerald-400'
    }
    return 'border-sky-500/40 bg-sky-500/15 text-sky-400'
  }

  return (
    <div className="flex h-full flex-col overflow-y-auto bg-[var(--ka-bg)] p-3 space-y-3">
      {/* Header + Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-3 py-2">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-[var(--ka-text)]">
              Process Tree Lifecycle Simulation
            </span>
            <span className="rounded border border-amber-500/30 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-500">
              Simulation (Not Live Linux Telemetry)
            </span>
          </div>
          <div className="font-mono text-[11px] text-[var(--ka-text-muted)]">
            Step {stepIndex + 1} / {SIMULATION_STEPS.length}: {step.title}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setIsPlaying(false)
              setStepIndex((i) => Math.max(0, i - 1))
            }}
            disabled={stepIndex === 0}
            aria-label="Previous step"
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] p-1.5 text-[var(--ka-text)] disabled:opacity-40"
          >
            <SkipBack className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (stepIndex >= SIMULATION_STEPS.length - 1) {
                setStepIndex(0)
              }
              setIsPlaying((p) => !p)
            }}
            aria-label={isPlaying ? 'Pause simulation' : 'Play simulation'}
            className="inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-xs font-medium text-emerald-500 hover:bg-emerald-500/20"
          >
            {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{isPlaying ? 'Pause' : 'Play'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false)
              setStepIndex((i) => Math.min(SIMULATION_STEPS.length - 1, i + 1))
            }}
            disabled={stepIndex >= SIMULATION_STEPS.length - 1}
            aria-label="Next step"
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] p-1.5 text-[var(--ka-text)] disabled:opacity-40"
          >
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false)
              setStepIndex(0)
            }}
            aria-label="Reset simulation"
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] p-1.5 text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Explanation Banner */}
      <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-3 text-xs space-y-1">
        <div className="font-mono text-[11px] text-emerald-500">$ {step.syscall}</div>
        <p className="text-[var(--ka-text-muted)]">{step.explanation}</p>
      </div>

      {/* Tree + Simulated ps Output */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-3 space-y-2">
          <div className="font-mono text-[11px] uppercase tracking-wider text-[var(--ka-text-subtle)]">
            Simulated Kernel Process Tree
          </div>
          <div className="space-y-2 font-mono text-xs">
            {step.processes.map((proc, idx) => (
              <div
                key={proc.pid}
                className={`rounded border p-2.5 ${
                  idx > 0 ? 'ml-6 border-l-2' : ''
                } ${
                  proc.stat === 'Z'
                    ? 'border-amber-500/40 bg-amber-500/5'
                    : 'border-[var(--ka-border)] bg-[var(--ka-bg)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[var(--ka-text)]">
                    {proc.name} (PID {proc.pid})
                  </span>
                  <span className={`rounded border px-1.5 py-0.5 text-[10px] ${statBadgeClass(proc.stat)}`}>
                    STAT: {proc.stat}
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px] text-[var(--ka-text-subtle)]">
                  <span>PPID: {proc.ppid}</span>
                  <span>{proc.resources}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded border border-[var(--ka-border)] bg-[#0b0d10] p-3 font-mono text-[11px] text-neutral-300 space-y-2">
          <div className="text-[10px] uppercase tracking-wider text-neutral-500">
            Simulated `ps -eo pid,ppid,stat,comm`
          </div>
          <div className="space-y-1">
            <div className="text-neutral-500">  PID  PPID STAT COMMAND</div>
            {step.processes.map((proc) => (
              <div
                key={proc.pid}
                className={proc.stat === 'Z' ? 'text-amber-400' : 'text-emerald-400'}
              >
                {String(proc.pid).padStart(5, ' ')} {String(proc.ppid).padStart(5, ' ')}{' '}
                {proc.stat.padEnd(4, ' ')} {proc.comm}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
