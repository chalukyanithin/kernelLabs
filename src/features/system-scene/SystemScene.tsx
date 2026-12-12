import { Canvas } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { DataTransmission } from './animation/DataTransmission'
import type { SystemComponentId } from './assets/hardwareData'
import { createProceduralTextures } from './assets/proceduralTextures'
import { CameraRig } from './camera/CameraRig'
import { CircuitTraces } from './components/CircuitTraces'
import { CPU } from './components/CPU'
import { GPU } from './components/GPU'
import { Memory } from './components/Memory'
import { Motherboard } from './components/Motherboard'
import { NetworkController } from './components/NetworkController'
import { Storage } from './components/Storage'
import { PostProcessingRig } from './lighting/PostProcessingRig'
import { StudioLighting } from './lighting/StudioLighting'
import { createMaterialLibrary } from './materials/pbrMaterials'
import type { QualityPresetConfig } from './performance/qualityPresets'
import { SceneFpsProbe } from './performance/useSceneMetrics'

interface SystemSceneProps {
  selectedId: SystemComponentId
  hoveredId: SystemComponentId | null
  explodeAmount: number
  shouldAnimate: boolean
  isVisible: boolean
  resetSignal: number
  preset: QualityPresetConfig
  onSelect: (id: SystemComponentId) => void
  onHover: (id: SystemComponentId | null) => void
  onFpsSample?: (fps: number, frameMs: number) => void
}

function SceneContent({
  selectedId,
  hoveredId,
  explodeAmount,
  shouldAnimate,
  resetSignal,
  preset,
  onSelect,
  onHover,
  onFpsSample,
}: Omit<SystemSceneProps, 'isVisible'>) {
  const textures = useMemo(() => createProceduralTextures(), [])
  const materials = useMemo(() => createMaterialLibrary(textures), [textures])

  useEffect(() => {
    return () => {
      materials.dispose()
      textures.dispose()
    }
  }, [materials, textures])

  return (
    <>
      <StudioLighting preset={preset} />
      <CameraRig selectedId={selectedId} resetSignal={resetSignal} shouldAnimate={shouldAnimate} />
      {onFpsSample && <SceneFpsProbe onSample={onFpsSample} />}

      <group>
        <Motherboard materials={materials} />
        <CircuitTraces materials={materials} selectedId={selectedId} hoveredId={hoveredId} />
        <CPU
          materials={materials}
          selectedId={selectedId}
          hoveredId={hoveredId}
          explodeAmount={explodeAmount}
          onSelect={onSelect}
          onHover={onHover}
        />
        <GPU
          materials={materials}
          selectedId={selectedId}
          hoveredId={hoveredId}
          explodeAmount={explodeAmount}
          enableFans={preset.enableFans}
          shouldAnimate={shouldAnimate}
          onSelect={onSelect}
          onHover={onHover}
        />
        <Memory
          materials={materials}
          selectedId={selectedId}
          hoveredId={hoveredId}
          explodeAmount={explodeAmount}
          onSelect={onSelect}
          onHover={onHover}
        />
        <Storage
          materials={materials}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelect={onSelect}
          onHover={onHover}
        />
        <NetworkController
          materials={materials}
          selectedId={selectedId}
          hoveredId={hoveredId}
          onSelect={onSelect}
          onHover={onHover}
        />
        <DataTransmission
          materials={materials}
          enabled={preset.enablePackets && shouldAnimate}
        />
      </group>

      <PostProcessingRig preset={preset} />
    </>
  )
}

export default function SystemScene(props: SystemSceneProps) {
  return (
    <Canvas
      dpr={props.preset.dpr}
      shadows={props.preset.shadows}
      frameloop={props.isVisible ? 'always' : 'demand'}
      camera={{ position: [4.8, 4.0, 5.0], fov: 36, near: 0.1, far: 40 }}
      gl={{
        antialias: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.15,
      }}
      onPointerMissed={() => props.onHover(null)}
    >
      <SceneContent
        selectedId={props.selectedId}
        hoveredId={props.hoveredId}
        explodeAmount={props.explodeAmount}
        shouldAnimate={props.shouldAnimate}
        resetSignal={props.resetSignal}
        preset={props.preset}
        onSelect={props.onSelect}
        onHover={props.onHover}
        onFpsSample={props.onFpsSample}
      />
    </Canvas>
  )
}
