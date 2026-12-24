import { RotateCcw } from 'lucide-react'
import { useState } from 'react'

interface MemoryCell {
  addr: string
  dec: number
  hex: string
}

const MEMORY_CELLS: MemoryCell[] = [
  { addr: '0x1000', dec: 65, hex: '0x41' },
  { addr: '0x1001', dec: 42, hex: '0x2A' },
  { addr: '0x1002', dec: 255, hex: '0xFF' },
  { addr: '0x1003', dec: 0, hex: '0x00' },
  { addr: '0x1004', dec: 16, hex: '0x10' },
  { addr: '0x1005', dec: 128, hex: '0x80' },
  { addr: '0x1006', dec: 10, hex: '0x0A' },
  { addr: '0x1007', dec: 32, hex: '0x20' },
]

export function MemoryExplorerDiagram() {
  const [selectedIndex, setSelectedIndex] = useState(0)
  const cell = MEMORY_CELLS[selectedIndex]
  const bits = cell.dec.toString(2).padStart(8, '0').split('')

  return (
    <div className="space-y-4 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[var(--ka-text)]">Memory Explorer</div>
        <span className="text-[11px] text-[var(--ka-text-subtle)]">
          Select any memory address to inspect its contents
        </span>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {MEMORY_CELLS.map((item, idx) => {
          const active = idx === selectedIndex
          return (
            <button
              key={item.addr}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`rounded border p-2 text-left transition-colors ${
                active
                  ? 'border-[var(--ka-accent)] bg-[var(--ka-accent-muted)]'
                  : 'border-[var(--ka-border)] bg-[var(--ka-bg)] hover:border-[var(--ka-border-strong)]'
              }`}
            >
              <div className="font-mono text-[10px] text-[var(--ka-text-subtle)]">{item.addr}</div>
              <div className="mt-1 font-mono text-sm font-semibold text-[var(--ka-text)]">
                {item.dec}
              </div>
              <div className="font-mono text-[10px] text-[var(--ka-accent-hi)]">{item.hex}</div>
            </button>
          )
        })}
      </div>

      <div className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="text-[var(--ka-text-muted)]">
            Binary representation at <code className="font-mono text-[var(--ka-accent-hi)]">{cell.addr}</code>
          </span>
          <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">
            decimal {cell.dec} · hex {cell.hex}
          </span>
        </div>

        <div className="grid grid-cols-8 gap-1.5">
          {bits.map((bit, i) => (
            <div
              key={i}
              className={`rounded border py-2 text-center font-mono text-sm font-semibold ${
                bit === '1'
                  ? 'border-[var(--ka-accent)]/60 bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
                  : 'border-[var(--ka-border)] bg-[var(--ka-surface)] text-[var(--ka-text-muted)]'
              }`}
            >
              {bit}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function LittleEndianIntDiagram() {
  const bytes = [
    { offset: '+0', addr: '0x2000', hex: '0x0A', note: 'LSB (10)' },
    { offset: '+1', addr: '0x2001', hex: '0x00', note: '' },
    { offset: '+2', addr: '0x2002', hex: '0x00', note: '' },
    { offset: '+3', addr: '0x2003', hex: '0x00', note: 'MSB' },
  ]

  return (
    <div className="space-y-2 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-xs font-semibold text-[var(--ka-text)]">
          int x = 10; (4 bytes in RAM)
        </span>
        <span className="text-[11px] text-[var(--ka-text-subtle)]">
          Illustrative little-endian layout
        </span>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {bytes.map((b) => (
          <div
            key={b.addr}
            className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] p-2.5 text-center"
          >
            <div className="font-mono text-[10px] text-[var(--ka-text-subtle)]">{b.addr}</div>
            <div className="mt-1 font-mono text-sm font-semibold text-[var(--ka-accent-hi)]">{b.hex}</div>
            <div className="mt-0.5 font-mono text-[10px] text-[var(--ka-text-muted)]">
              {b.note || b.offset}
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

const DATA_TYPE_SIZES = [
  { name: 'char', bytes: 1 },
  { name: 'short', bytes: 2 },
  { name: 'int', bytes: 4 },
  { name: 'long', bytes: 8 },
  { name: 'double', bytes: 8 },
  { name: 'pointer', bytes: 8 },
]

export function DataTypesByteDiagram() {
  return (
    <div className="space-y-3 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-semibold text-[var(--ka-text)]">
          Memory occupied by each data type (LP64)
        </span>
        <span className="text-[11px] text-[var(--ka-text-subtle)]">
          Each block = 1 byte
        </span>
      </div>

      <div className="space-y-2">
        {DATA_TYPE_SIZES.map((item) => (
          <div key={item.name} className="flex items-center gap-3">
            <div className="w-20 shrink-0 font-mono text-xs text-[var(--ka-text)]">{item.name}</div>
            <div className="flex flex-1 items-center gap-1">
              {Array.from({ length: item.bytes }, (_, i) => (
                <div
                  key={i}
                  className="h-5 w-6 rounded-sm border border-[var(--ka-accent)]/50 bg-[var(--ka-accent-muted)]"
                />
              ))}
            </div>
            <div className="w-10 text-right font-mono text-xs text-[var(--ka-text-muted)]">
              {item.bytes} B
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

type PointerOp = 'none' | 'read_p' | 'read_deref_p' | 'read_addr_p' | 'write_50'

export function PointerExperimentDiagram() {
  const [xVal, setXVal] = useState(10)
  const [op, setOp] = useState<PointerOp>('none')

  const xAddr = '0x1000'
  const pAddr = '0x1008'

  const getMessage = () => {
    switch (op) {
      case 'read_p':
        return `p evaluates to ${xAddr} (the address of x stored inside p).`
      case 'read_deref_p':
        return `*p follows ${xAddr} and reads x -> ${xVal}.`
      case 'read_addr_p':
        return `&p evaluates to ${pAddr} (the address of pointer variable p itself).`
      case 'write_50':
        return `*p = 50 follows ${xAddr} and updates x from 10 to 50.`
      default:
        return 'Select an operation to inspect p, *p, &p, or modify *p.'
    }
  }

  return (
    <div className="space-y-4 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <code className="font-mono text-xs text-[var(--ka-text)]">
          int x = {xVal}; int *p = &amp;x;
        </code>
        <button
          type="button"
          onClick={() => {
            setXVal(10)
            setOp('none')
          }}
          className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 py-1 font-mono text-xs text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
        >
          <RotateCcw className="h-3 w-3" />
          Reset experiment
        </button>
      </div>

      {/* Interactive Operation Buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setOp('read_p')}
          className={`rounded border px-2.5 py-1 font-mono text-xs transition-colors ${
            op === 'read_p'
              ? 'border-[var(--ka-accent)] bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
              : 'border-[var(--ka-border-strong)] bg-[var(--ka-bg)] text-[var(--ka-text)] hover:border-[var(--ka-accent)]'
          }`}
        >
          Read p
        </button>
        <button
          type="button"
          onClick={() => setOp('read_deref_p')}
          className={`rounded border px-2.5 py-1 font-mono text-xs transition-colors ${
            op === 'read_deref_p'
              ? 'border-[var(--ka-accent)] bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
              : 'border-[var(--ka-border-strong)] bg-[var(--ka-bg)] text-[var(--ka-text)] hover:border-[var(--ka-accent)]'
          }`}
        >
          Read *p
        </button>
        <button
          type="button"
          onClick={() => setOp('read_addr_p')}
          className={`rounded border px-2.5 py-1 font-mono text-xs transition-colors ${
            op === 'read_addr_p'
              ? 'border-[var(--ka-accent)] bg-[var(--ka-accent-muted)] text-[var(--ka-accent-hi)]'
              : 'border-[var(--ka-border-strong)] bg-[var(--ka-bg)] text-[var(--ka-text)] hover:border-[var(--ka-accent)]'
          }`}
        >
          Read &amp;p
        </button>
        <button
          type="button"
          onClick={() => {
            setXVal(50)
            setOp('write_50')
          }}
          className="rounded border border-[var(--ka-accent)]/60 bg-[var(--ka-accent-muted)] px-2.5 py-1 font-mono text-xs font-medium text-[var(--ka-accent-hi)] hover:bg-[var(--ka-accent)]/20"
        >
          *p = 50
        </button>
      </div>

      {/* Visual boxes: p -> x */}
      <div className="grid items-center gap-3 md:grid-cols-[1fr_auto_1fr]">
        <div
          className={`rounded border p-3 ${
            op === 'read_p' || op === 'read_addr_p'
              ? 'border-[var(--ka-accent)] bg-[var(--ka-accent-muted)]'
              : 'border-[var(--ka-border)] bg-[var(--ka-bg)]'
          }`}
        >
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-[var(--ka-text-muted)]">int *p</span>
            <span
              className={
                op === 'read_addr_p' ? 'font-semibold text-[var(--ka-accent-hi)]' : 'text-[var(--ka-text-subtle)]'
              }
            >
              &amp;p = {pAddr}
            </span>
          </div>
          <div className="mt-2 font-mono text-base font-semibold text-[var(--ka-text)]">
            {xAddr}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--ka-text-subtle)]">
            holds address of x
          </div>
        </div>

        <div className="hidden text-center font-mono text-xs text-[var(--ka-accent)] md:block">
          ── points to ──▶
        </div>

        <div
          className={`rounded border p-3 ${
            op === 'read_deref_p' || op === 'write_50'
              ? 'border-[var(--ka-accent)] bg-[var(--ka-accent-muted)]'
              : 'border-[var(--ka-border)] bg-[var(--ka-bg)]'
          }`}
        >
          <div className="flex items-center justify-between font-mono text-[11px]">
            <span className="text-[var(--ka-text-muted)]">int x</span>
            <span className="text-[var(--ka-text-subtle)]">&amp;x = {xAddr}</span>
          </div>
          <div className="mt-2 font-mono text-base font-semibold text-[var(--ka-text)]">
            {xVal}
          </div>
          <div className="mt-0.5 text-[11px] text-[var(--ka-text-subtle)]">
            4-byte integer value
          </div>
        </div>
      </div>

      <div className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-3 py-2 font-mono text-xs text-[var(--ka-text-muted)]">
        {getMessage()}
      </div>
    </div>
  )
}
