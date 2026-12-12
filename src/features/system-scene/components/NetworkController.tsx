import { Html } from '@react-three/drei'
import type { SystemComponentId } from '../assets/hardwareData'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface NetworkControllerProps {
  materials: HardwareMaterialLibrary
  selectedId: SystemComponentId
  hoveredId: SystemComponentId | null
  onSelect: (id: SystemComponentId) => void
  onHover: (id: SystemComponentId | null) => void
}

export function NetworkController({
  materials,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: NetworkControllerProps) {
  const isSelected = selectedId === 'nic'
  const isHovered = hoveredId === 'nic'

  return (
    <group
      position={[-1.25, 0.18, 0.95]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect('nic')
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHover('nic')
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'auto'
        onHover(null)
      }}
    >
      {/* NIC PCB */}
      <mesh castShadow receiveShadow material={materials.pcbDark}>
        <boxGeometry args={[0.62, 0.24, 0.025]} />
      </mesh>
      {/* PCIe x1 Gold Edge */}
      <mesh position={[0, -0.13, 0]} material={materials.goldContact}>
        <boxGeometry args={[0.26, 0.04, 0.02]} />
      </mesh>
      {/* Metallic RJ45 / SFP+ Port Cage */}
      <mesh position={[-0.22, 0.02, 0.05]} castShadow material={materials.steelSilver}>
        <boxGeometry args={[0.18, 0.16, 0.12]} />
      </mesh>
      {/* MAC/PHY Controller Chip + Heatsink */}
      <mesh position={[0.08, 0, 0.03]} material={materials.anodizedDark}>
        <boxGeometry args={[0.2, 0.14, 0.04]} />
      </mesh>
      {/* Link Activity LED */}
      <mesh
        position={[-0.28, 0.08, 0.115]}
        material={isSelected || isHovered ? materials.signalActive : materials.signalIdle}
      >
        <boxGeometry args={[0.03, 0.02, 0.01]} />
      </mesh>

      {isHovered && !isSelected && (
        <Html position={[0, 0.28, 0]} center distanceFactor={9}>
          <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
            Network Controller (NIC)
          </div>
        </Html>
      )}
    </group>
  )
}
