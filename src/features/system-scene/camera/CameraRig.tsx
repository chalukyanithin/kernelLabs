import { OrbitControls } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import type { SystemComponentId } from '../assets/hardwareData'

interface CameraPose {
  position: [number, number, number]
  target: [number, number, number]
}

const CAMERA_POSES: Record<SystemComponentId, CameraPose> = {
  overview: { position: [3.6, 3.0, 3.8], target: [0, 0.15, 0] },
  cpu: { position: [-0.35, 1.85, 1.35], target: [-0.55, 0.28, -0.45] },
  ram: { position: [2.15, 1.55, 0.85], target: [0.72, 0.3, -0.45] },
  gpu: { position: [0.45, 1.35, 2.75], target: [0.15, 0.45, 0.55] },
  storage: { position: [-0.15, 1.25, 1.35], target: [-0.35, 0.08, 0.16] },
  nic: { position: [-2.35, 1.15, 2.05], target: [-1.25, 0.18, 0.95] },
  pcie: { position: [0.2, 1.75, 2.25], target: [0, 0.1, 0.55] },
}

interface CameraRigProps {
  selectedId: SystemComponentId
  resetSignal: number
  shouldAnimate: boolean
}

export function CameraRig({ selectedId, resetSignal, shouldAnimate }: CameraRigProps) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const { camera } = useThree()
  const isTransitioning = useRef(true)
  const desiredPos = useRef(new THREE.Vector3(...CAMERA_POSES.overview.position))
  const desiredTarget = useRef(new THREE.Vector3(...CAMERA_POSES.overview.target))

  useEffect(() => {
    const pose = CAMERA_POSES[selectedId] ?? CAMERA_POSES.overview
    desiredPos.current.set(...pose.position)
    desiredTarget.current.set(...pose.target)
    isTransitioning.current = true
  }, [selectedId, resetSignal])

  useFrame((_, delta) => {
    const controls = controlsRef.current
    if (!controls) return

    if (!shouldAnimate) {
      if (isTransitioning.current) {
        camera.position.copy(desiredPos.current)
        controls.target.copy(desiredTarget.current)
        controls.update()
        isTransitioning.current = false
      }
      return
    }

    if (isTransitioning.current) {
      const step = Math.min(1, delta * 4.2)
      camera.position.lerp(desiredPos.current, step)
      controls.target.lerp(desiredTarget.current, step)
      controls.update()

      if (
        camera.position.distanceTo(desiredPos.current) < 0.02 &&
        controls.target.distanceTo(desiredTarget.current) < 0.02
      ) {
        isTransitioning.current = false
      }
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.07}
      minDistance={1.6}
      maxDistance={7.5}
      minPolarAngle={0.25}
      maxPolarAngle={Math.PI / 2.15}
      onStart={() => {
        // User interaction immediately takes priority over automated camera motion
        isTransitioning.current = false
      }}
    />
  )
}
