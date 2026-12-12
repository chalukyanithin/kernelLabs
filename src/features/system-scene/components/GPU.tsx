import { Html } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { SystemComponentId } from '../assets/hardwareData'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface GPUProps {
  materials: HardwareMaterialLibrary
  selectedId: SystemComponentId
  hoveredId: SystemComponentId | null
  explodeAmount: number
  enableFans: boolean
  shouldAnimate: boolean
  onSelect: (id: SystemComponentId) => void
  onHover: (id: SystemComponentId | null) => void
}

function FanRotor({
  position,
  materials,
  spinning,
}: {
  position: [number, number, number]
  materials: HardwareMaterialLibrary
  spinning: boolean
}) {
  const rotorRef = useRef<THREE.Group | null>(null)

  useFrame((_, delta) => {
    if (spinning && rotorRef.current) {
      rotorRef.current.rotation.z -= delta * 5.2
    }
  })

  return (
    <group ref={rotorRef} position={position}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={materials.anodizedDark}>
        <cylinderGeometry args={[0.1, 0.1, 0.03, 18]} />
      </mesh>
      {Array.from({ length: 7 }).map((_, i) => {
        const angle = (i / 7) * Math.PI * 2
        return (
          <group key={i} rotation={[0, 0, angle]}>
            <mesh position={[0.19, 0, 0]} rotation={[0.45, 0, 0]} material={materials.matteGraphite}>
              <boxGeometry args={[0.18, 0.055, 0.012]} />
            </mesh>
          </group>
        )
      })}
    </group>
  )
}

export function GPU({
  materials,
  selectedId,
  hoveredId,
  explodeAmount,
  enableFans,
  shouldAnimate,
  onSelect,
  onHover,
}: GPUProps) {
  const backplateRef = useRef<THREE.Group | null>(null)
  const heatsinkRef = useRef<THREE.Group | null>(null)
  const shroudRef = useRef<THREE.Group | null>(null)
  const finsRef = useRef<THREE.InstancedMesh | null>(null)
  const vramRef = useRef<THREE.InstancedMesh | null>(null)

  const isSelected = selectedId === 'gpu'
  const isHovered = hoveredId === 'gpu'

  useEffect(() => {
    const dummy = new THREE.Object3D()
    if (finsRef.current) {
      for (let i = 0; i < 28; i++) {
        dummy.position.set(-0.92 + i * 0.068, 0, 0)
        dummy.updateMatrix()
        finsRef.current.setMatrixAt(i, dummy.matrix)
      }
      finsRef.current.instanceMatrix.needsUpdate = true
    }

    if (vramRef.current) {
      const coords: [number, number][] = [
        [-0.24, 0.16],
        [-0.08, 0.16],
        [0.08, 0.16],
        [0.24, 0.16],
        [-0.24, -0.16],
        [-0.08, -0.16],
        [0.08, -0.16],
        [0.24, -0.16],
      ]
      coords.forEach(([vx, vy], idx) => {
        dummy.position.set(vx, vy, 0.025)
        dummy.updateMatrix()
        vramRef.current!.setMatrixAt(idx, dummy.matrix)
      })
      vramRef.current.instanceMatrix.needsUpdate = true
    }
  }, [])

  useFrame((_, delta) => {
    const t = isSelected ? explodeAmount : 0
    const speed = Math.min(1, delta * 7)
    if (backplateRef.current) {
      backplateRef.current.position.z = THREE.MathUtils.lerp(
        backplateRef.current.position.z,
        -0.055 - t * 0.36,
        speed,
      )
    }
    if (heatsinkRef.current) {
      heatsinkRef.current.position.z = THREE.MathUtils.lerp(
        heatsinkRef.current.position.z,
        0.095 + t * 0.34,
        speed,
      )
    }
    if (shroudRef.current) {
      shroudRef.current.position.z = THREE.MathUtils.lerp(
        shroudRef.current.position.z,
        0.19 + t * 0.72,
        speed,
      )
    }
  })

  return (
    <group
      position={[0.15, 0.48, 0.55]}
      onClick={(e) => {
        e.stopPropagation()
        onSelect('gpu')
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHover('gpu')
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'auto'
        onHover(null)
      }}
    >
      {/* GPU PCB + Die + VRAM + PCIe Gold Fingers */}
      <group>
        <mesh castShadow receiveShadow material={materials.pcbDark}>
          <boxGeometry args={[2.18, 0.72, 0.035]} />
        </mesh>
        {/* PCIe x16 Gold Edge Connector */}
        <mesh position={[-0.25, -0.39, 0]} material={materials.goldContact}>
          <boxGeometry args={[1.18, 0.07, 0.025]} />
        </mesh>
        {/* Central GPU Die Package */}
        <mesh position={[0, 0, 0.028]} material={materials.siliconDie}>
          <boxGeometry args={[0.24, 0.24, 0.022]} />
        </mesh>
        {/* 8 GDDR VRAM Packages */}
        <instancedMesh ref={vramRef} args={[undefined, undefined, 8]} material={materials.icPackage}>
          <boxGeometry args={[0.09, 0.09, 0.018]} />
        </instancedMesh>
        {/* 8-Pin PCIe Power Header */}
        <mesh position={[0.88, 0.32, 0.04]} material={materials.matteGraphite}>
          <boxGeometry args={[0.18, 0.1, 0.1]} />
        </mesh>
      </group>

      {/* Anodized Aluminum Backplate */}
      <group ref={backplateRef} position={[0, 0, -0.055]}>
        <mesh castShadow receiveShadow material={materials.anodizedDark}>
          <boxGeometry args={[2.22, 0.74, 0.028]} />
        </mesh>
        <mesh position={[0.4, 0, -0.016]} material={materials.brushedAluminum}>
          <boxGeometry args={[0.9, 0.14, 0.008]} />
        </mesh>
      </group>

      {/* Instanced Aluminum Heatsink Fin Stack */}
      <group ref={heatsinkRef} position={[0, 0, 0.095]}>
        <instancedMesh
          ref={finsRef}
          args={[undefined, undefined, 28]}
          castShadow
          material={materials.brushedAluminum}
        >
          <boxGeometry args={[0.022, 0.62, 0.13]} />
        </instancedMesh>
        {/* Copper Heatpipes */}
        <mesh position={[0, 0.12, 0.01]} rotation={[0, 0, Math.PI / 2]} material={materials.copperTrace}>
          <cylinderGeometry args={[0.022, 0.022, 2.0, 12]} />
        </mesh>
        <mesh position={[0, -0.12, 0.01]} rotation={[0, 0, Math.PI / 2]} material={materials.copperTrace}>
          <cylinderGeometry args={[0.022, 0.022, 2.0, 12]} />
        </mesh>
      </group>

      {/* Matte Shroud + Dual Fans + Accent Bar */}
      <group ref={shroudRef} position={[0, 0, 0.19]}>
        <mesh castShadow receiveShadow material={materials.shroudMatte}>
          <boxGeometry args={[2.26, 0.76, 0.09]} />
        </mesh>
        {/* Top Accent Strip */}
        <mesh
          position={[0, 0.385, 0]}
          material={isSelected || isHovered ? materials.signalActive : materials.signalIdle}
        >
          <boxGeometry args={[1.65, 0.022, 0.04]} />
        </mesh>
        <FanRotor
          position={[-0.56, 0, 0.055]}
          materials={materials}
          spinning={enableFans && shouldAnimate}
        />
        <FanRotor
          position={[0.56, 0, 0.055]}
          materials={materials}
          spinning={enableFans && shouldAnimate}
        />
      </group>

      {isSelected && explodeAmount > 0.4 && (
        <group>
          <Html position={[-0.75, 0.52, 0.19 + explodeAmount * 0.72]} center>
            <div className="pointer-events-none whitespace-nowrap rounded border border-[#262C28] bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
              Shroud &amp; Dual Fans
            </div>
          </Html>
          <Html position={[0, 0.58, 0.095 + explodeAmount * 0.34]} center>
            <div className="pointer-events-none whitespace-nowrap rounded border border-[#262C28] bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#A1A1AA]">
              Aluminum Fin Stack
            </div>
          </Html>
          <Html position={[0.75, 0.52, 0]} center>
            <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#4ADE80]">
              GPU Die &amp; GDDR VRAM
            </div>
          </Html>
        </group>
      )}

      {isHovered && !isSelected && (
        <Html position={[0, 0.56, 0]} center>
          <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] text-[#F5F5F5]">
            Graphics Card (PCIe x16)
          </div>
        </Html>
      )}
    </group>
  )
}
