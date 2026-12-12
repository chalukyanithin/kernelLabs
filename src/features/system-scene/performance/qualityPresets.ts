export type QualityPreset = 'high' | 'balanced' | 'low'

export interface QualityPresetConfig {
  id: QualityPreset
  label: string
  dpr: [number, number]
  shadows: boolean
  shadowMapSize: number
  enableBloom: boolean
  enableVignette: boolean
  enableEnvMap: boolean
  enableFans: boolean
  enablePackets: boolean
}

export const QUALITY_PRESETS: Record<QualityPreset, QualityPresetConfig> = {
  high: {
    id: 'high',
    label: 'High',
    dpr: [1, 2],
    shadows: true,
    shadowMapSize: 2048,
    enableBloom: true,
    enableVignette: true,
    enableEnvMap: true,
    enableFans: true,
    enablePackets: true,
  },
  balanced: {
    id: 'balanced',
    label: 'Balanced',
    dpr: [1, 1.5],
    shadows: true,
    shadowMapSize: 1024,
    enableBloom: true,
    enableVignette: false,
    enableEnvMap: true,
    enableFans: true,
    enablePackets: true,
  },
  low: {
    id: 'low',
    label: 'Low',
    dpr: [1, 1],
    shadows: false,
    shadowMapSize: 512,
    enableBloom: false,
    enableVignette: false,
    enableEnvMap: true,
    enableFans: false,
    enablePackets: false,
  },
}
