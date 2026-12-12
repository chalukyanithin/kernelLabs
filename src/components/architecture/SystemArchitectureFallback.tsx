import {
  FOCUSABLE_COMPONENTS,
  SYSTEM_COMPONENTS,
  type SystemComponentId,
} from '../../features/system-scene/assets/hardwareData'

interface SystemArchitectureFallbackProps {
  selectedId: SystemComponentId
  onSelect: (id: SystemComponentId) => void
  reason?: string
}

export function SystemArchitectureFallback({
  selectedId,
  onSelect,
  reason,
}: SystemArchitectureFallbackProps) {
  const nodes = FOCUSABLE_COMPONENTS.filter((id) => id !== 'overview')

  return (
    <div className="flex h-full flex-col justify-between gap-4 p-5">
      {reason && (
        <div className="font-mono text-[11px] text-[var(--ka-text-subtle)]">{reason}</div>
      )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {nodes.map((id) => {
          const meta = SYSTEM_COMPONENTS[id]
          const isSelected = selectedId === id
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              className={`cursor-pointer rounded border p-3 text-left transition-colors ${
                isSelected
                  ? 'border-[#22C55E] bg-[#22C55E]/10 text-[#F5F5F5]'
                  : 'border-[#262C28] bg-[#101212] text-[#A1A1AA] hover:border-[#323A35]'
              }`}
            >
              <div className="font-mono text-[11px] text-[#22C55E]">{meta.shortCode}</div>
              <div className="mt-0.5 text-xs font-semibold text-[#F5F5F5]">{meta.label}</div>
              <div className="mt-1 text-[11px] text-[#71717A]">{meta.subtitle}</div>
            </button>
          )
        })}
      </div>
    </div>
  )
}
