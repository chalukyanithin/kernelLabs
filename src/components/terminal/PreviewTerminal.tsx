import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import { AlertCircle } from 'lucide-react'
import { useEffect, useRef } from 'react'

interface PreviewTerminalProps {
  problemSlug: string
  environmentLabel: string
}

export function PreviewTerminal({ problemSlug, environmentLabel }: PreviewTerminalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const term = new Terminal({
      cursorBlink: false,
      disableStdin: false,
      fontSize: 12,
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
      theme: {
        background: '#0b0d10',
        foreground: '#d1d5db',
        cursor: '#22c55e',
        selectionBackground: 'rgba(34, 197, 94, 0.25)',
      },
      rows: 10,
    })

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(container)

    try {
      fitAddon.fit()
    } catch {
      // Ignore initial layout timing edge cases
    }

    term.writeln('\x1b[1;33m[KernelArena Terminal Preview]\x1b[0m')
    term.writeln(
      'Status: \x1b[33mNot connected to a live Linux environment yet.\x1b[0m',
    )
    term.writeln(`Target profile: ${environmentLabel} (problem: ${problemSlug})`)
    term.writeln(
      'Next iteration: interactive PTY shell connected to isolated container/microVM.',
    )
    term.write('\r\n\x1b[90mpreview@kernelarena:~$ \x1b[0m')

    const disposable = term.onData((data) => {
      if (data === '\r') {
        term.write(
          '\r\n\x1b[33m[unavailable]\x1b[0m Live Linux execution is not connected in Iteration 1.\r\n\x1b[90mpreview@kernelarena:~$ \x1b[0m',
        )
      }
    })

    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit()
      } catch {
        // Ignore resize errors during unmount
      }
    })
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      disposable.dispose()
      term.dispose()
    }
  }, [problemSlug, environmentLabel])

  return (
    <div className="flex h-full flex-col bg-[#0b0d10]">
      <div className="flex items-center justify-between border-b border-amber-500/20 bg-amber-500/10 px-3 py-1.5 text-[11px] text-amber-300">
        <span className="inline-flex items-center gap-1.5 font-mono">
          <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
          <span>Preview Terminal — Not connected to a real Linux environment yet</span>
        </span>
        <span className="hidden font-mono text-[10px] text-amber-400/80 sm:inline">
          ExecutionService: Unavailable
        </span>
      </div>
      <div ref={containerRef} className="min-h-0 flex-1 overflow-hidden" />
    </div>
  )
}
