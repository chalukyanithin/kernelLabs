import { motion } from 'motion/react'
import { useState } from 'react'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'

interface ExecutionLayer {
  index: string
  name: string
  ring: string
  summary: string
  artifact: string
}

const LAYERS: ExecutionLayer[] = [
  {
    index: '01',
    name: 'Application',
    ring: 'User Space • Ring 3',
    summary:
      'Your C program prepares a stack buffer and invokes syscall(SYS_write, 1, buf, len) to bypass stdio buffering.',
    artifact: 'syscall(SYS_write, STDOUT_FILENO, buf, len);',
  },
  {
    index: '02',
    name: 'System Calls',
    ring: 'ABI Trap Boundary',
    summary:
      'The CPU transitions privilege levels via the syscall instruction (x86_64) or svc #0 (aarch64), passing arguments in registers.',
    artifact: 'rax=1 (SYS_write)  rdi=1  rsi=buf  rdx=len',
  },
  {
    index: '03',
    name: 'Linux Kernel',
    ring: 'Kernel Space • Ring 0',
    summary:
      'The kernel validates the user-space pointer, resolves file descriptor 1 in the process fdtable, and dispatches vfs_write().',
    artifact: 'entry_SYSCALL_64 -> ksys_write -> vfs_write',
  },
  {
    index: '04',
    name: 'Hardware',
    ring: 'CPU • Cache • RAM • I/O',
    summary:
      'CPU cores read page-table entries and cache lines from RAM, while DMA engines move bytes across PCIe to storage or NICs.',
    artifact: 'L1/L2/L3 Cache -> DRAM -> PCIe Root Complex',
  },
]

export function ExecutionJourneySection() {
  const [activeIdx, setActiveIdx] = useState(0)
  const { shouldAnimate } = useMotionPreferences()

  return (
    <section className="border-y border-[var(--ka-border)] bg-[var(--ka-surface)]/50 py-16">
      <div className="mx-auto max-w-[1440px] px-4 space-y-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div className="space-y-1.5">
            <div className="font-mono text-xs text-[#22C55E]">02 / Execution Path</div>
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--ka-text)]">
              From a line of C to silicon.
            </h2>
            <p className="max-w-2xl text-sm text-[var(--ka-text-muted)]">
              Follow a conceptual <code className="font-mono text-[var(--ka-text)]">write()</code>{' '}
              request as it crosses the privilege boundary through the Linux kernel and hardware.
            </p>
          </div>

          <div className="font-mono text-xs text-[var(--ka-text-subtle)]">
            Step {activeIdx + 1} / {LAYERS.length}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
          {/* 4-Layer Interactive Stack */}
          <div className="space-y-2 lg:col-span-7">
            {LAYERS.map((layer, idx) => {
              const isActive = idx === activeIdx
              return (
                <motion.button
                  key={layer.index}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  onViewportEnter={() => {
                    if (shouldAnimate) setActiveIdx(idx)
                  }}
                  viewport={{ amount: 0.7 }}
                  className={`w-full rounded-md border p-4 text-left transition-colors ${
                    isActive
                      ? 'border-[#22C55E] bg-[var(--ka-surface-elevated)]'
                      : 'border-[var(--ka-border)] bg-[var(--ka-bg)] hover:border-[var(--ka-border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono text-xs ${
                          isActive ? 'text-[#22C55E]' : 'text-[var(--ka-text-subtle)]'
                        }`}
                      >
                        {layer.index}
                      </span>
                      <span className="text-sm font-semibold text-[var(--ka-text)]">
                        {layer.name}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
                      {layer.ring}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[var(--ka-text-muted)]">
                    {layer.summary}
                  </p>
                </motion.button>
              )
            })}
          </div>

          {/* Active Layer Technical Trace */}
          <div className="rounded-md border border-[var(--ka-border)] bg-[var(--ka-bg)] p-5 lg:sticky lg:top-20 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--ka-border)] pb-3">
              <span className="font-mono text-xs text-[#22C55E]">
                Layer {LAYERS[activeIdx].index} Trace
              </span>
              <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
                {LAYERS[activeIdx].ring}
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded border border-[var(--ka-border)] bg-[#080909] p-3.5 font-mono text-xs text-[#4ADE80]">
                {LAYERS[activeIdx].artifact}
              </div>

              <div className="space-y-1.5">
                {LAYERS.map((layer, idx) => (
                  <div key={layer.index} className="flex items-center gap-2.5 text-xs">
                    <span
                      className={`h-2 w-2 rounded-full transition-colors ${
                        idx === activeIdx
                          ? 'bg-[#22C55E]'
                          : idx < activeIdx
                            ? 'bg-[#166534]'
                            : 'bg-[var(--ka-border-strong)]'
                      }`}
                    />
                    <span
                      className={
                        idx === activeIdx
                          ? 'font-medium text-[var(--ka-text)]'
                          : 'text-[var(--ka-text-subtle)]'
                      }
                    >
                      {layer.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
