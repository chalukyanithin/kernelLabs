import type { LearningPath } from '../types/learningPath'

export const LEARNING_PATHS: LearningPath[] = [
  {
    id: 'linux-fundamentals',
    slug: 'linux-fundamentals',
    title: 'Linux Fundamentals',
    level: 'Foundational',
    description:
      'Build fluency with POSIX file descriptors, process creation, environment resolution, and command-line inspection tools.',
    prerequisites: ['Basic C syntax', 'Familiarity with a Unix shell'],
    estimatedHours: 8,
    modules: [
      {
        id: 'lf-1',
        title: 'User Space vs Kernel Space',
        summary: 'Understand system call traps, file descriptors 0/1/2, and errno diagnostics.',
        topics: ['syscall(2)', 'STDOUT_FILENO', 'strerror(errno)', 'strace'],
        problemSlugs: ['your-first-system-call', 'the-missing-file'],
      },
      {
        id: 'lf-2',
        title: 'Descriptors & Redirection',
        summary: 'Manage process descriptor tables and prevent EMFILE resource leaks.',
        topics: ['open(2)', 'dup2(2)', 'RLIMIT_NOFILE'],
        problemSlugs: ['file-descriptor-detective'],
      },
    ],
  },
  {
    id: 'systems-programming',
    slug: 'systems-programming',
    title: 'Systems Programming',
    level: 'Intermediate',
    description:
      'Master process lifecycle management, inter-process communication, POSIX threads, and network sockets in C.',
    prerequisites: ['Linux Fundamentals', 'C pointers and structs'],
    estimatedHours: 14,
    modules: [
      {
        id: 'sp-1',
        title: 'Processes, Pipes & Reaping',
        summary: 'Fork child processes, communicate over anonymous pipes, and eliminate zombie states.',
        topics: ['fork(2)', 'waitpid(2)', 'pipe(2)', 'SIGCHLD'],
        problemSlugs: ['create-a-child-process', 'the-zombie-process', 'parent-and-child-communication'],
      },
      {
        id: 'sp-2',
        title: 'Concurrency & Sockets',
        summary: 'Write race-free multi-threaded code and build reliable TCP servers.',
        topics: ['pthread_mutex_t', 'C11 stdatomic', 'socket(2)', 'SO_REUSEADDR'],
        problemSlugs: ['the-deadlock-problem', 'race-against-the-threads', 'implement-a-tcp-echo-server'],
      },
    ],
  },
  {
    id: 'os-internals',
    slug: 'os-internals',
    title: 'Operating System Internals',
    level: 'Intermediate',
    description:
      'Explore virtual memory, demand paging, Copy-on-Write semantics, and CPU scheduler placement.',
    prerequisites: ['Systems Programming', 'Computer architecture basics'],
    estimatedHours: 12,
    modules: [
      {
        id: 'os-1',
        title: 'Virtual Memory & Page Faults',
        summary: 'Inspect minor page faults, CoW page sharing, and heap integrity.',
        topics: ['mmap(2)', 'Copy-on-Write', 'getrusage(2)', 'Valgrind'],
        problemSlugs: ['fix-the-memory-leak', 'copy-on-write-investigation', 'understanding-page-faults'],
      },
      {
        id: 'os-2',
        title: 'CPU Scheduling & Affinity',
        summary: 'Control thread placement across cores to preserve L1/L2 cache locality.',
        topics: ['sched_setaffinity(2)', 'cpu_set_t', 'EEVDF/CFS'],
        problemSlugs: ['cpu-affinity-challenge'],
      },
    ],
  },
  {
    id: 'kernel-development',
    slug: 'kernel-development',
    title: 'Kernel Development',
    level: 'Advanced',
    description:
      'Transition from ring 3 into ring 0: build loadable kernel modules and diagnose kernel Oops/Panic traces.',
    prerequisites: ['Operating System Internals', 'Strong C proficiency'],
    estimatedHours: 16,
    modules: [
      {
        id: 'kd-1',
        title: 'Loadable Kernel Modules & Oops Analysis',
        summary: 'Compile out-of-tree .ko modules with Kbuild and decode kernel panic backtraces.',
        topics: ['module_init', 'pr_info', 'Kbuild', 'RIP / CR2 registers'],
        problemSlugs: ['your-first-kernel-module', 'investigate-a-kernel-panic'],
      },
    ],
  },
  {
    id: 'performance-engineering',
    slug: 'performance-engineering',
    title: 'Performance Engineering',
    level: 'Advanced',
    description:
      'Eliminate tail-latency spikes caused by page faults, core migrations, and lock contention.',
    prerequisites: ['Operating System Internals'],
    estimatedHours: 10,
    modules: [
      {
        id: 'pe-1',
        title: 'Memory & Scheduler Tuning',
        summary: 'Pre-fault hot memory regions and pin latency-critical threads.',
        topics: ['MAP_POPULATE', 'sched_setaffinity', 'perf stat'],
        problemSlugs: ['understanding-page-faults', 'cpu-affinity-challenge'],
      },
    ],
  },
  {
    id: 'embedded-linux',
    slug: 'embedded-linux',
    title: 'Embedded Linux',
    level: 'Advanced',
    description:
      'Understand minimal user-space bring-up, direct syscalls without heavy runtime overhead, and kernel drivers.',
    prerequisites: ['Systems Programming', 'Kernel Development basics'],
    estimatedHours: 12,
    modules: [
      {
        id: 'el-1',
        title: 'Minimal Runtimes & Device Drivers',
        summary: 'Invoke raw syscalls, debug missing rootfs files, and load hardware drivers.',
        topics: ['Direct syscalls', 'Rootfs debugging', 'Kernel modules'],
        problemSlugs: ['your-first-system-call', 'the-missing-file', 'your-first-kernel-module'],
      },
    ],
  },
]
