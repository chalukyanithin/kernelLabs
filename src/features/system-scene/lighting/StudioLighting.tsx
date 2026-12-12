import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import type { QualityPresetConfig } from '../performance/qualityPresets'

interface StudioLightingProps {
  preset: QualityPresetConfig
}

export function StudioLighting({ preset }: StudioLightingProps) {
  return (
    <>
      <color attach="background" args={['#080909']} />

      {/* Balanced neutral studio base */}
      <ambientLight intensity={0.28} color="#e5e7eb" />

      {/* Large soft key light (front-right elevated) */}
      <directionalLight
        position={[4.5, 6.5, 4.5]}
        intensity={1.65}
        color="#f8fafc"
        castShadow={preset.shadows}
        shadow-mapSize={[preset.shadowMapSize, preset.shadowMapSize]}
        shadow-bias={-0.0004}
        shadow-camera-near={1}
        shadow-camera-far={18}
        shadow-camera-left={-3.5}
        shadow-camera-right={3.5}
        shadow-camera-top={3.5}
        shadow-camera-bottom={-3.5}
      />

      {/* Cool fill light (left) to keep dark graphite surfaces readable */}
      <directionalLight position={[-5.5, 3.5, 2.5]} intensity={0.75} color="#cbd5e1" />

      {/* Rim light (rear-left) to carve crisp hardware silhouettes */}
      <directionalLight position={[-3.5, 4.0, -5.0]} intensity={1.1} color="#f1f5f9" />

      {/* Restrained green accent light near CPU/PCIe plane */}
      <pointLight position={[0.2, 1.4, 0.2]} intensity={0.55} distance={6} color="#22C55E" />

      {/* Procedural Studio HDRI Environment for metallic & clearcoat reflections */}
      {preset.enableEnvMap && (
        <Environment resolution={256}>
          <group rotation={[-Math.PI / 3, 0, 0]}>
            <Lightformer
              form="rect"
              intensity={1.1}
              color="#e5e7eb"
              position={[0, 4, -2]}
              scale={[8, 4, 1]}
            />
            <Lightformer
              form="rect"
              intensity={0.75}
              color="#cbd5e1"
              position={[-5, 2, 1]}
              rotation={[0, Math.PI / 2, 0]}
              scale={[6, 3, 1]}
            />
            <Lightformer
              form="rect"
              intensity={0.65}
              color="#dcfce7"
              position={[5, 1.5, 2]}
              rotation={[0, -Math.PI / 2, 0]}
              scale={[5, 2, 1]}
            />
          </group>
        </Environment>
      )}

      {preset.shadows && (
        <ContactShadows
          position={[0, -0.04, 0]}
          opacity={0.55}
          scale={8}
          blur={2.1}
          far={2.5}
          resolution={256}
          color="#000000"
        />
      )}
    </>
  )
}
