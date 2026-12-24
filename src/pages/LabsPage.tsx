import { ArrowRight, Container, Cpu, Terminal } from 'lucide-react'
import { Link } from 'react-router-dom'

export function LabsPage() {
  return (
    <div className="mx-auto max-w-[1000px] space-y-6 px-4 py-10">
      <div className="space-y-2">
        <div className="font-mono text-xs text-[var(--ka-accent)]">Roadmap • Preview</div>
        <h1 className="text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
          Interactive Linux Labs
        </h1>
        <p className="text-sm text-[var(--ka-text-muted)]">
          Ephemeral, browser-accessible Linux microVMs and root-capable sandboxes are planned for
          future KernelLabs releases. Local Docker execution is available today for the first three
          user-space challenges.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {[
          {
            icon: Container,
            title: 'User-Space Containers',
            desc: 'Hardened unprivileged Linux containers for GCC compilation, POSIX processes, and automated validation.',
          },
          {
            icon: Cpu,
            title: 'KVM / Firecracker MicroVMs',
            desc: 'Dedicated Linux LTS kernels for loading .ko modules, inspecting dmesg, and eBPF probes.',
          },
          {
            icon: Terminal,
            title: 'Live PTY Streaming',
            desc: 'Bidirectional xterm.js sessions connected to container PTYs over WebSockets.',
          },
        ].map((item) => {
          const Icon = item.icon
          return (
            <div
              key={item.title}
              className="rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4 space-y-2"
            >
              <Icon className="h-4 w-4 text-[var(--ka-accent)]" />
              <h2 className="text-sm font-semibold text-[var(--ka-text)]">{item.title}</h2>
              <p className="text-xs leading-relaxed text-[var(--ka-text-muted)]">{item.desc}</p>
            </div>
          )
        })}
      </div>

      <div className="flex flex-col justify-between gap-4 rounded-md border border-[var(--ka-border)] bg-[var(--ka-surface)] p-5 sm:flex-row sm:items-center">
        <div>
          <h3 className="text-sm font-semibold text-[var(--ka-text)]">
            Try the Workspace &amp; Zombie Process Simulation
          </h3>
          <p className="mt-1 text-xs text-[var(--ka-text-muted)]">
            Explore the Monaco editor, terminal interface, and interactive Zombie Process lifecycle
            visualizer.
          </p>
        </div>
        <Link
          to="/problems/the-zombie-process"
          className="inline-flex shrink-0 items-center gap-2 rounded bg-[var(--ka-accent)] px-3.5 py-2 text-xs font-medium text-[#080909] transition-colors hover:bg-[#4ADE80]"
        >
          <span>Open Zombie Process</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  )
}
