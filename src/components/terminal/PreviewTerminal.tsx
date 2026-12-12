import { FitAddon } from '@xterm/addon-fit'
import { Terminal } from '@xterm/xterm'
import { AlertCircle, RefreshCw, RotateCcw, Wifi } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { executionService } from '../../services/executionService'
import type { ExecutionSession, ExecutionSessionState } from '../../types/execution'

interface PreviewTerminalProps {
  problemSlug: string
  session: ExecutionSession | null
  isAvailableProblem: boolean
}

export function PreviewTerminal({
  problemSlug,
  session,
  isAvailableProblem,
}: PreviewTerminalProps) {
  const containerRef = useRef<HTMLDivElement | null>(null)
  const termRef = useRef<Terminal | null>(null)
  const [wsState, setWsState] = useState<ExecutionSessionState>(
    executionService.isAvailable ? 'connecting' : 'unavailable',
  )
  const [statusDetail, setStatusDetail] = useState<string>('')
  const [reconnectNonce, setReconnectNonce] = useState(0)

  const canConnectLive =
    executionService.isAvailable &&
    isAvailableProblem &&
    Boolean(session?.sessionId) &&
    (session?.state === 'ready' || session?.state === 'running')

  useEffect(() => {
    const container = containerRef.current
    if (!container) return

    const term = new Terminal({
      cursorBlink: canConnectLive,
      disableStdin: false,
      fontSize: 12,
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
      theme: {
        background: '#080909',
        foreground: '#F5F5F5',
        cursor: '#22C55E',
        selectionBackground: 'rgba(34, 197, 94, 0.25)',
      },
      rows: 10,
    })
    termRef.current = term

    const fitAddon = new FitAddon()
    term.loadAddon(fitAddon)
    term.open(container)

    try {
      fitAddon.fit()
    } catch {
      // Ignore initial layout timing edge cases
    }

    if (!canConnectLive) {
      setWsState(executionService.isAvailable ? (session?.state ?? 'disconnected') : 'unavailable')
      term.writeln('\x1b[1;32m[KernelLabs Terminal Preview]\x1b[0m')
      if (!executionService.isAvailable) {
        term.writeln('Status: \x1b[33mPreview mode (execution backend not connected).\x1b[0m')
        term.writeln('Configure VITE_EXECUTION_API_URL locally to attach a live Linux container.')
      } else if (!isAvailableProblem) {
        term.writeln(`Challenge '${problemSlug}' is preview-only; live execution is disabled.`)
      } else {
        term.writeln(`Session state: ${session?.state ?? 'connecting'} (${session?.environmentLabel ?? ''})`)
      }
      term.write('\r\n\x1b[90mpreview@kernellabs:~$ \x1b[0m')

      const disposable = term.onData((data) => {
        if (data === '\r') {
          term.write(
            '\r\n\x1b[33m[preview]\x1b[0m Live container terminal is not active for this session.\r\n\x1b[90mpreview@kernellabs:~$ \x1b[0m',
          )
        }
      })

      const resizeObserver = new ResizeObserver(() => {
        try {
          fitAddon.fit()
        } catch {
          // Ignore
        }
      })
      resizeObserver.observe(container)

      return () => {
        resizeObserver.disconnect()
        disposable.dispose()
        term.dispose()
        termRef.current = null
      }
    }

    const sessionId = session!.sessionId
    const unsubOutput = executionService.onTerminalOutput(sessionId, (chunk) => {
      term.write(chunk)
    })

    const unsubStatus = executionService.onTerminalStatus
      ? executionService.onTerminalStatus(sessionId, (state, detail) => {
          setWsState(state)
          if (detail) setStatusDetail(detail)
        })
      : () => {}

    const inputDisposable = term.onData((data) => {
      void executionService.sendTerminalInput(sessionId, data)
    })

    const resizeObserver = new ResizeObserver(() => {
      try {
        fitAddon.fit()
        void executionService.resizeTerminal(sessionId, term.cols, term.rows)
      } catch {
        // Ignore
      }
    })
    resizeObserver.observe(container)

    return () => {
      resizeObserver.disconnect()
      inputDisposable.dispose()
      unsubOutput()
      unsubStatus()
      term.dispose()
      termRef.current = null
    }
  }, [
    canConnectLive,
    problemSlug,
    isAvailableProblem,
    session?.sessionId,
    session?.state,
    session?.environmentLabel,
    reconnectNonce,
  ])

  const handleResetTerminal = () => {
    termRef.current?.clear()
    if (canConnectLive && session?.sessionId) {
      void executionService.sendTerminalInput(session.sessionId, '\r')
    }
  }

  return (
    <div className="flex h-full flex-col bg-[#080909]">
      <div
        className={`flex items-center justify-between border-b px-3 py-1.5 text-[11px] ${
          canConnectLive && wsState === 'ready'
            ? 'border-[#22C55E]/25 bg-[#22C55E]/10 text-[#4ADE80]'
            : 'border-amber-500/20 bg-amber-500/10 text-amber-300'
        }`}
      >
        <span className="inline-flex items-center gap-1.5 font-mono">
          {canConnectLive && wsState === 'ready' ? (
            <Wifi className="h-3.5 w-3.5 text-[#22C55E]" />
          ) : (
            <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
          )}
          <span>
            {canConnectLive
              ? `Container PTY (${wsState})${statusDetail ? ` — ${statusDetail}` : ''}`
              : 'Preview Terminal — Local execution backend not connected'}
          </span>
        </span>

        <div className="flex items-center gap-2">
          {canConnectLive && (
            <>
              <button
                type="button"
                onClick={() => setReconnectNonce((n) => n + 1)}
                title="Reconnect terminal"
                className="inline-flex items-center gap-1 rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] hover:bg-white/10"
              >
                <RefreshCw className="h-2.5 w-2.5" />
                <span>Reconnect</span>
              </button>
              <button
                type="button"
                onClick={handleResetTerminal}
                title="Clear terminal"
                className="inline-flex items-center gap-1 rounded border border-white/15 px-1.5 py-0.5 font-mono text-[10px] hover:bg-white/10"
              >
                <RotateCcw className="h-2.5 w-2.5" />
                <span>Clear</span>
              </button>
            </>
          )}
        </div>
      </div>
      <div ref={containerRef} className="min-h-0 flex-1 overflow-hidden" />
    </div>
  )
}
