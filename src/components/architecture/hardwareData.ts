export type HardwareComponentId =
  | 'cpu'
  | 'cores'
  | 'cache'
  | 'ram'
  | 'gpu'
  | 'pcie'
  | 'storage'
  | 'nic'

export interface HardwareComponentInfo {
  id: HardwareComponentId
  label: string
  shortCode: string
  role: string
  description: string
  topics: string[]
  connections: HardwareComponentId[]
  primaryLink: {
    label: string
    to: string
    isPreview?: boolean
  }
}

export const HARDWARE_COMPONENTS: Record<HardwareComponentId, HardwareComponentInfo> = {
  cpu: {
    id: 'cpu',
    label: 'CPU Package',
    shortCode: 'CPU',
    role: 'Instruction Execution & Privilege Rings',
    description:
      'Executes user-space (Ring 3) and kernel-space (Ring 0) instructions, handles hardware interrupts, and switches between scheduled tasks.',
    topics: ['Scheduling', 'Context switching', 'CPU affinity'],
    connections: ['cores', 'cache', 'ram', 'pcie'],
    primaryLink: {
      label: 'CPU Scheduling Challenges',
      to: '/problems?category=CPU%20Scheduling',
    },
  },
  cores: {
    id: 'cores',
    label: 'CPU Cores (0–3)',
    shortCode: 'CORES',
    role: 'Parallel Execution Units',
    description:
      'Independent hardware threads scheduled by Linux EEVDF/CFS. Pinning threads with sched_setaffinity preserves L1/L2 locality.',
    topics: ['sched_setaffinity(2)', 'Concurrency', 'Thread synchronization'],
    connections: ['cpu', 'cache'],
    primaryLink: {
      label: 'Open CPU Affinity Challenge',
      to: '/problems/cpu-affinity-challenge',
    },
  },
  cache: {
    id: 'cache',
    label: 'Cache Hierarchy (L1/L2/L3)',
    shortCode: 'CACHE',
    role: 'Low-Latency SRAM Tiers',
    description:
      'Bridges the speed gap between registers and DRAM. Cache-line misses and false sharing dominate latency in hot loops.',
    topics: ['Cache hierarchy', 'Cache locality', 'Performance engineering'],
    connections: ['cpu', 'cores', 'ram'],
    primaryLink: {
      label: 'Performance Engineering',
      to: '/problems?category=Performance%20Engineering',
    },
  },
  ram: {
    id: 'ram',
    label: 'System Memory (RAM)',
    shortCode: 'RAM',
    role: 'Physical Frames & Page Tables',
    description:
      'Backed by kernel virtual memory mappings, demand paging, Copy-on-Write (CoW), and page-fault handlers.',
    topics: ['Virtual memory', 'Paging', 'Copy-on-Write', 'Allocation'],
    connections: ['cpu', 'cache', 'pcie'],
    primaryLink: {
      label: 'Memory Management Challenges',
      to: '/problems?category=Memory%20Management',
    },
  },
  pcie: {
    id: 'pcie',
    label: 'PCIe Root Complex & Bus',
    shortCode: 'PCIe',
    role: 'High-Speed Peripheral Interconnect',
    description:
      'Connects the CPU/memory complex to NVMe, NIC, and GPU endpoints via memory-mapped I/O (MMIO) and DMA rings.',
    topics: ['Hardware interfaces', 'MMIO', 'DMA'],
    connections: ['cpu', 'ram', 'gpu', 'storage', 'nic'],
    primaryLink: {
      label: 'Hardware Interfaces',
      to: '/problems?category=Hardware%20Interfaces',
    },
  },
  gpu: {
    id: 'gpu',
    label: 'GPU / Accelerator',
    shortCode: 'GPU',
    role: 'Parallel Compute & Display Endpoint',
    description:
      'Communicates over PCIe lanes via kernel DRM/KMS drivers and DMA command buffers.',
    topics: ['Kernel drivers', 'DMA buffers'],
    connections: ['pcie'],
    primaryLink: {
      label: 'Explore Learning Paths',
      to: '/learn',
      isPreview: true,
    },
  },
  storage: {
    id: 'storage',
    label: 'NVMe Storage',
    shortCode: 'NVMe',
    role: 'Block Device & Page Cache Backing',
    description:
      'Persists filesystems accessed through the Linux Virtual File System (VFS), file descriptors, and page cache.',
    topics: ['Filesystems', 'File descriptors', 'Block I/O'],
    connections: ['pcie'],
    primaryLink: {
      label: 'File Systems Challenges',
      to: '/problems?category=File%20Systems',
    },
  },
  nic: {
    id: 'nic',
    label: 'Network Controller (NIC)',
    shortCode: 'NIC',
    role: 'Packet Rx/Tx & Interrupts',
    description:
      'Transfers network frames via DMA ring buffers and kernel socket layers (AF_INET, TCP/IP, epoll).',
    topics: ['Networking', 'POSIX sockets', 'TCP/IP'],
    connections: ['pcie'],
    primaryLink: {
      label: 'Networking Challenges',
      to: '/problems?category=Networking',
    },
  },
}

export const HARDWARE_COMPONENT_LIST: HardwareComponentInfo[] = Object.values(HARDWARE_COMPONENTS)
