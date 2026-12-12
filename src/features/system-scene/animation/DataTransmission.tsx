import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'
import type { HardwareMaterialLibrary } from '../materials/pbrMaterials'

interface PathSegment {
  from: [number, number, number]
  to: [number, number, number]
  speed: number
  phase: number
}

const PATHS: PathSegment[] = [
  // CPU <-> RAM
  { from: [-0.35, 0.045, -0.45], to: [0.55, 0.045, -0.45], speed: 0.75, phase: 0.0 },
  // CPU <-> NVMe Storage
  { from: [-0.45, 0.045, -0.25], to: [-0.45, 0.045, 0.16], speed: 0.9, phase: 0.35 },
  // CPU <-> PCIe x16 GPU
  { from: [-0.25, 0.045, -0.25], to: [-0.25, 0.045, 0.55], speed: 0.65, phase: 0.15 },
  // PCIe <-> NIC
  { from: [0.7, 0.045, 0.95], to: [-1.15, 0.045, 0.95], speed: 0.55, phase: 0.55 },
]

export function DataTransmission({
  materials,
  enabled,
}: {
  materials: HardwareMaterialLibrary
  enabled: boolean
}) {
  const meshRef = useRef<THREE.InstancedMesh | null>(null)
  const dummy = useRef(new THREE.Object3D())
  const vecA = useRef(new THREE.Vector3())
  const vecB = useRef(new THREE.Vector3())

  useFrame(({ clock }) => {
    if (!enabled || !meshRef.current) return
    const t = clock.getElapsedTime()

    for (let i = 0; i < PATHS.length; i++) {
      const path = PATHS[i]
      const progress = (t * path.speed + path.phase) % 1
      vecA.current.set(...path.from)
      vecB.current.set(...path.to)
      dummy.current.position.lerpVectors(vecA.current, vecB.current, progress)
      dummy.current.scale.set(1, 1, 1)
      dummy.current.updateMatrix()
      meshRef.current.setMatrixAt(i, dummy.current.matrix)
    }
    meshRef.current.instanceMatrix.needsUpdate = true
  })

  if (!enabled) return null

  return (
    <instancedMesh
      ref={meshRef}
      args={[undefined, undefined, PATHS.length]}
      material={materials.signalActive}
    >
      <boxGeometry args={[0.045, 0.02, 0.045]} />
    </instancedMesh>
  )
}
