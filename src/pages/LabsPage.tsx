import { ArrowRight, Container, Cpu, Terminal } from 'lucide-react'
import { Link } from 'react-router-dom'
import { FutureBadge } from '../components/common/Badges'

export function LabsPage() {
  return (
    <div className="mx-auto max-w-[1000px] space-y-6 px-4 py-8">
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-semibold text-[var(--ka-text)]">Interactive Linux Labs</h1>
          <FutureBadge label="Future Iteration" />
        </div>
        <p className="text-sm text-[var(--ka-text-muted)]">
          Ephemeral, browser-accessible Linux microVMs and root-capable sandboxes are planned for
          the next phase of KernelArena.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: Container,
            title: 'User-Space Containers',
            desc: 'Isolated rootless Linux environments for strace, Valgrind, gdb, and POSIX socket challenges.',
          },
          {
            icon: Cpu,
            title: 'KVM / Firecracker MicroVMs',
            desc: 'Dedicated Linux 6.6 LTS kernels for loading .ko modules, inspecting dmesg, and eBPF probes.',
          },
          {
            icon: Terminal,
            title: 'Live PTY Streaming',
            desc: 'Bidirectional xterm.js sessions connected to the ExecutionService backend over WebSockets.',
          },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4 space-y-2"
            >
              <Icon className="h-4 w-4 text-emerald-500" />
              <h2 className="text-sm font-semibold text-[var(--ka-text)]">{item.title}</h2>
              <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">{item.desc}</p>
            </div>
          )
        })}
      </div>

      <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ka-text)]">
            Try the Workspace &amp; Process Tree Simulation Today
          </h3>
          <p className="mt-1 text-xs text-[var(--ka-text-muted)]">
            Explore the Monaco editor, preview terminal, and interactive Zombie Process state visualizer.
          </p>
        </div>
        <Link
          to="/problems/the-zombie-process"
          className="inline-flex items-center gap-2 rounded border border-emerald-500 bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 shrink-0"
        >
          <span>Open Zombie Process</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  )
}
