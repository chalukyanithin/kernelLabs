import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { SystemComponentId } from '../assets/hardwareData'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface CPUProps {
  materials: HardwareMaterialLibrary
  selectedId: SystemComponentId
  hoveredId: SystemComponentId | null
  explodeAmount: number
  onSelect: (id: SystemComponentId) => void
  onHover: (id: SystemComponentId | null) => void
}

export function CPU({
  materials,
  selectedId,
  hoveredId,
  explodeAmount,
  onSelect,
  onHover,
}: CPUProps) {
  const substrateRef = useRef<THREE.Group | null>(null)
  const dieRef = useRef<THREE.Group | null>(null)
  const ihsRef = useRef<THREE.Group | null>(null)
  const padsRef = useRef<THREE.InstancedMesh | null>(null)

  const isSelected = selectedId === 'cpu'
  const isHovered = hoveredId === 'cpu'
  const isDimmed = selectedId !== 'overview' && !isSelected

  useEffect(() => {
    if (!padsRef.current) return
    const dummy = new THREE.Object3D()
    let idx = 0
    for (let x = -2.5; x <= 2.5; x += 1) {
      for (let z = -2.5; z <= 2.5; z += 1) {
        dummy.position.set(x * 0.11, 0.045, z * 0.11)
        dummy.updateMatrix()
        padsRef.current.setMatrixAt(idx++, dummy.matrix)
      }
    }
    padsRef.current.instanceMatrix.needsUpdate = true
  }, [])

  useFrame((_, delta) => {
    const t = isSelected ? explodeAmount : 0
    const speed = Math.min(1, delta * 7)
    if (substrateRef.current) {
      substrateRef.current.position.y = THREE.MathUtils.lerp(
        substrateRef.current.position.y,
        0.06 + t * 0.24,
        speed,
      )
    }
    if (dieRef.current) {
      dieRef.current.position.y = THREE.MathUtils.lerp(
        dieRef.current.position.y,
        0.095 + t * 0.52,
        speed,
      )
    }
    if (ihsRef.current) {
      ihsRef.current.position.y = THREE.MathUtils.lerp(
        ihsRef.current.position.y,
        0.13 + t * 0.85,
        speed,
      )
    }
  })

  return (
    <group
      position={[-0.55, 0.03, -0.45]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect('cpu')
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHover('cpu')
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'auto'
        onHover(null)
      }}
    >
      {/* Layer 4: LGA Socket & Retention Mechanism */}
      <mesh castShadow receiveShadow position={[0, 0.025, 0]} material={materials.matteGraphite}>
        <boxGeometry args={[0.92, 0.05, 0.92]} />
      </mesh>
      {/* Metallic Retention Frame */}
      <mesh position={[0, 0.055, 0.44]} material={materials.steelSilver}>
        <boxGeometry args={[0.94, 0.025, 0.05]} />
      </mesh>
      <mesh position={[0, 0.055, -0.44]} material={materials.steelSilver}>
        <boxGeometry args={[0.94, 0.025, 0.05]} />
      </mesh>
      <mesh position={[-0.49, 0.055, 0]} material={materials.steelSilver}>
        <boxGeometry args={[0.04, 0.025, 0.86]} />
      </mesh>

      {/* Gold Contact Pad Array */}
      <instancedMesh ref={padsRef} args={[undefined, undefined, 36]} material={materials.goldContact}>
        <boxGeometry args={[0.055, 0.008, 0.055]} />
      </instancedMesh>

      {/* Layer 3: CPU Substrate */}
      <group ref={substrateRef} position={[0, 0.06, 0]}>
        <mesh castShadow receiveShadow material={materials.pcbDark}>
          <boxGeometry args={[0.76, 0.025, 0.76]} />
        </mesh>
        <mesh position={[0, -0.013, 0]} material={materials.goldContact}>
          <boxGeometry args={[0.72, 0.004, 0.72]} />
        </mesh>
      </group>

      {/* Layer 2: Conceptual Silicon Die (Cores + L3 Cache) */}
      <group ref={dieRef} position={[0, 0.095, 0]}>
        <mesh castShadow material={materials.siliconDie}>
          <boxGeometry args={[0.42, 0.022, 0.42]} />
        </mesh>
      </group>

      {/* Layer 1: Brushed-Aluminum Integrated Heat Spreader (IHS) */}
      <group ref={ihsRef} position={[0, 0.13, 0]}>
        <mesh castShadow receiveShadow material={materials.brushedAluminum}>
          <boxGeometry args={[0.68, 0.045, 0.68]} />
        </mesh>
        <mesh position={[0, 0.024, 0]} material={materials.anodizedDark}>
          <boxGeometry args={[0.56, 0.006, 0.56]} />
        </mesh>
        {/* Subtle selection/hover accent ring */}
        {(isSelected || isHovered) && (
          <mesh position={[0, 0.028, 0]} material={materials.signalActive}>
            <boxGeometry args={[0.46, 0.004, 0.025]} />
          </mesh>
        )}
      </group>

      {/* Exploded Layer Annotations (only when exploded > 0.4 and selected) */}
      {isSelected && explodeAmount > 0.4 && (
        <group>
          <Html position={[0.48, 0.13 + explodeAmount * 0.85, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-[#262C28] bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
              1. Brushed IHS
            </div>
          </Html>
          <Html position={[0.48, 0.095 + explodeAmount * 0.52, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#4ADE80]">
              2. Conceptual Die (Cores + Cache)
            </div>
          </Html>
          <Html position={[0.48, 0.06 + explodeAmount * 0.24, 0]}>
            <div className="pointer-events-none whitespace-nowrap rounded border border-[#262C28] bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#A1A1AA]">
              3. Package Substrate
            </div>
          </Html>
        </group>
      )}

      {isHovered && !isSelected && (
        <Html position={[0, 0.42, 0]} center>
          <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
            CPU Package
          </div>
        </Html>
      )}

      {/* Subtle dim indicator handled via lighting/focus rather than hiding mesh */}
      {isDimmed && null}
    </group>
  )
}
