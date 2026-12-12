import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { SystemComponentId } from '../assets/hardwareData'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface MemoryProps {
  materials: HardwareMaterialLibrary
  selectedId: SystemComponentId
  hoveredId: SystemComponentId | null
  explodeAmount: number
  onSelect: (id: SystemComponentId) => void
  onHover: (id: SystemComponentId | null) => void
}

function DimmStick({
  xOffset,
  materials,
  highlighted,
  explodeAmount,
  isSelected,
}: {
  xOffset: number
  materials: HardwareMaterialLibrary
  highlighted: boolean
  explodeAmount: number
  isSelected: boolean
}) {
  const stickRef = useRef<THREE.Group | null>(null)
  const spreaderRef = useRef<THREE.Group | null>(null)
  const chipsRef = useRef<THREE.InstancedMesh | null>(null)

  useEffect(() => {
    if (!chipsRef.current) return
    const dummy = new THREE.Object3D()
    for (let i = 0; i < 8; i++) {
      dummy.position.set(0.018, 0.22, -0.35 + i * 0.1)
      dummy.updateMatrix()
      chipsRef.current.setMatrixAt(i, dummy.matrix)
    }
    chipsRef.current.instanceMatrix.needsUpdate = true
  }, [])

  useFrame((_, delta) => {
    const t = isSelected ? explodeAmount : 0
    const speed = Math.min(1, delta * 7)
    if (stickRef.current) {
      stickRef.current.position.y = THREE.MathUtils.lerp(
        stickRef.current.position.y,
        0.04 + t * 0.38,
        speed,
      )
    }
    if (spreaderRef.current) {
      spreaderRef.current.position.x = THREE.MathUtils.lerp(
        spreaderRef.current.position.x,
        t * 0.08,
        speed,
      )
    }
  })

  return (
    <group position={[xOffset, 0, 0]}>
      {/* DIMM Slot + Retention Latches */}
      <mesh position={[0, 0.03, 0]} material={materials.matteGraphite}>
        <boxGeometry args={[0.065, 0.06, 0.98]} />
      </mesh>
      <mesh position={[0, 0.065, 0.51]} material={materials.steelSilver}>
        <boxGeometry args={[0.07, 0.045, 0.04]} />
      </mesh>
      <mesh position={[0, 0.065, -0.51]} material={materials.steelSilver}>
        <boxGeometry args={[0.07, 0.045, 0.04]} />
      </mesh>

      {/* Removable DIMM Stick */}
      <group ref={stickRef} position={[0, 0.04, 0]}>
        {/* Dark PCB */}
        <mesh castShadow position={[0, 0.22, 0]} material={materials.pcbDark}>
          <boxGeometry args={[0.02, 0.38, 0.92]} />
        </mesh>
        {/* Gold Contacts */}
        <mesh position={[0, 0.025, 0]} material={materials.goldContact}>
          <boxGeometry args={[0.022, 0.035, 0.88]} />
        </mesh>
        {/* 8 Instanced DRAM Packages */}
        <instancedMesh ref={chipsRef} args={[undefined, undefined, 8]} material={materials.icPackage}>
          <boxGeometry args={[0.016, 0.14, 0.065]} />
        </instancedMesh>
        {/* Anodized Aluminum Heat Spreader */}
        <group ref={spreaderRef}>
          <mesh castShadow position={[-0.02, 0.25, 0]} material={materials.anodizedDark}>
            <boxGeometry args={[0.018, 0.36, 0.93]} />
          </mesh>
          <mesh
            position={[0, 0.44, 0]}
            material={highlighted ? materials.signalActive : materials.signalIdle}
          >
            <boxGeometry args={[0.036, 0.022, 0.9]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export function Memory({
  materials,
  selectedId,
  hoveredId,
  explodeAmount,
  onSelect,
  onHover,
}: MemoryProps) {
  const isSelected = selectedId === 'ram'
  const isHovered = hoveredId === 'ram'

  return (
    <group
      position={[0.72, 0.03, -0.45]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect('ram')
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHover('ram')
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'auto'
        onHover(null)
      }}
    >
      {[-0.21, -0.07, 0.07, 0.21].map((xOff, idx) => (
        <DimmStick
          key={idx}
          xOffset={xOff}
          materials={materials}
          highlighted={isSelected || isHovered}
          explodeAmount={explodeAmount}
          isSelected={isSelected}
        />
      ))}

      {isHovered && !isSelected && (
        <Html position={[0, 0.62, 0]} center distanceFactor={9}>
          <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
            DDR System Memory (4x DIMM)
          </div>
        </Html>
      )}
    </group>
  )
}
