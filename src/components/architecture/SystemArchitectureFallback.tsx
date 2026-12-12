import { HARDWARE_COMPONENTS, type HardwareComponentId } from './hardwareData'

interface SystemArchitectureFallbackProps {
  selectedId: HardwareComponentId
  onSelect: (id: HardwareComponentId) => void
  reason?: string
}

export function SystemArchitectureFallback({
  selectedId,
  onSelect,
  reason,
}: SystemArchitectureFallbackProps) {
  const isHighlighted = (id: HardwareComponentId) =>
    selectedId === id || HARDWARE_COMPONENTS[selectedId].connections.includes(id)

  const nodeClass = (id: HardwareComponentId) =>
    `cursor-pointer rounded border p-2.5 text-left transition-colors ${
      selectedId === id
        ? 'border-[#22C55E] bg-[#22C55E]/10 text-[var(--ka-text)]'
        : isHighlighted(id)
          ? 'border-[#22C55E]/50 bg-[var(--ka-surface-elevated)] text-[var(--ka-text)]'
          : 'border-[var(--ka-border)] bg-[var(--ka-surface)] text-[var(--ka-text-muted)] hover:border-[var(--ka-border-strong)]'
    }`

  return (
    <div className="flex h-full flex-col justify-between gap-4 p-5">
      {reason && (
        <div className="font-mono text-[11px] text-[var(--ka-text-subtle)]">{reason}</div>
      )}

      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={() => onSelect('cpu')} className={nodeClass('cpu')}>
          <div className="font-mono text-[11px] text-[#22C55E]">CPU</div>
          <div className="mt-0.5 text-xs font-semibold">CPU Package</div>
        </button>
        <button type="button" onClick={() => onSelect('cores')} className={nodeClass('cores')}>
          <div className="font-mono text-[11px] text-[#22C55E]">CORES 0–3</div>
          <div className="mt-0.5 text-xs font-semibold">Execution Cores</div>
        </button>
        <button type="button" onClick={() => onSelect('cache')} className={nodeClass('cache')}>
          <div className="font-mono text-[11px] text-[#22C55E]">L1 / L2 / L3</div>
          <div className="mt-0.5 text-xs font-semibold">Cache Hierarchy</div>
        </button>
      </div>

      <div className="flex items-center justify-center">
        <div className="h-px w-full bg-[#22C55E]/30" />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button type="button" onClick={() => onSelect('ram')} className={nodeClass('ram')}>
          <div className="font-mono text-[11px] text-[#22C55E]">DRAM</div>
          <div className="mt-0.5 text-xs font-semibold">System Memory (RAM)</div>
        </button>
        <button type="button" onClick={() => onSelect('pcie')} className={nodeClass('pcie')}>
          <div className="font-mono text-[11px] text-[#22C55E]">PCIe</div>
          <div className="mt-0.5 text-xs font-semibold">PCIe Root Complex &amp; Bus</div>
        </button>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <button type="button" onClick={() => onSelect('gpu')} className={nodeClass('gpu')}>
          <div className="font-mono text-[11px] text-[#22C55E]">GPU</div>
          <div className="mt-0.5 text-xs font-semibold">Graphics / Compute</div>
        </button>
        <button type="button" onClick={() => onSelect('storage')} className={nodeClass('storage')}>
          <div className="font-mono text-[11px] text-[#22C55E]">NVMe</div>
          <div className="mt-0.5 text-xs font-semibold">Storage Controller</div>
        </button>
        <button type="button" onClick={() => onSelect('nic')} className={nodeClass('nic')}>
          <div className="font-mono text-[11px] text-[#22C55E]">NIC</div>
          <div className="mt-0.5 text-xs font-semibold">Network Controller</div>
        </button>
      </div>
    </div>
  )
}
