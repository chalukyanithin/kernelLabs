import * as THREE from 'three'
import type { ProceduralTextureSet } from '../assets/proceduralTextures'

export interface HardwareMaterialLibrary {
  pcbMain: THREE.MeshStandardMaterial
  pcbDark: THREE.MeshStandardMaterial
  matteGraphite: THREE.MeshStandardMaterial
  shroudMatte: THREE.MeshStandardMaterial
  brushedAluminum: THREE.MeshStandardMaterial
  anodizedDark: THREE.MeshStandardMaterial
  copperTrace: THREE.MeshStandardMaterial
  goldContact: THREE.MeshStandardMaterial
  siliconDie: THREE.MeshPhysicalMaterial
  icPackage: THREE.MeshStandardMaterial
  ceramicCap: THREE.MeshStandardMaterial
  steelSilver: THREE.MeshStandardMaterial
  signalIdle: THREE.MeshStandardMaterial
  signalActive: THREE.MeshStandardMaterial
  dispose: () => void
}

export function createMaterialLibrary(textures: ProceduralTextureSet): HardwareMaterialLibrary {
  const pcbMain = new THREE.MeshStandardMaterial({
    map: textures.pcbColorMap,
    bumpMap: textures.pcbBumpMap,
    bumpScale: 0.015,
    roughness: 0.58,
    metalness: 0.18,
  })

  const pcbDark = new THREE.MeshStandardMaterial({
    color: '#181d1a',
    roughness: 0.62,
    metalness: 0.16,
  })

  const matteGraphite = new THREE.MeshStandardMaterial({
    color: '#202422',
    roughness: 0.68,
    metalness: 0.14,
  })

  const shroudMatte = new THREE.MeshStandardMaterial({
    color: '#252927',
    roughness: 0.52,
    metalness: 0.28,
  })

  const brushedAluminum = new THREE.MeshStandardMaterial({
    color: '#aeb5bc',
    bumpMap: textures.brushedMetalMap,
    bumpScale: 0.008,
    roughness: 0.3,
    metalness: 0.88,
  })

  const anodizedDark = new THREE.MeshStandardMaterial({
    color: '#343a37',
    bumpMap: textures.brushedMetalMap,
    bumpScale: 0.005,
    roughness: 0.38,
    metalness: 0.78,
  })

  const copperTrace = new THREE.MeshStandardMaterial({
    color: '#b87333',
    roughness: 0.32,
    metalness: 0.86,
  })

  const goldContact = new THREE.MeshStandardMaterial({
    color: '#d9a426',
    roughness: 0.24,
    metalness: 0.94,
  })

  const siliconDie = new THREE.MeshPhysicalMaterial({
    map: textures.siliconDieMap,
    roughness: 0.18,
    metalness: 0.72,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  })

  const icPackage = new THREE.MeshStandardMaterial({
    color: '#1e2220',
    roughness: 0.45,
    metalness: 0.22,
  })

  const ceramicCap = new THREE.MeshStandardMaterial({
    color: '#b77935',
    roughness: 0.36,
    metalness: 0.12,
  })

  const steelSilver = new THREE.MeshStandardMaterial({
    color: '#9ca3af',
    roughness: 0.28,
    metalness: 0.9,
  })

  const signalIdle = new THREE.MeshStandardMaterial({
    color: '#166534',
    emissive: '#22C55E',
    emissiveIntensity: 0.45,
    roughness: 0.3,
    metalness: 0.2,
    toneMapped: false,
  })

  const signalActive = new THREE.MeshStandardMaterial({
    color: '#4ADE80',
    emissive: '#22C55E',
    emissiveIntensity: 1.9,
    roughness: 0.2,
    metalness: 0.1,
    toneMapped: false,
  })

  const all = [
    pcbMain,
    pcbDark,
    matteGraphite,
    shroudMatte,
    brushedAluminum,
    anodizedDark,
    copperTrace,
    goldContact,
    siliconDie,
    icPackage,
    ceramicCap,
    steelSilver,
    signalIdle,
    signalActive,
  ]

  return {
    pcbMain,
    pcbDark,
    matteGraphite,
    shroudMatte,
    brushedAluminum,
    anodizedDark,
    copperTrace,
    goldContact,
    siliconDie,
    icPackage,
    ceramicCap,
    steelSilver,
    signalIdle,
    signalActive,
    dispose: () => {
      for (const mat of all) mat.dispose()
    },
  }
}
