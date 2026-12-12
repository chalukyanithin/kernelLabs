export type SystemComponentId =
  | 'overview'
  | 'cpu'
  | 'ram'
  | 'gpu'
  | 'storage'
  | 'nic'
  | 'pcie'

export interface SystemTopicLink {
  label: string
  to: string
  isPreview?: boolean
}

export interface SystemComponentMeta {
  id: SystemComponentId
  label: string
  shortCode: string
  subtitle: string
  description: string
  concepts: string[]
  explodedSupported: boolean
  links: SystemTopicLink[]
}

export const SYSTEM_COMPONENTS: Record<SystemComponentId, SystemComponentMeta> = {
  overview: {
    id: 'overview',
    label: 'System Overview',
    shortCode: 'SYS',
    subtitle: 'Conceptual ATX Motherboard & Subsystems',
    description:
      'Interactive 3D representation of a modern computer system. Select any hardware subsystem to focus the camera, inspect internal layers, and jump to matching Linux challenges.',
    concepts: ['System calls', 'Virtual memory', 'Scheduling', 'Interrupts', 'DMA'],
    explodedSupported: false,
    links: [{ label: 'Browse All Challenges', to: '/problems' }],
  },
  cpu: {
    id: 'cpu',
    label: 'CPU Package & Socket',
    shortCode: 'CPU',
    subtitle: 'Brushed IHS • Conceptual Die • Substrate • Socket',
    description:
      'Executes user-space and kernel-space instructions across multiple cores with L1/L2/L3 cache tiers. Explode the package to inspect the heat spreader, conceptual silicon die, substrate, and socket.',
    concepts: ['Processes', 'Scheduling', 'Context switching', 'System calls', 'CPU affinity'],
    explodedSupported: true,
    links: [
      { label: '#1 Your First System Call', to: '/problems/your-first-system-call' },
      { label: '#2 Create a Child Process', to: '/problems/create-a-child-process' },
      { label: '#11 CPU Affinity Challenge', to: '/problems/cpu-affinity-challenge', isPreview: true },
    ],
  },
  ram: {
    id: 'ram',
    label: 'System Memory (DDR DIMMs)',
    shortCode: 'RAM',
    subtitle: '4-Channel DIMMs • DRAM ICs • Gold Contacts • Spreaders',
    description:
      'Stores active process pages, kernel slab caches, and page tables. Linux maps virtual pages to physical DRAM frames lazily via demand paging and Copy-on-Write.',
    concepts: ['Virtual memory', 'Page faults', 'Memory allocation', 'Copy-on-write'],
    explodedSupported: true,
    links: [
      { label: '#6 Fix the Memory Leak', to: '/problems/fix-the-memory-leak', isPreview: true },
      { label: '#9 Copy-on-Write Investigation', to: '/problems/copy-on-write-investigation', isPreview: true },
      { label: '#10 Understanding Page Faults', to: '/problems/understanding-page-faults', isPreview: true },
    ],
  },
  gpu: {
    id: 'gpu',
    label: 'Graphics Card (PCIe x16)',
    shortCode: 'GPU',
    subtitle: 'Shroud • Dual Fans • Finned Heatsink • VRAM • Backplate',
    description:
      'High-bandwidth accelerator attached over 16 PCIe lanes. The Linux kernel coordinates command submission, DMA buffer transfers, and hardware interrupts.',
    concepts: ['Hardware communication', 'DMA', 'Device drivers', 'Interrupts'],
    explodedSupported: true,
    links: [
      { label: 'Hardware Interfaces', to: '/problems?category=Hardware%20Interfaces', isPreview: true },
      { label: 'Kernel Development Track', to: '/learn' },
    ],
  },
  storage: {
    id: 'storage',
    label: 'M.2 NVMe Storage',
    shortCode: 'NVMe',
    subtitle: 'Controller IC • NAND Packages • M-Key • Heatsink',
    description:
      'Non-volatile flash storage connected via PCIe lanes. Accessed by Linux applications through file descriptors, the Virtual File System (VFS), and the page cache.',
    concepts: ['Filesystems', 'File descriptors', 'I/O operations'],
    explodedSupported: false,
    links: [
      { label: '#5 File Descriptor Detective', to: '/problems/file-descriptor-detective', isPreview: true },
      { label: '#13 The Missing File', to: '/problems/the-missing-file', isPreview: true },
    ],
  },
  nic: {
    id: 'nic',
    label: 'Network Controller',
    shortCode: 'NIC',
    subtitle: 'RJ45 / PHY Cage • MAC Controller • DMA Rings',
    description:
      'Handles Ethernet frames and TCP/IP offloads using DMA ring buffers and kernel NAPI polling, exposed to user space via POSIX sockets.',
    concepts: ['Socket programming', 'TCP', 'Networking fundamentals'],
    explodedSupported: false,
    links: [
      { label: '#12 Implement a TCP Echo Server', to: '/problems/implement-a-tcp-echo-server', isPreview: true },
    ],
  },
  pcie: {
    id: 'pcie',
    label: 'PCIe Bus & Chipset',
    shortCode: 'PCIe',
    subtitle: 'Point-to-Point Serial Lanes & Root Complex',
    description:
      'Routes memory-mapped I/O (MMIO) and DMA transactions between the CPU/RAM complex and high-speed peripheral endpoints.',
    concepts: ['Hardware communication', 'DMA', 'BARs & MMIO', 'Interrupts'],
    explodedSupported: false,
    links: [{ label: 'Kernel & Embedded Tracks', to: '/learn' }],
  },
}

export const FOCUSABLE_COMPONENTS: SystemComponentId[] = [
  'overview',
  'cpu',
  'ram',
  'gpu',
  'storage',
  'nic',
]
