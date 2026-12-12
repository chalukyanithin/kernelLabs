export type VisualizationKind = '2d-diagram' | '3d-scene'

export type FutureSubsystemTopic =
  | 'zombie-process-tree'
  | 'virtual-memory'
  | 'cpu-scheduling'
  | 'copy-on-write'
  | 'cpu-cache'
  | 'system-calls'
  | 'kernel-architecture'
  | 'interrupt-handling'
  | 'dma'
  | 'pcie-communication'

export type PlaybackSpeed = 0.5 | 1 | 2

export interface SimulationStepDescriptor {
  id: string
  title: string
  annotation: string
  commandOrSyscall?: string
}

export interface VisualizationDescriptor {
  id: FutureSubsystemTopic
  title: string
  kind: VisualizationKind
  telemetryDisclaimer: string
}
