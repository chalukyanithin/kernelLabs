import type { SystemComponentId } from '../assets/hardwareData'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface CircuitTracesProps {
  materials: HardwareMaterialLibrary
  selectedId: SystemComponentId
  hoveredId: SystemComponentId | null
}

export function CircuitTraces({ materials, selectedId, hoveredId }: CircuitTracesProps) {
  const focus = hoveredId ?? selectedId

  const mat = (targets: SystemComponentId[]) =>
    targets.includes(focus) ? materials.signalActive : materials.signalIdle

  return (
    <group position={[0, 0.033, 0]}>
      {/* CPU <-> RAM Channel Traces */}
      {[-0.08, 0, 0.08].map((zOff, i) => (
        <mesh key={`ram-${i}`} position={[0.1, 0, -0.45 + zOff]} material={mat(['cpu', 'ram'])}>
          <boxGeometry args={[0.95, 0.008, 0.014]} />
        </mesh>
      ))}

      {/* CPU <-> M.2 NVMe Storage */}
      <mesh position={[-0.45, 0, -0.05]} material={mat(['cpu', 'storage'])}>
        <boxGeometry args={[0.016, 0.008, 0.45]} />
      </mesh>

      {/* CPU <-> PCIe x16 GPU */}
      <mesh position={[-0.25, 0, 0.15]} material={mat(['cpu', 'gpu', 'pcie'])}>
        <boxGeometry args={[0.018, 0.008, 0.8]} />
      </mesh>
      <mesh position={[-0.05, 0, 0.55]} material={mat(['cpu', 'gpu', 'pcie'])}>
        <boxGeometry args={[0.42, 0.008, 0.018]} />
      </mesh>

      {/* Chipset <-> NIC */}
      <mesh position={[-0.15, 0, 0.95]} material={mat(['nic', 'pcie'])}>
        <boxGeometry args={[1.95, 0.008, 0.016]} />
      </mesh>
    </group>
  )
}
