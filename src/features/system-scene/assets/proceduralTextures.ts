import * as THREE from 'three'

export interface ProceduralTextureSet {
  pcbColorMap: THREE.CanvasTexture
  pcbBumpMap: THREE.CanvasTexture
  brushedMetalMap: THREE.CanvasTexture
  siliconDieMap: THREE.CanvasTexture
  dispose: () => void
}

export function createProceduralTextures(): ProceduralTextureSet {
  // 1. Motherboard PCB Color + Silkscreen + Trace Map
  const pcbCanvas = document.createElement('canvas')
  pcbCanvas.width = 1024
  pcbCanvas.height = 1024
  const pCtx = pcbCanvas.getContext('2d')!

  pCtx.fillStyle = '#181c1a'
  pCtx.fillRect(0, 0, 1024, 1024)

  // Subtle fiberglass weave grid
  pCtx.strokeStyle = 'rgba(255,255,255,0.025)'
  pCtx.lineWidth = 1
  for (let i = 0; i < 1024; i += 16) {
    pCtx.beginPath()
    pCtx.moveTo(i, 0)
    pCtx.lineTo(i, 1024)
    pCtx.stroke()
    pCtx.beginPath()
    pCtx.moveTo(0, i)
    pCtx.lineTo(1024, i)
    pCtx.stroke()
  }

  // Copper/dark-green PCB trace bundles
  pCtx.strokeStyle = '#26382e'
  pCtx.lineWidth = 2.5
  for (let i = 0; i < 24; i++) {
    const offset = i * 8
    pCtx.beginPath()
    pCtx.moveTo(280 + offset, 260)
    pCtx.lineTo(280 + offset, 420)
    pCtx.lineTo(440 + offset, 520)
    pCtx.lineTo(760, 520 + offset * 0.5)
    pCtx.stroke()
  }

  // Silkscreen markings
  pCtx.strokeStyle = 'rgba(220, 228, 224, 0.28)'
  pCtx.lineWidth = 2
  pCtx.strokeRect(48, 48, 928, 928)
  pCtx.fillStyle = 'rgba(220, 228, 224, 0.45)'
  pCtx.font = 'bold 20px monospace'
  pCtx.fillText('KERNELLABS // ATX-SYS-REV2', 72, 940)
  pCtx.font = '14px monospace'
  pCtx.fillText('PCIe x16 GEN4', 220, 650)
  pCtx.fillText('DIMM_A1 A2 B1 B2', 640, 180)
  pCtx.fillText('M2_NVME_0', 300, 790)

  const pcbColorMap = new THREE.CanvasTexture(pcbCanvas)
  pcbColorMap.colorSpace = THREE.SRGBColorSpace
  pcbColorMap.anisotropy = 4

  // 2. PCB Bump Map (trace relief)
  const bumpCanvas = document.createElement('canvas')
  bumpCanvas.width = 512
  bumpCanvas.height = 512
  const bCtx = bumpCanvas.getContext('2d')!
  bCtx.fillStyle = '#404040'
  bCtx.fillRect(0, 0, 512, 512)
  bCtx.strokeStyle = '#909090'
  bCtx.lineWidth = 2
  for (let i = 0; i < 20; i++) {
    const off = i * 5
    bCtx.beginPath()
    bCtx.moveTo(140 + off, 120)
    bCtx.lineTo(140 + off, 210)
    bCtx.lineTo(220 + off, 260)
    bCtx.lineTo(390, 260 + off * 0.5)
    bCtx.stroke()
  }
  const pcbBumpMap = new THREE.CanvasTexture(bumpCanvas)

  // 3. Brushed Aluminum Grain Map
  const metalCanvas = document.createElement('canvas')
  metalCanvas.width = 512
  metalCanvas.height = 512
  const mCtx = metalCanvas.getContext('2d')!
  mCtx.fillStyle = '#808080'
  mCtx.fillRect(0, 0, 512, 512)
  for (let y = 0; y < 512; y++) {
    const v = 115 + ((y * 37) % 30)
    mCtx.fillStyle = `rgb(${v},${v},${v})`
    mCtx.fillRect(0, y, 512, 1)
  }
  const brushedMetalMap = new THREE.CanvasTexture(metalCanvas)

  // 4. Conceptual Silicon Die Core & Cache Grid
  const dieCanvas = document.createElement('canvas')
  dieCanvas.width = 512
  dieCanvas.height = 512
  const dCtx = dieCanvas.getContext('2d')!
  dCtx.fillStyle = '#182026'
  dCtx.fillRect(0, 0, 512, 512)

  // 4 conceptual core tiles
  const coreCoords = [
    [40, 40],
    [276, 40],
    [40, 276],
    [276, 276],
  ]
  for (const [cx, cy] of coreCoords) {
    dCtx.fillStyle = '#25313a'
    dCtx.fillRect(cx, cy, 196, 196)
    dCtx.strokeStyle = '#4ADE80'
    dCtx.lineWidth = 2
    dCtx.strokeRect(cx, cy, 196, 196)
    // Internal logic/cache sub-blocks
    dCtx.fillStyle = '#1b242b'
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        dCtx.fillRect(cx + 14 + c * 44, cy + 14 + r * 44, 34, 34)
      }
    }
  }
  // Shared L3 cache ring in center
  dCtx.fillStyle = '#143322'
  dCtx.fillRect(190, 190, 132, 132)
  dCtx.strokeStyle = '#22C55E'
  dCtx.lineWidth = 3
  dCtx.strokeRect(190, 190, 132, 132)

  const siliconDieMap = new THREE.CanvasTexture(dieCanvas)
  siliconDieMap.colorSpace = THREE.SRGBColorSpace

  return {
    pcbColorMap,
    pcbBumpMap,
    brushedMetalMap,
    siliconDieMap,
    dispose: () => {
      pcbColorMap.dispose()
      pcbBumpMap.dispose()
      brushedMetalMap.dispose()
      siliconDieMap.dispose()
    },
  }
}
