import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'

export function SceneFpsProbe({
  onSample,
}: {
  onSample: (fps: number, frameMs: number) => void
}) {
  const frames = useRef(0)
  const elapsed = useRef(0)

  useFrame((_, delta) => {
    frames.current++
    elapsed.current += delta
    if (elapsed.current >= 1.0) {
      const fps = Math.round(frames.current / elapsed.current)
      const frameMs = Number(((elapsed.current / frames.current) * 1000).toFixed(1))
      onSample(fps, frameMs)
      frames.current = 0
      elapsed.current = 0
    }
  })

  return null
}
