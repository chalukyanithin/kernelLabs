import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface MotherboardProps {
  materials: HardwareMaterialLibrary
}

export function Motherboard({ materials }: MotherboardProps) {
  const capRef = useRef<THREE.InstancedMesh | null>(null)
  const inductorRef = useRef<THREE.InstancedMesh | null>(null)
  const mountHoleRef = useRef<THREE.InstancedMesh | null>(null)

  const capPositions = useMemo<[number, number, number][]>(
    () => [
      [-1.18, 0.07, -0.88],
      [-1.18, 0.07, -0.72],
      [-1.18, 0.07, -0.56],
      [-1.18, 0.07, -0.4],
      [-1.18, 0.07, -0.24],
      [-1.18, 0.07, -0.08],
      [-0.95, 0.07, -1.06],
      [-0.78, 0.07, -1.06],
      [-0.61, 0.07, -1.06],
      [-0.44, 0.07, -1.06],
      [-0.27, 0.07, -1.06],
      [-0.1, 0.07, -1.06],
      [1.22, 0.07, 0.25],
      [1.22, 0.07, 0.4],
      [0.45, 0.07, 1.18],
      [0.62, 0.07, 1.18],
      [-0.65, 0.07, 1.18],
      [-0.48, 0.07, 1.18],
    ],
    [],
  )

  const inductorPositions = useMemo<[number, number, number][]>(
    () => [
      [-1.04, 0.075, -0.84],
      [-1.04, 0.075, -0.68],
      [-1.04, 0.075, -0.52],
      [-1.04, 0.075, -0.36],
      [-1.04, 0.075, -0.2],
      [-0.86, 0.075, -0.94],
      [-0.68, 0.075, -0.94],
      [-0.5, 0.075, -0.94],
      [-0.32, 0.075, -0.94],
      [-0.14, 0.075, -0.94],
    ],
    [],
  )

  const mountPositions = useMemo<[number, number, number][]>(
    () => [
      [-1.65, 0.032, -1.35],
      [0, 0.032, -1.35],
      [1.65, 0.032, -1.35],
      [-1.65, 0.032, 0],
      [1.65, 0.032, 0],
      [-1.65, 0.032, 1.35],
      [0, 0.032, 1.35],
      [1.65, 0.032, 1.35],
    ],
    [],
  )

  useEffect(() => {
    const dummy = new THREE.Object3D()
    if (capRef.current) {
      capPositions.forEach((pos, idx) => {
        dummy.position.set(...pos)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        capRef.current!.setMatrixAt(idx, dummy.matrix)
      })
      capRef.current.instanceMatrix.needsUpdate = true
    }
    if (inductorRef.current) {
      inductorPositions.forEach((pos, idx) => {
        dummy.position.set(...pos)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        inductorRef.current!.setMatrixAt(idx, dummy.matrix)
      })
      inductorRef.current.instanceMatrix.needsUpdate = true
    }
    if (mountHoleRef.current) {
      mountPositions.forEach((pos, idx) => {
        dummy.position.set(...pos)
        dummy.scale.set(1, 1, 1)
        dummy.updateMatrix()
        mountHoleRef.current!.setMatrixAt(idx, dummy.matrix)
      })
      mountHoleRef.current.instanceMatrix.needsUpdate = true
    }
  }, [capPositions, inductorPositions, mountPositions])

  return (
    <group>
      {/* Main Multilayer ATX PCB */}
      <mesh receiveShadow castShadow position={[0, 0, 0]} material={materials.pcbMain}>
        <boxGeometry args={[3.6, 0.06, 3.0]} />
      </mesh>

      {/* Copper/Gold PCB Edge Layer */}
      <mesh position={[0, 0, 0]} material={materials.copperTrace}>
        <boxGeometry args={[3.61, 0.015, 3.01]} />
      </mesh>

      {/* VRM Heatsinks (Left & Top of CPU) */}
      <group position={[-1.36, 0.17, -0.5]}>
        <mesh castShadow receiveShadow material={materials.anodizedDark}>
          <boxGeometry args={[0.24, 0.28, 1.05]} />
        </mesh>
        <mesh position={[0, 0.145, 0]} material={materials.brushedAluminum}>
          <boxGeometry args={[0.22, 0.02, 1.0]} />
        </mesh>
      </group>

      <group position={[-0.55, 0.16, -1.24]}>
        <mesh castShadow receiveShadow material={materials.anodizedDark}>
          <boxGeometry args={[1.2, 0.26, 0.22]} />
        </mesh>
        <mesh position={[0, 0.135, 0]} material={materials.brushedAluminum}>
          <boxGeometry args={[1.15, 0.02, 0.18]} />
        </mesh>
      </group>

      {/* Chipset (PCH) Heatsink (Bottom Right) */}
      <group position={[0.92, 0.09, 0.85]}>
        <mesh castShadow receiveShadow material={materials.anodizedDark}>
          <boxGeometry args={[0.78, 0.12, 0.72]} />
        </mesh>
        <mesh position={[0, 0.065, 0]} material={materials.brushedAluminum}>
          <boxGeometry args={[0.64, 0.02, 0.2]} />
        </mesh>
      </group>

      {/* Rear I/O Assembly (Left Edge) */}
      <group position={[-1.66, 0.18, -0.78]}>
        <mesh castShadow material={materials.steelSilver}>
          <boxGeometry args={[0.24, 0.3, 0.72]} />
        </mesh>
        <mesh position={[-0.125, 0.04, -0.18]} material={materials.matteGraphite}>
          <boxGeometry args={[0.02, 0.14, 0.14]} />
        </mesh>
        <mesh position={[-0.125, 0.04, 0.12]} material={materials.matteGraphite}>
          <boxGeometry args={[0.02, 0.14, 0.14]} />
        </mesh>
      </group>

      {/* 24-Pin ATX Power Connector (Right Edge) */}
      <group position={[1.64, 0.1, -0.35]}>
        <mesh castShadow material={materials.matteGraphite}>
          <boxGeometry args={[0.18, 0.14, 0.68]} />
        </mesh>
      </group>

      {/* 8-Pin EPS CPU Power Connector (Top Left) */}
      <mesh position={[-1.42, 0.09, -1.32]} castShadow material={materials.matteGraphite}>
        <boxGeometry args={[0.26, 0.12, 0.18]} />
      </mesh>

      {/* Primary PCIe x16 Slot (Metal-reinforced) */}
      <group position={[0.15, 0.065, 0.55]}>
        <mesh material={materials.steelSilver}>
          <boxGeometry args={[1.38, 0.07, 0.12]} />
        </mesh>
        <mesh position={[0, 0.01, 0]} material={materials.matteGraphite}>
          <boxGeometry args={[1.32, 0.06, 0.07]} />
        </mesh>
      </group>

      {/* Secondary PCIe Slots */}
      <mesh position={[-0.05, 0.055, 0.95]} material={materials.matteGraphite}>
        <boxGeometry args={[1.1, 0.05, 0.09]} />
      </mesh>
      <mesh position={[-1.25, 0.055, 0.95]} material={materials.matteGraphite}>
        <boxGeometry args={[0.42, 0.05, 0.08]} />
      </mesh>

      {/* Instanced Capacitors */}
      <instancedMesh
        ref={capRef}
        args={[undefined, undefined, capPositions.length]}
        castShadow
        material={materials.steelSilver}
      >
        <cylinderGeometry args={[0.032, 0.032, 0.08, 12]} />
      </instancedMesh>

      {/* Instanced VRM Ferrite Inductors */}
      <instancedMesh
        ref={inductorRef}
        args={[undefined, undefined, inductorPositions.length]}
        castShadow
        material={materials.matteGraphite}
      >
        <boxGeometry args={[0.095, 0.09, 0.095]} />
      </instancedMesh>

      {/* Instanced Mounting Pads */}
      <instancedMesh
        ref={mountHoleRef}
        args={[undefined, undefined, mountPositions.length]}
        material={materials.goldContact}
      >
        <cylinderGeometry args={[0.045, 0.045, 0.01, 16]} />
      </instancedMesh>
    </group>
  )
}
