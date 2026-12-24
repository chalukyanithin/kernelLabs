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
    ring: 'User Space · Ring 3',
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
    ring: 'Kernel Space · Ring 0',
    summary:
      'The kernel validates the user-space pointer, resolves file descriptor 1 in the process fdtable, and dispatches vfs_write().',
    artifact: 'entry_SYSCALL_64 -> ksys_write -> vfs_write',
  },
  {
    index: '04',
    name: 'Hardware',
    ring: 'CPU · Cache · RAM · I/O',
    summary:
      'CPU cores read page-table entries and cache lines from RAM, while DMA engines move bytes across PCIe to storage or NICs.',
    artifact: 'L1/L2/L3 Cache -> DRAM -> PCIe Root Complex',
  },
]

export function ExecutionJourneySection() {
  const [activeIdx, setActiveIdx] = useState(0)
  const { shouldAnimate } = useMotionPreferences()

  return (
    <section className="border-y border-[var(--ka-border)] bg-[var(--ka-surface)]/40 py-16">
      <div className="mx-auto max-w-[1440px] px-4 space-y-8">
        <div className="space-y-1.5">
          <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[var(--ka-text)]">
            From a line of C to silicon
          </h2>
          <p className="max-w-2xl text-sm text-[var(--ka-text-muted)]">
            Follow a conceptual <code className="font-mono text-[var(--ka-text)]">write()</code>{' '}
            request as it crosses the privilege boundary through the Linux kernel and hardware.
          </p>
        </div>

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* 4-Layer Timeline */}
          <div className="divide-y divide-[var(--ka-border)] border-y border-[var(--ka-border)] lg:col-span-7">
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
                  className={`w-full border-l-2 py-4 pl-4 pr-3 text-left transition-colors ${
                    isActive
                      ? 'border-l-[#22C55E] bg-[var(--ka-surface-elevated)]/60'
                      : 'border-l-transparent hover:bg-[var(--ka-surface)]/40'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono text-xs ${
                          isActive ? 'text-[var(--ka-accent)]' : 'text-[var(--ka-text-subtle)]'
                        }`}
                      >
                        {layer.index}
                      </span>
                      <span className="text-sm font-semibold text-[var(--ka-text)]">
                        {layer.name}
                      </span>
                    </div>
                    <span className="text-xs text-[var(--ka-text-subtle)]">{layer.ring}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[var(--ka-text-muted)]">
                    {layer.summary}
                  </p>
                </motion.button>
              )
            })}
          </div>

          {/* Active Layer Trace */}
          <div className="rounded-md border border-[var(--ka-border)] bg-[var(--ka-bg)] p-5 lg:sticky lg:top-20 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-[var(--ka-border)] pb-3">
              <span className="text-xs font-medium text-[var(--ka-accent)]">
                {LAYERS[activeIdx].name}
              </span>
              <span className="text-xs text-[var(--ka-text-subtle)]">
                {LAYERS[activeIdx].ring}
              </span>
            </div>

            <div className="mt-4 space-y-4">
              <div className="rounded bg-[#080909] p-3.5 font-mono text-xs text-[var(--ka-accent-hi)]">
                {LAYERS[activeIdx].artifact}
              </div>

              <div className="space-y-2">
                {LAYERS.map((layer, idx) => (
                  <div key={layer.index} className="flex items-center gap-2.5 text-xs">
                    <span
                      className={`h-1.5 w-1.5 rounded-full transition-colors ${
                        idx === activeIdx
                          ? 'bg-[var(--ka-accent)]'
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
