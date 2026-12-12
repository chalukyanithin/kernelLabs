import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing'
import type { QualityPresetConfig } from '../performance/qualityPresets'

export function PostProcessingRig({ preset }: { preset: QualityPresetConfig }) {
  if (!preset.enableBloom && !preset.enableVignette) {
    return null
  }

  return (
    <EffectComposer multisampling={preset.id === 'high' ? 4 : 0}>
      <Bloom
        intensity={preset.enableBloom ? 0.42 : 0}
        luminanceThreshold={1.45}
        luminanceSmoothing={0.2}
        mipmapBlur
      />
      <Vignette eskil={false} offset={0.22} darkness={preset.enableVignette ? 0.45 : 0} />
    </EffectComposer>
  )
}
