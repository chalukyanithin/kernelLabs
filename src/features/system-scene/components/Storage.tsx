import { Html } from '@react-three/drei'
import type { SystemComponentId } from '../assets/hardwareData'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface StorageProps {
  materials: HardwareMaterialLibrary
  selectedId: SystemComponentId
  hoveredId: SystemComponentId | null
  onSelect: (id: SystemComponentId) => void
  onHover: (id: SystemComponentId | null) => void
}

export function Storage({
  materials,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
}: StorageProps) {
  const isSelected = selectedId === 'storage'
  const isHovered = hoveredId === 'storage'

  return (
    <group
      position={[-0.35, 0.04, 0.16]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect('storage')
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHover('storage')
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'auto'
        onHover(null)
      }}
    >
      {/* M.2 M-Key Socket */}
      <mesh position={[-0.44, 0.02, 0]} material={materials.matteGraphite}>
        <boxGeometry args={[0.08, 0.045, 0.28]} />
      </mesh>
      {/* M.2 2280 Dark PCB */}
      <mesh castShadow receiveShadow position={[0, 0.03, 0]} material={materials.pcbDark}>
        <boxGeometry args={[0.84, 0.018, 0.24]} />
      </mesh>
      {/* Gold M-Key Edge Fingers */}
      <mesh position={[-0.39, 0.03, 0]} material={materials.goldContact}>
        <boxGeometry args={[0.05, 0.02, 0.22]} />
      </mesh>
      {/* NVMe Controller IC */}
      <mesh position={[-0.22, 0.048, 0]} material={materials.icPackage}>
        <boxGeometry args={[0.14, 0.02, 0.14]} />
      </mesh>
      {/* Dual NAND Flash Packages */}
      <mesh position={[0.02, 0.048, 0]} material={materials.icPackage}>
        <boxGeometry args={[0.18, 0.02, 0.16]} />
      </mesh>
      <mesh position={[0.24, 0.048, 0]} material={materials.icPackage}>
        <boxGeometry args={[0.18, 0.02, 0.16]} />
      </mesh>
      {/* Brushed Aluminum Low-Profile Heat Spreader */}
      <mesh position={[0.04, 0.068, 0]} material={materials.brushedAluminum}>
        <boxGeometry args={[0.68, 0.014, 0.21]} />
      </mesh>
      {/* Mounting Standoff & Screw */}
      <mesh position={[0.41, 0.045, 0]} material={materials.steelSilver}>
        <cylinderGeometry args={[0.028, 0.028, 0.03, 14]} />
      </mesh>

      {(isSelected || isHovered) && (
        <mesh position={[0.04, 0.078, 0]} material={materials.signalActive}>
          <boxGeometry args={[0.5, 0.005, 0.02]} />
        </mesh>
      )}

      {isHovered && !isSelected && (
        <Html position={[0, 0.28, 0]} center distanceFactor={9}>
          <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
            M.2 NVMe Storage
          </div>
        </Html>
      )}
    </group>
  )
}
