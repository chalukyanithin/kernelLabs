import { AlertTriangle, CheckCircle2, Cpu, RotateCcw } from 'lucide-react'
import { useState } from 'react'

type PointerState = 'null' | 'live' | 'dangling'

const HEAP_ADDRESS = '0x55a8f2a012a0'
const NULL_ADDRESS = '0x000000000000'
const STACK_PTR_ADDR = '0x7ffd84c19a38'

function toLittleEndianBytes(value: number): string[] {
  const buf = new ArrayBuffer(4)
  const view = new DataView(buf)
  view.setInt32(0, value | 0, true)
  return Array.from({ length: 4 }, (_, i) =>
    view.getUint8(i).toString(16).padStart(2, '0').toUpperCase(),
  )
}

export function MemoryPlayground() {
  const [pointerState, setPointerState] = useState<PointerState>('null')
  const [heapValue, setHeapValue] = useState<number | null>(null)
  const [inputValue, setInputValue] = useState<string>('42')
  const [statusMessage, setStatusMessage] = useState<string>(
    'No live heap allocation in this simplified model.',
  )
  const [statusKind, setStatusKind] = useState<'neutral' | 'ok' | 'error'>('neutral')
  const [events, setEvents] = useState<string[]>([
    'init: int *ptr = NULL; (stack slot @ 0x7ffd84c19a38)',
  ])

  const pushEvent = (entry: string) => {
    setEvents((prev) => [entry, ...prev].slice(0, 6))
  }

  const handleMalloc = () => {
    setPointerState('live')
    setHeapValue(null)
    setStatusKind('ok')
    setStatusMessage(
      `Allocated 4 bytes on the heap at ${HEAP_ADDRESS} (uninitialized bytes until written).`,
    )
    pushEvent(`malloc(4) -> ${HEAP_ADDRESS}`)
  }

  const handleFreeNull = () => {
    if (pointerState === 'null') {
      setStatusKind('neutral')
      setStatusMessage('free(NULL) is a guaranteed no-op; ptr remains NULL.')
      pushEvent('free(NULL) -> no-op')
      return
    }
    setPointerState('null')
    setHeapValue(null)
    setStatusKind('neutral')
    setStatusMessage('Heap chunk freed and ptr reset to NULL. No live heap allocation.')
    pushEvent('free(ptr); ptr = NULL;')
  }

  const handleFreeDangling = () => {
    if (pointerState !== 'live') {
      setStatusKind('error')
      setStatusMessage(
        pointerState === 'dangling'
          ? 'Double-free! ptr was already freed without resetting to NULL.'
          : 'Nothing to free: ptr is NULL.',
      )
      pushEvent(pointerState === 'dangling' ? 'free(ptr) -> DOUBLE FREE!' : 'free(NULL) -> no-op')
      return
    }
    setPointerState('dangling')
    setStatusKind('error')
    setStatusMessage(
      `Chunk freed, but ptr STILL holds ${HEAP_ADDRESS} (dangling pointer).`,
    )
    pushEvent(`free(ptr); // DANGLING: ptr still ${HEAP_ADDRESS}`)
  }

  const handleStoreValue = () => {
    const parsed = Number.parseInt(inputValue, 10)
    if (Number.isNaN(parsed)) {
      setStatusKind('error')
      setStatusMessage('Enter a valid 32-bit signed integer to store through *ptr.')
      return
    }

    if (pointerState === 'null') {
      setStatusKind('error')
      setStatusMessage(
        'SIGSEGV (Segmentation Fault): Cannot dereference NULL (0x000000000000). Call malloc(4) first.',
      )
      pushEvent(`*ptr = ${parsed}; -> SIGSEGV (NULL dereference)`)
      return
    }

    if (pointerState === 'dangling') {
      setStatusKind('error')
      setStatusMessage(
        `Undefined Behavior (Use-After-Free): ptr still points to freed chunk ${HEAP_ADDRESS}!`,
      )
      pushEvent(`*ptr = ${parsed}; -> USE-AFTER-FREE on ${HEAP_ADDRESS}`)
      return
    }

    const int32 = parsed | 0
    setHeapValue(int32)
    setStatusKind('ok')
    setStatusMessage(`Stored ${int32} (4 bytes, little-endian) at ${HEAP_ADDRESS}.`)
    pushEvent(`*ptr = ${int32};`)
  }

  const handleReset = () => {
    setPointerState('null')
    setHeapValue(null)
    setInputValue('42')
    setStatusKind('neutral')
    setStatusMessage('No live heap allocation in this simplified model.')
    setEvents(['reset: int *ptr = NULL;'])
  }

  const ptrDisplayAddr = pointerState === 'null' ? NULL_ADDRESS : HEAP_ADDRESS
  const bytes =
    pointerState === 'live' && heapValue !== null
      ? toLittleEndianBytes(heapValue)
      : pointerState === 'live'
        ? ['??', '??', '??', '??']
        : ['--', '--', '--', '--']

  return (
    <div className="space-y-4 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ka-border)] pb-3">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[var(--ka-accent)]" />
            <h3 className="text-sm font-semibold text-[var(--ka-text)]">Memory Playground</h3>
            <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">Lesson 1</span>
          </div>
          <p className="mt-0.5 text-[11px] text-[var(--ka-text-muted)]">
            Conceptual educational simulation of a C stack pointer and 4-byte heap allocation (not live process telemetry).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleMalloc}
            className="rounded border border-[var(--ka-accent)]/60 bg-[var(--ka-accent-muted)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--ka-accent-hi)] transition-colors hover:bg-[var(--ka-accent)]/20"
          >
            malloc(4)
          </button>
          <button
            type="button"
            onClick={handleFreeNull}
            className="rounded border border-[var(--ka-border-strong)] bg-[var(--ka-bg)] px-2.5 py-1 font-mono text-xs text-[var(--ka-text)] transition-colors hover:border-[var(--ka-accent)]"
          >
            free + NULL
          </button>
          <button
            type="button"
            onClick={handleFreeDangling}
            className="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 font-mono text-xs text-amber-400 transition-colors hover:bg-amber-500/20"
          >
            free (dangling)
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 py-1 font-mono text-xs text-[var(--ka-text-muted)] transition-colors hover:text-[var(--ka-text)]"
          >
            <RotateCcw className="h-3 w-3" />
            Reset
          </button>
        </div>
      </div>

      {/* Store value bar */}
      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[11px] font-medium text-[var(--ka-text-muted)]">
            Value to store through the pointer
          </span>
          <input
            type="number"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            className="h-8 w-44 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 font-mono text-xs text-[var(--ka-text)] focus:border-[var(--ka-accent)] focus:outline-none"
          />
        </label>
        <button
          type="button"
          onClick={handleStoreValue}
          className="h-8 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface-elevated)] px-3 font-mono text-xs font-medium text-[var(--ka-text)] transition-colors hover:border-[var(--ka-accent)]"
        >
          *ptr = value
        </button>
      </div>

      {/* Status banner */}
      <div
        className={`flex items-center gap-2 rounded border px-3 py-2 text-xs ${
          statusKind === 'ok'
            ? 'border-[var(--ka-accent)]/40 bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
            : statusKind === 'error'
              ? 'border-red-500/40 bg-red-500/10 text-red-400'
              : 'border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-text-muted)]'
        }`}
      >
        {statusKind === 'ok' ? (
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
        ) : statusKind === 'error' ? (
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
        ) : null}
        <span>{statusMessage}</span>
      </div>

      {/* Stack vs Heap Visualization */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--ka-text)]">Stack Frame (main)</span>
            <span className="font-mono text-[var(--ka-text-subtle)]">{STACK_PTR_ADDR}</span>
          </div>
          <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-2.5">
            <div className="flex items-center justify-between">
              <code className="font-mono text-xs text-[var(--ka-text)]">int *ptr</code>
              <span
                className={`font-mono text-[10px] font-semibold uppercase ${
                  pointerState === 'live'
                    ? 'text-[var(--ka-accent-hi)]'
                    : pointerState === 'dangling'
                      ? 'text-red-400'
                      : 'text-[var(--ka-text-subtle)]'
                }`}
              >
                {pointerState}
              </span>
            </div>
            <div className="mt-1.5 font-mono text-xs text-[var(--ka-text-muted)]">
              value: <span className="text-[var(--ka-text)]">{ptrDisplayAddr}</span>
            </div>
          </div>
        </div>

        <div className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--ka-text)]">Heap Arena (4-byte int)</span>
            <span className="font-mono text-[var(--ka-text-subtle)]">{HEAP_ADDRESS}</span>
          </div>

          <div
            className={`rounded border p-2.5 transition-colors ${
              pointerState === 'live'
                ? 'border-[var(--ka-accent)]/50 bg-[var(--ka-accent-muted)]'
                : pointerState === 'dangling'
                  ? 'border-red-500/40 bg-red-500/5'
                  : 'border-dashed border-[var(--ka-border)] bg-[var(--ka-surface)]'
            }`}
          >
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-mono text-[var(--ka-text-muted)]">
                {pointerState === 'live'
                  ? heapValue !== null
                    ? `*ptr = ${heapValue}`
                    : 'Allocated (uninitialized)'
                  : pointerState === 'dangling'
                    ? 'Freed chunk (freelist)'
                    : 'Unallocated'}
              </span>
              <span className="font-mono text-[10px] text-[var(--ka-text-subtle)]">
                little-endian
              </span>
            </div>

            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {bytes.map((b, idx) => (
                <div
                  key={idx}
                  className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] py-1 text-center font-mono text-xs text-[var(--ka-text)]"
                >
                  <div className="text-[9px] text-[var(--ka-text-subtle)]">+{idx}</div>
                  <div>{b}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Operation trace */}
      <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3">
        <div className="text-[11px] font-semibold text-[var(--ka-text-muted)]">Execution Trace</div>
        <ul className="mt-1.5 space-y-1 font-mono text-[11px] text-[var(--ka-text-subtle)]">
          {events.map((ev, idx) => (
            <li key={idx} className={idx === 0 ? 'text-[var(--ka-text)]' : ''}>
              {idx === 0 ? '› ' : '  '}
              {ev}
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
