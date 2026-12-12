import { Html, OrbitControls } from '@react-three/drei'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib'
import { HARDWARE_COMPONENTS, type HardwareComponentId } from './hardwareData'

interface SystemArchitecture3DProps {
  selectedId: HardwareComponentId
  hoveredId: HardwareComponentId | null
  exploded: boolean
  shouldAnimate: boolean
  isVisible: boolean
  resetSignal: number
  onSelect: (id: HardwareComponentId) => void
  onHover: (id: HardwareComponentId | null) => void
}

const DEFAULT_CAM_POS = new THREE.Vector3(6.4, 5.2, 6.8)
const DEFAULT_TARGET = new THREE.Vector3(0, 0.2, 0)

function CameraController({ resetSignal }: { resetSignal: number }) {
  const controlsRef = useRef<OrbitControlsImpl | null>(null)
  const { camera } = useThree()

  useEffect(() => {
    if (resetSignal === 0) return
    camera.position.copy(DEFAULT_CAM_POS)
    if (controlsRef.current) {
      controlsRef.current.target.copy(DEFAULT_TARGET)
      controlsRef.current.update()
    }
  }, [resetSignal, camera])

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enablePan={false}
      enableDamping
      dampingFactor={0.08}
      minDistance={5.2}
      maxDistance={12.5}
      minPolarAngle={0.35}
      maxPolarAngle={Math.PI / 2.15}
    />
  )
}

interface HardwareMeshProps {
  id: HardwareComponentId
  label: string
  basePos: [number, number, number]
  explodeOffset: [number, number, number]
  exploded: boolean
  selectedId: HardwareComponentId
  hoveredId: HardwareComponentId | null
  onSelect: (id: HardwareComponentId) => void
  onHover: (id: HardwareComponentId | null) => void
  children: (highlighted: boolean, active: boolean) => React.ReactNode
}

function ExplodableNode({
  id,
  label,
  basePos,
  explodeOffset,
  exploded,
  selectedId,
  hoveredId,
  onSelect,
  onHover,
  children,
}: HardwareMeshProps) {
  const groupRef = useRef<THREE.Group | null>(null)
  const targetVec = useMemo(() => new THREE.Vector3(), [])

  const focusId = hoveredId ?? selectedId
  const isActive = focusId === id
  const isConnected = HARDWARE_COMPONENTS[focusId].connections.includes(id)
  const highlighted = isActive || isConnected

  useFrame((_, delta) => {
    if (!groupRef.current) return
    const factor = exploded ? 1 : 0
    targetVec.set(
      basePos[0] + explodeOffset[0] * factor,
      basePos[1] + explodeOffset[1] * factor,
      basePos[2] + explodeOffset[2] * factor,
    )
    groupRef.current.position.lerp(targetVec, Math.min(1, delta * 7))
  })

  return (
    <group
      ref={groupRef}
      position={basePos}
      onClick={(e) => {
        e.stopPropagation()
        onSelect(id)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        onHover(id)
      }}
      onPointerOut={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'auto'
        onHover(null)
      }}
    >
      {children(highlighted, isActive)}
      {isActive && (
        <Html position={[0, 0.72, 0]} center distanceFactor={10} zIndexRange={[10, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded border border-[#22C55E]/60 bg-[#080909]/95 px-2 py-0.5 font-mono text-[10px] font-medium text-[#F5F5F5] shadow-md">
            {label}
          </div>
        </Html>
      )}
    </group>
  )
}

function DataPackets({
  shouldAnimate,
  exploded,
}: {
  shouldAnimate: boolean
  exploded: boolean
}) {
  const packet1 = useRef<THREE.Mesh | null>(null)
  const packet2 = useRef<THREE.Mesh | null>(null)
  const packet3 = useRef<THREE.Mesh | null>(null)

  useFrame(({ clock }) => {
    if (!shouldAnimate) return
    const t = clock.getElapsedTime()
    const yBase = exploded ? 0.45 : 0.14

    if (packet1.current) {
      // CPU <-> RAM bus
      const p = (Math.sin(t * 1.8) + 1) * 0.5
      packet1.current.position.set(THREE.MathUtils.lerp(-0.9, 1.35, p), yBase, -0.8)
    }
    if (packet2.current) {
      // CPU <-> PCIe <-> GPU/NVMe
      const p = (t * 0.45) % 1
      packet2.current.position.set(THREE.MathUtils.lerp(-0.85, 1.4, p), yBase, 0.7)
    }
    if (packet3.current) {
      // PCIe <-> NIC
      const p = (t * 0.6 + 0.4) % 1
      packet3.current.position.set(-1.55, yBase, THREE.MathUtils.lerp(0.65, 1.95, p))
    }
  })

  if (!shouldAnimate) return null

  return (
    <group>
      <mesh ref={packet1}>
        <boxGeometry args={[0.1, 0.06, 0.1]} />
        <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={1.2} />
      </mesh>
      <mesh ref={packet2}>
        <boxGeometry args={[0.1, 0.06, 0.1]} />
        <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={1.2} />
      </mesh>
      <mesh ref={packet3}>
        <boxGeometry args={[0.1, 0.06, 0.1]} />
        <meshStandardMaterial color="#4ADE80" emissive="#22C55E" emissiveIntensity={1.2} />
      </mesh>
    </group>
  )
}

function ComputerSystemScene({
  selectedId,
  hoveredId,
  exploded,
  shouldAnimate,
  resetSignal,
  onSelect,
  onHover,
}: Omit<SystemArchitecture3DProps, 'isVisible'>) {
  const focusId = hoveredId ?? selectedId

  const traceMaterial = (idA: HardwareComponentId, idB: HardwareComponentId) => {
    const active =
      focusId === idA ||
      focusId === idB ||
      (HARDWARE_COMPONENTS[focusId].connections.includes(idA) &&
        HARDWARE_COMPONENTS[focusId].connections.includes(idB))
    return (
      <meshStandardMaterial
        color={active ? '#4ADE80' : '#166534'}
        emissive="#22C55E"
        emissiveIntensity={active ? 0.9 : 0.25}
      />
    )
  }

  return (
    <>
      <color attach="background" args={['#080909']} />
      <ambientLight intensity={0.45} />
      <directionalLight position={[6, 10, 6]} intensity={1.1} color="#f5f5f5" />
      <pointLight position={[-4, 4, -4]} intensity={0.45} color="#22C55E" />

      <CameraController resetSignal={resetSignal} />

      {/* Motherboard Substrate */}
      <group position={[0, -0.08, 0]}>
        <mesh receiveShadow>
          <boxGeometry args={[5.8, 0.14, 5.2]} />
          <meshStandardMaterial color="#0d100e" metalness={0.35} roughness={0.7} />
        </mesh>
        {/* Subtle PCB perimeter trim */}
        <mesh position={[0, 0.075, 0]}>
          <boxGeometry args={[5.76, 0.01, 5.16]} />
          <meshStandardMaterial color="#181b19" metalness={0.5} roughness={0.5} />
        </mesh>
      </group>

      {/* Illuminated Green Bus Traces */}
      <mesh position={[0.25, 0.01, -0.8]}>
        <boxGeometry args={[2.2, 0.02, 0.06]} />
        {traceMaterial('cpu', 'ram')}
      </mesh>
      <mesh position={[-0.9, 0.01, 0]}>
        <boxGeometry args={[0.06, 0.02, 1.5]} />
        {traceMaterial('cpu', 'pcie')}
      </mesh>
      <mesh position={[0.3, 0.01, 0.7]}>
        <boxGeometry args={[2.3, 0.02, 0.06]} />
        {traceMaterial('pcie', 'gpu')}
      </mesh>
      <mesh position={[-1.55, 0.01, 1.3]}>
        <boxGeometry args={[0.06, 0.02, 1.25]} />
        {traceMaterial('pcie', 'nic')}
      </mesh>
      <mesh position={[0.4, 0.01, 1.35]}>
        <boxGeometry args={[0.06, 0.02, 1.2]} />
        {traceMaterial('pcie', 'storage')}
      </mesh>

      {/* CPU Package */}
      <ExplodableNode
        id="cpu"
        label="CPU Package"
        basePos={[-0.95, 0.12, -0.85]}
        explodeOffset={[0, 0.55, 0]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <group>
            <mesh>
              <boxGeometry args={[1.55, 0.14, 1.55]} />
              <meshStandardMaterial
                color="#141816"
                metalness={0.65}
                roughness={0.35}
                emissive="#22C55E"
                emissiveIntensity={active ? 0.18 : highlighted ? 0.08 : 0}
              />
            </mesh>
            <mesh position={[0, 0.09, 0]}>
              <boxGeometry args={[1.28, 0.04, 1.28]} />
              <meshStandardMaterial color="#1f2421" metalness={0.75} roughness={0.25} />
            </mesh>
          </group>
        )}
      </ExplodableNode>

      {/* 4 CPU Cores */}
      <ExplodableNode
        id="cores"
        label="CPU Cores (0–3)"
        basePos={[-0.95, 0.28, -0.85]}
        explodeOffset={[0, 1.1, 0]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <group>
            {[
              [-0.3, -0.3],
              [0.3, -0.3],
              [-0.3, 0.3],
              [0.3, 0.3],
            ].map(([cx, cz], idx) => (
              <mesh key={idx} position={[cx, 0, cz]}>
                <boxGeometry args={[0.46, 0.1, 0.46]} />
                <meshStandardMaterial
                  color="#181B19"
                  metalness={0.6}
                  roughness={0.3}
                  emissive="#22C55E"
                  emissiveIntensity={active ? 0.35 : highlighted ? 0.16 : 0.05}
                />
              </mesh>
            ))}
          </group>
        )}
      </ExplodableNode>

      {/* Cache Hierarchy (L1/L2/L3) */}
      <ExplodableNode
        id="cache"
        label="L1 / L2 / L3 Cache"
        basePos={[-0.95, 0.24, -1.95]}
        explodeOffset={[0, 0.85, -0.35]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <group>
            {[0, 1, 2].map((tier) => (
              <mesh key={tier} position={[0, tier * 0.11, 0]}>
                <boxGeometry args={[1.35 - tier * 0.16, 0.08, 0.42]} />
                <meshStandardMaterial
                  color="#141816"
                  metalness={0.5}
                  roughness={0.4}
                  emissive="#22C55E"
                  emissiveIntensity={active ? 0.3 : highlighted ? 0.14 : 0.04}
                />
              </mesh>
            ))}
          </group>
        )}
      </ExplodableNode>

      {/* System RAM (4 DIMM Modules) */}
      <ExplodableNode
        id="ram"
        label="System RAM"
        basePos={[1.45, 0.42, -0.85]}
        explodeOffset={[0.45, 0.75, 0]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <group>
            {[-0.45, -0.15, 0.15, 0.45].map((rz, idx) => (
              <group key={idx} position={[0, 0, rz]}>
                <mesh>
                  <boxGeometry args={[1.3, 0.72, 0.1]} />
                  <meshStandardMaterial
                    color="#141716"
                    metalness={0.55}
                    roughness={0.35}
                    emissive="#22C55E"
                    emissiveIntensity={active ? 0.25 : highlighted ? 0.1 : 0}
                  />
                </mesh>
                <mesh position={[0, 0.37, 0]}>
                  <boxGeometry args={[1.26, 0.03, 0.06]} />
                  <meshStandardMaterial
                    color={highlighted ? '#4ADE80' : '#166534'}
                    emissive="#22C55E"
                    emissiveIntensity={highlighted ? 0.8 : 0.2}
                  />
                </mesh>
              </group>
            ))}
          </group>
        )}
      </ExplodableNode>

      {/* PCIe Root Complex & Bus */}
      <ExplodableNode
        id="pcie"
        label="PCIe Bus"
        basePos={[-0.4, 0.09, 0.7]}
        explodeOffset={[0, 0.35, 0]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <mesh>
            <boxGeometry args={[2.5, 0.12, 0.32]} />
            <meshStandardMaterial
              color="#141816"
              metalness={0.6}
              roughness={0.35}
              emissive="#22C55E"
              emissiveIntensity={active ? 0.32 : highlighted ? 0.15 : 0.04}
            />
          </mesh>
        )}
      </ExplodableNode>

      {/* GPU / Accelerator */}
      <ExplodableNode
        id="gpu"
        label="GPU"
        basePos={[1.45, 0.38, 1.05]}
        explodeOffset={[0.45, 0.85, 0.25]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <group>
            <mesh>
              <boxGeometry args={[2.1, 0.62, 0.92]} />
              <meshStandardMaterial
                color="#121514"
                metalness={0.65}
                roughness={0.32}
                emissive="#22C55E"
                emissiveIntensity={active ? 0.22 : highlighted ? 0.1 : 0}
              />
            </mesh>
            {/* Accent edge bar */}
            <mesh position={[0, 0.32, 0.42]}>
              <boxGeometry args={[1.8, 0.04, 0.04]} />
              <meshStandardMaterial
                color={highlighted ? '#4ADE80' : '#22C55E'}
                emissive="#22C55E"
                emissiveIntensity={highlighted ? 1.0 : 0.35}
              />
            </mesh>
          </group>
        )}
      </ExplodableNode>

      {/* NVMe Storage */}
      <ExplodableNode
        id="storage"
        label="NVMe Storage"
        basePos={[-0.05, 0.12, 1.85]}
        explodeOffset={[0, 0.65, 0.4]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <group>
            <mesh>
              <boxGeometry args={[1.35, 0.12, 0.56]} />
              <meshStandardMaterial
                color="#151917"
                metalness={0.5}
                roughness={0.4}
                emissive="#22C55E"
                emissiveIntensity={active ? 0.28 : highlighted ? 0.12 : 0}
              />
            </mesh>
            <mesh position={[-0.35, 0.08, 0]}>
              <boxGeometry args={[0.32, 0.05, 0.32]} />
              <meshStandardMaterial color="#262C28" metalness={0.7} roughness={0.25} />
            </mesh>
          </group>
        )}
      </ExplodableNode>

      {/* Network Controller */}
      <ExplodableNode
        id="nic"
        label="Network Controller"
        basePos={[-1.65, 0.18, 1.85]}
        explodeOffset={[-0.4, 0.7, 0.35]}
        exploded={exploded}
        selectedId={selectedId}
        hoveredId={hoveredId}
        onSelect={onSelect}
        onHover={onHover}
      >
        {(highlighted, active) => (
          <group>
            <mesh>
              <boxGeometry args={[0.92, 0.24, 0.72]} />
              <meshStandardMaterial
                color="#141816"
                metalness={0.6}
                roughness={0.35}
                emissive="#22C55E"
                emissiveIntensity={active ? 0.28 : highlighted ? 0.12 : 0}
              />
            </mesh>
            <mesh position={[-0.25, 0.04, 0.38]}>
              <boxGeometry args={[0.34, 0.2, 0.12]} />
              <meshStandardMaterial color="#323A35" metalness={0.8} roughness={0.2} />
            </mesh>
          </group>
        )}
      </ExplodableNode>

      <DataPackets shouldAnimate={shouldAnimate} exploded={exploded} />
    </>
  )
}

export default function SystemArchitecture3D(props: SystemArchitecture3DProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      frameloop={props.isVisible ? 'always' : 'demand'}
      camera={{ position: [6.4, 5.2, 6.8], fov: 38 }}
      gl={{ antialias: true, powerPreference: 'high-performance' }}
      onPointerMissed={() => props.onHover(null)}
    >
      <ComputerSystemScene
        selectedId={props.selectedId}
        hoveredId={props.hoveredId}
        exploded={props.exploded}
        shouldAnimate={props.shouldAnimate}
        resetSignal={props.resetSignal}
        onSelect={props.onSelect}
        onHover={props.onHover}
      />
    </Canvas>
  )
}
