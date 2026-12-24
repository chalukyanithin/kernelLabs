import { useEffect, useState } from 'react'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'
import type { PlaybackSpeed } from '../../types/visualization'
import { VisualizationShell } from './VisualizationShell'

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
    title: '1. Parent Process Created',
    syscall: 'execve("./zombie_demo", ...) -> PID 2103',
    explanation:
      'The parent process (PID 2103) starts executing main() in user space with its own virtual address space and file descriptor table.',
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
    title: '2. Child Process Created via fork()',
    syscall: 'fork() -> returns 2104 in parent, 0 in child',
    explanation:
      'The kernel duplicates parent task_struct to create child PID 2104 with PPID 2103. Both processes share memory pages via Copy-on-Write.',
    processes: [
      {
        pid: 2103,
        ppid: 1840,
        name: 'parent',
        stat: 'R',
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
    title: '3. Child Terminates via _exit(0)',
    syscall: '_exit(0) in PID 2104',
    explanation:
      'Child 2104 finishes execution and invokes _exit(0). The kernel immediately closes its file descriptors and frees its user-space memory pages.',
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
        stat: 'Z',
        comm: 'zombie_demo (exiting)',
        resources: 'Freeing VM + FDs',
      },
    ],
  },
  {
    title: '4. Zombie State (STAT = Z)',
    syscall: 'Parent sleeping; waitpid() not yet called',
    explanation:
      'Because parent 2103 has not collected its exit code, PID 2104 remains in the kernel process table in state Z <defunct> holding its exit status.',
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
    title: '5. Parent Calls waitpid(2104, &status, 0)',
    syscall: 'wait4(2104, &status, 0, NULL) -> returns 2104',
    explanation:
      'Parent 2103 invokes waitpid(). The kernel delivers the child exit status (0) into status and marks the task_struct ready for release.',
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
        comm: 'reaping...',
        resources: 'Releasing task_struct',
      },
    ],
  },
  {
    title: '6. Child Reaped & Removed',
    syscall: 'PID 2104 slot freed from process table',
    explanation:
      'The child task_struct is deallocated. Zero zombie entries remain in the Linux process table while the parent continues running.',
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
  const { shouldAnimate } = useMotionPreferences()
  const [stepIndex, setStepIndex] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [speed, setSpeed] = useState<PlaybackSpeed>(1)

  useEffect(() => {
    if (!isPlaying) return
    const delayMs = Math.round(1800 / speed)
    const timer = window.setInterval(() => {
      setStepIndex((prev) => {
        if (prev >= SIMULATION_STEPS.length - 1) {
          setIsPlaying(false)
          return prev
        }
        return prev + 1
      })
    }, delayMs)
    return () => window.clearInterval(timer)
  }, [isPlaying, speed])

  const step = SIMULATION_STEPS[stepIndex]

  const statBadgeClass = (stat: SimProcess['stat']) => {
    if (stat === 'Z') return 'border-amber-500/40 bg-amber-500/15 text-amber-400'
    if (stat === 'R') return 'border-[var(--ka-accent)]/40 bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
    return 'border-sky-500/40 bg-sky-500/15 text-sky-400'
  }

  return (
    <VisualizationShell
      title="Process Tree Lifecycle Simulation"
      subtitle={`Step ${stepIndex + 1} / ${SIMULATION_STEPS.length}: ${step.title}`}
      stepIndex={stepIndex}
      totalSteps={SIMULATION_STEPS.length}
      isPlaying={isPlaying}
      speed={speed}
      onStepChange={(idx) => {
        setIsPlaying(false)
        setStepIndex(idx)
      }}
      onTogglePlay={() => {
        if (stepIndex >= SIMULATION_STEPS.length - 1) setStepIndex(0)
        setIsPlaying((p) => !p)
      }}
      onReset={() => {
        setIsPlaying(false)
        setStepIndex(0)
      }}
      onSpeedChange={setSpeed}
    >
      {/* Explanation */}
      <div className="rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] p-3 text-xs space-y-1">
        <div className="font-mono text-[11px] text-[var(--ka-accent)]">$ {step.syscall}</div>
        <p className="text-[var(--ka-text-muted)]">{step.explanation}</p>
      </div>

      {/* 2D Process Tree + Simulated ps */}
      <div className="grid gap-3 md:grid-cols-2">
        <div className="rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] p-3 space-y-2.5">
          <div className="text-[11px] font-medium text-[var(--ka-text-subtle)]">
            Simulated Kernel Process Table
          </div>
          <div className="space-y-2 font-mono text-xs">
            {step.processes.map((proc, idx) => (
              <div
                key={proc.pid}
                className={`rounded border p-2.5 ${shouldAnimate ? 'transition-all duration-200' : ''} ${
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
                  <span
                    className={`rounded border px-1.5 py-0.5 text-[10px] ${statBadgeClass(proc.stat)}`}
                  >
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

        <div className="rounded-md border border-[var(--ka-border)] bg-[#080909] p-3 font-mono text-[11px] text-[#F5F5F5] space-y-2">
          <div className="text-[10px] text-[#71717A]">
            Simulated `ps -eo pid,ppid,stat,comm`
          </div>
          <div className="space-y-1">
            <div className="text-[#71717A]">  PID  PPID STAT COMMAND</div>
            {step.processes.map((proc) => (
              <div
                key={proc.pid}
                className={proc.stat === 'Z' ? 'text-amber-400' : 'text-[var(--ka-accent-hi)]'}
              >
                {String(proc.pid).padStart(5, ' ')} {String(proc.ppid).padStart(5, ' ')}{' '}
                {proc.stat.padEnd(4, ' ')} {proc.comm}
              </div>
            ))}
          </div>
        </div>
      </div>
    </VisualizationShell>
  )
}
