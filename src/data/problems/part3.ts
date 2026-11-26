import type { Problem } from '../../types/problem'

export const PROBLEMS_PART_3: Problem[] = [
  {
    id: 11,
    slug: 'cpu-affinity-challenge',
    title: 'CPU Affinity Challenge',
    difficulty: 'Medium',
    category: 'CPU Scheduling',
    challengeType: 'Optimize',
    estimatedMinutes: 25,
    shortSummary: 'Pin a worker thread to a specific CPU core using sched_setaffinity(2) and verify via sched_getcpu().',
    description:
      'When the Linux CFS/EEVDF scheduler migrates a thread across CPU cores, the thread loses its L1/L2 cache locality. High-frequency networking and audio pipelines pin latency-sensitive threads to dedicated cores.\n\nUse `cpu_set_t`, `CPU_ZERO`, `CPU_SET`, and `sched_setaffinity(2)` (or `pthread_setaffinity_np`) to pin the calling thread to CPU `0`, then verify its active CPU with `sched_getcpu()`.',
    learningObjectives: [
      'Manipulate `cpu_set_t` bitmasks with `CPU_ZERO` and `CPU_SET`',
      'Apply CPU affinity via `sched_setaffinity(0, sizeof(set), &set)`',
      'Verify core placement with `sched_getcpu()`',
    ],
    prerequisites: ['`_GNU_SOURCE` feature test macro', 'Linux scheduler basics'],
    expectedBehavior: [
      'Pin process to CPU core `0`.',
      'Verify `sched_getcpu() == 0` across 1,000 iterations.',
      'Print `pinned_cpu=0 verified=1`.',
    ],
    examples: [
      {
        title: 'Expected output',
        command: './affinity',
        output: 'pinned_cpu=0 verified=1',
      },
    ],
    constraints: ['Must compile cleanly with `_GNU_SOURCE`.'],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#define _GNU_SOURCE
#include <sched.h>
#include <stdio.h>

int main(void) {
    cpu_set_t set;
    CPU_ZERO(&set);
    /* TODO: Pin to CPU 0 with CPU_SET and sched_setaffinity(0, ...) */

    int ok = 1;
    for (int i = 0; i < 1000; i++) {
        if (sched_getcpu() != 0) ok = 0;
    }

    printf("pinned_cpu=%d verified=%d\\n", sched_getcpu(), ok);
    return ok ? 0 : 1;
}
`,
      },
    ],
    hints: ['Call `CPU_SET(0, &set);` then `if (sched_setaffinity(0, sizeof(set), &set) != 0) return 1;`.'],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'taskset'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 3000,
      checks: [
        {
          id: 'cpu-zero',
          label: 'Thread remains on CPU 0',
          description: 'sched_getcpu() consistently returns 0.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach: 'Initialize `cpu_set_t` with `CPU_ZERO`, set bit `0` via `CPU_SET`, and apply with `sched_setaffinity(0, sizeof(set), &set)`.',
      keyTakeaways: ['CPU affinity reduces cache thrashing and cross-NUMA memory access latency.'],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#define _GNU_SOURCE
#include <sched.h>
#include <stdio.h>

int main(void) {
    cpu_set_t set;
    CPU_ZERO(&set);
    CPU_SET(0, &set);
    if (sched_setaffinity(0, sizeof(set), &set) != 0) {
        perror("sched_setaffinity");
        return 1;
    }

    int ok = 1;
    for (int i = 0; i < 1000; i++) {
        if (sched_getcpu() != 0) ok = 0;
    }

    printf("pinned_cpu=%d verified=%d\\n", sched_getcpu(), ok);
    return ok ? 0 : 1;
}
`,
        },
      ],
    },
  },
  {
    id: 12,
    slug: 'implement-a-tcp-echo-server',
    title: 'Implement a TCP Echo Server',
    difficulty: 'Medium',
    category: 'Networking',
    challengeType: 'Implement',
    estimatedMinutes: 35,
    shortSummary: 'Build a POSIX socket TCP echo server with SO_REUSEADDR, bind(), listen(), and accept().',
    description:
      'Understanding Berkeley sockets is foundational to Linux network programming. Implement a single-threaded TCP echo server that listens on `127.0.0.1:9090`, sets `SO_REUSEADDR` to avoid `EADDRINUSE` during rapid restarts, accepts a client connection, echoes all received bytes back to the client, and closes the socket cleanly.',
    learningObjectives: [
      'Configure `struct sockaddr_in` in network byte order (`htons`, `htonl`)',
      'Enable `SO_REUSEADDR` with `setsockopt(2)`',
      'Handle partial `read()`/`write()` loops on stream sockets',
    ],
    prerequisites: ['File descriptors', 'TCP/IP basics'],
    expectedBehavior: [
      'Bind to `127.0.0.1:9090` and listen with backlog `16`.',
      'Echo incoming bytes from connected client until client closes connection (`read() == 0`).',
    ],
    examples: [
      {
        title: 'Testing with nc',
        command: 'echo "ping" | nc 127.0.0.1 9090',
        output: 'ping',
      },
    ],
    constraints: ['Must set `SO_REUSEADDR` before `bind()`.'],
    starterFiles: [
      {
        path: 'server.c',
        language: 'c',
        content: `#include <arpa/inet.h>
#include <netinet/in.h>
#include <stdio.h>
#include <sys/socket.h>
#include <unistd.h>

int main(void) {
    int srv = socket(AF_INET, SOCK_STREAM, 0);
    if (srv < 0) return 1;

    int opt = 1;
    setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt));

    struct sockaddr_in addr = {0};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(9090);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

    /* TODO: bind(), listen(), accept(), and echo loop */
    (void)addr;
    close(srv);
    return 0;
}
`,
      },
    ],
    hints: [
      'Call `bind(srv, (struct sockaddr *)&addr, sizeof(addr))` followed by `listen(srv, 16)`.',
      'Use `accept(srv, NULL, NULL)` to get `client_fd`, then read chunks into a buffer and write them back until `read` returns `<= 0`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'ss', 'nc', 'tcpdump'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'server.c',
      timeoutMs: 5000,
      checks: [
        {
          id: 'echo-payload',
          label: 'Echoes arbitrary TCP payload',
          description: 'Client receives identical bytes sent over loopback.',
          kind: 'unit_test',
        },
      ],
    },
    solution: {
      approach: 'Bind loopback port 9090 with `SO_REUSEADDR`, accept a client socket, and loop `read()`/`write()` until EOF.',
      keyTakeaways: ['`SO_REUSEADDR` allows rebinding sockets in `TIME_WAIT` state during server restarts.'],
      referenceFiles: [
        {
          path: 'server.c',
          language: 'c',
          content: `#include <arpa/inet.h>
#include <netinet/in.h>
#include <stdio.h>
#include <sys/socket.h>
#include <unistd.h>

int main(void) {
    int srv = socket(AF_INET, SOCK_STREAM, 0);
    if (srv < 0) return 1;

    int opt = 1;
    setsockopt(srv, SOL_SOCKET, SO_REUSEADDR, &opt, sizeof(opt));

    struct sockaddr_in addr = {0};
    addr.sin_family = AF_INET;
    addr.sin_port = htons(9090);
    addr.sin_addr.s_addr = htonl(INADDR_LOOPBACK);

    if (bind(srv, (struct sockaddr *)&addr, sizeof(addr)) < 0) return 1;
    if (listen(srv, 16) < 0) return 1;

    int client = accept(srv, NULL, NULL);
    if (client >= 0) {
        char buf[1024];
        ssize_t n;
        while ((n = read(client, buf, sizeof(buf))) > 0) {
            ssize_t off = 0;
            while (off < n) {
                ssize_t w = write(client, buf + off, (size_t)(n - off));
                if (w <= 0) break;
                off += w;
            }
        }
        close(client);
    }

    close(srv);
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 13,
    slug: 'the-missing-file',
    title: 'The Missing File',
    difficulty: 'Easy',
    category: 'System Debugging',
    challengeType: 'Debug',
    estimatedMinutes: 15,
    shortSummary: 'Diagnose why a binary fails with ENOENT using strace-style path inspection and fix its config lookup.',
    description:
      'Production binaries frequently fail with vague messages like `"Failed to initialize"` when an internal `open()` fails. Using `strace -e trace=file` reveals the exact path and `errno` (`ENOENT`, `EACCES`, etc.).\n\nInspect the provided C loader that searches for `config.ini` in the wrong relative path and fails silently without reporting `errno`. Fix the path resolution and add proper `strerror(errno)` diagnostics.',
    learningObjectives: [
      'Use `errno` and `strerror(errno)` for actionable system diagnostics',
      'Understand how `strace -e trace=openat` pinpoints missing config files',
    ],
    prerequisites: ['`open(2)` / `fopen(3)`', 'Linux `errno` conventions'],
    expectedBehavior: [
      'Load `./config.ini` (or `KERNELARENA_CONFIG` env var if set).',
      'On failure, print `fprintf(stderr, "open %s: %s\\n", path, strerror(errno))`.',
    ],
    examples: [
      {
        title: 'Expected output when config.ini exists',
        command: './loader',
        output: 'loaded config: mode=production',
      },
    ],
    constraints: ['Must not swallow `errno` before calling `strerror(errno)`.'],
    starterFiles: [
      {
        path: 'loader.c',
        language: 'c',
        content: `#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    /* BUG: Hardcoded non-existent path and silent error */
    const char *path = "/etc/kernelarena/nonexistent.ini";
    FILE *fp = fopen(path, "r");
    if (!fp) {
        printf("Failed to initialize\\n");
        return 1;
    }

    char line[128];
    if (fgets(line, sizeof(line), fp)) {
        printf("loaded config: %s", line);
    }
    fclose(fp);
    return 0;
}
`,
      },
      {
        path: 'config.ini',
        language: 'shell',
        readOnly: true,
        content: `mode=production\n`,
      },
    ],
    hints: [
      'Use `getenv("KERNELARENA_CONFIG")` and fall back to `"./config.ini"`.',
      'Print `strerror(errno)` to `stderr` if `fopen` returns `NULL`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'strace'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'loader.c',
      timeoutMs: 3000,
      checks: [
        {
          id: 'loads-config',
          label: 'Reads config.ini cleanly',
          description: 'Prints loaded config: mode=production.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach: 'Check `getenv("KERNELARENA_CONFIG")`, default to `"./config.ini"`, and report `strerror(errno)` on failure.',
      keyTakeaways: ['Always include the failing path and `strerror(errno)` in system error messages.'],
      referenceFiles: [
        {
          path: 'loader.c',
          language: 'c',
          content: `#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

int main(void) {
    const char *env = getenv("KERNELARENA_CONFIG");
    const char *path = env ? env : "./config.ini";

    FILE *fp = fopen(path, "r");
    if (!fp) {
        fprintf(stderr, "open %s: %s\\n", path, strerror(errno));
        return 1;
    }

    char line[128];
    if (fgets(line, sizeof(line), fp)) {
        printf("loaded config: %s", line);
    }
    fclose(fp);
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 14,
    slug: 'investigate-a-kernel-panic',
    title: 'Investigate a Kernel Panic',
    difficulty: 'Hard',
    category: 'System Debugging',
    challengeType: 'Explore',
    estimatedMinutes: 40,
    shortSummary: 'Analyze a Linux kernel Oops / Panic backtrace to identify a NULL pointer dereference in a driver.',
    description:
      'When kernel code dereferences an invalid pointer, the CPU raises a page fault exception (`#PF`) in ring 0. Because the kernel cannot recover from an unhandled kernel-mode fault, it emits a **Kernel Oops** (or **Kernel Panic** if in interrupt context or `panic_on_oops=1`) containing the faulting instruction pointer (`RIP`), `CR2` faulting address, and call trace.\n\nReview `oops_log.txt` and complete `diagnosis.c` to output the parsed root cause: faulting address, offending function, and the fix.',
    learningObjectives: [
      'Read x86_64 Linux kernel Oops registers (`RIP`, `CR2`, `RSP`, `Call Trace`)',
      'Distinguish user-space segfaults from kernel-space `BUG: kernel NULL pointer dereference`',
      'Identify missing `NULL` / `IS_ERR()` checks in kernel probe routines',
    ],
    prerequisites: ['Virtual memory', 'x86_64 call stack basics'],
    expectedBehavior: [
      'Output `fault_addr=0x0000000000000018`, `function=ka_sensor_probe`, and `cause=null_deref`.',
    ],
    examples: [
      {
        title: 'Expected analysis output',
        command: './analyze_oops',
        output: 'fault_addr=0x0000000000000018 function=ka_sensor_probe cause=null_deref',
      },
    ],
    constraints: ['Parse or report exact symbol name and CR2 address from `oops_log.txt`.'],
    starterFiles: [
      {
        path: 'oops_log.txt',
        language: 'shell',
        readOnly: true,
        content: `[   14.882104] BUG: kernel NULL pointer dereference, address: 0000000000000018
[   14.882112] #PF: supervisor read access in kernel mode
[   14.882115] #PF: error_code(0x0000) - not-present page
[   14.882119] PGD 0 P4D 0
[   14.882123] Oops: 0000 [#1] PREEMPT SMP PTI
[   14.882128] CPU: 1 PID: 312 Comm: insmod Tainted: G           OE      6.6.14 #1
[   14.882135] RIP: 0010:ka_sensor_probe+0x24/0x60 [ka_sensor]
[   14.882144] Call Trace:
[   14.882146]  <TASK>
[   14.882148]  platform_probe+0x42/0xa0
[   14.882151]  really_probe+0x19b/0x3e0
[   14.882155]  __driver_probe_device+0x78/0x150
[   14.882160] Kernel panic - not syncing: Fatal exception
`,
      },
      {
        path: 'diagnosis.c',
        language: 'c',
        content: `#include <stdio.h>

int main(void) {
    /* TODO: Fill in the exact values from oops_log.txt */
    const char *fault_addr = "UNKNOWN";
    const char *function = "UNKNOWN";
    const char *cause = "UNKNOWN";

    printf("fault_addr=%s function=%s cause=%s\\n", fault_addr, function, cause);
    return 0;
}
`,
      },
    ],
    hints: [
      'Look at the first line (`address: 0000000000000018`) — offset `0x18` indicates dereferencing a struct member at offset 24 from a `NULL` base pointer.',
      'Check `RIP: 0010:ka_sensor_probe+0x24/0x60` for the offending function.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'gdb', 'objdump'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'diagnosis.c',
      timeoutMs: 3000,
      checks: [
        {
          id: 'oops-fields',
          label: 'Correct Oops root-cause fields',
          description: 'Matches CR2 address, RIP symbol, and cause.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Extract `0x0000000000000018` from the `#PF` address, `ka_sensor_probe` from `RIP`, and `null_deref` from the BUG line.',
      keyTakeaways: [
        'Small non-zero fault addresses like `0x18` almost always indicate a `NULL` struct pointer dereference at field offset `0x18`.',
      ],
      referenceFiles: [
        {
          path: 'diagnosis.c',
          language: 'c',
          content: `#include <stdio.h>

int main(void) {
    const char *fault_addr = "0x0000000000000018";
    const char *function = "ka_sensor_probe";
    const char *cause = "null_deref";

    printf("fault_addr=%s function=%s cause=%s\\n", fault_addr, function, cause);
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 15,
    slug: 'your-first-kernel-module',
    title: 'Your First Kernel Module',
    difficulty: 'Hard',
    category: 'Kernel Programming',
    challengeType: 'Implement',
    estimatedMinutes: 35,
    shortSummary: 'Write an out-of-tree Linux kernel module (.ko) with module_init/module_exit and dmesg logging.',
    description:
      'Loadable Kernel Modules (LKMs) allow code to be dynamically linked into the running Linux kernel (`insmod`/`rmmod`) without rebooting. Unlike user-space programs, kernel modules have no `main()`, cannot use `libc`, and log to the kernel ring buffer via `printk()` / `pr_info()`.\n\nImplement `hello_mod.c` with `module_init` and `module_exit` callbacks that log `"kernelarena: module loaded"` on insertion and `"kernelarena: module unloaded"` on removal.',
    learningObjectives: [
      'Structure an out-of-tree LKM with `MODULE_LICENSE("GPL")`, `module_init()`, and `module_exit()`',
      'Use `pr_info()` instead of `printf()` in kernel space',
      'Build against kernel headers using Kbuild (`obj-m += hello_mod.o`)',
    ],
    prerequisites: ['C programming', 'Linux kernel headers and `dmesg`'],
    expectedBehavior: [
      'Compiles cleanly with Kbuild into `hello_mod.ko`.',
      '`insmod hello_mod.ko` emits `kernelarena: module loaded` to `dmesg`.',
      '`rmmod hello_mod` emits `kernelarena: module unloaded` to `dmesg`.',
    ],
    examples: [
      {
        title: 'Kernel ring buffer output',
        command: 'insmod hello_mod.ko && rmmod hello_mod && dmesg | tail -n 2',
        output: '[  102.411002] kernelarena: module loaded\n[  102.429811] kernelarena: module unloaded',
      },
    ],
    constraints: [
      'Must include `MODULE_LICENSE("GPL");` to avoid tainting the kernel.',
      'Mark init/exit functions with `__init` and `__exit` attributes.',
    ],
    starterFiles: [
      {
        path: 'hello_mod.c',
        language: 'c',
        content: `#include <linux/init.h>
#include <linux/kernel.h>
#include <linux/module.h>

MODULE_LICENSE("GPL");
MODULE_AUTHOR("KernelArena");
MODULE_DESCRIPTION("Minimal Loadable Kernel Module");
MODULE_VERSION("0.1");

static int __init ka_init(void) {
    /* TODO: Log "kernelarena: module loaded\\n" using pr_info */
    return 0;
}

static void __exit ka_exit(void) {
    /* TODO: Log "kernelarena: module unloaded\\n" using pr_info */
}

module_init(ka_init);
module_exit(ka_exit);
`,
      },
      {
        path: 'Makefile',
        language: 'makefile',
        readOnly: true,
        content: `obj-m += hello_mod.o

all:
\tmake -C /lib/modules/$(shell uname -r)/build M=$(PWD) modules

clean:
\tmake -C /lib/modules/$(shell uname -r)/build M=$(PWD) clean
`,
      },
    ],
    hints: [
      'Use `pr_info("kernelarena: module loaded\\n");` inside `ka_init`.',
      'Use `pr_info("kernelarena: module unloaded\\n");` inside `ka_exit`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2 + Kbuild',
      tools: ['make', 'insmod', 'rmmod', 'dmesg'],
      privileges: 'root_vm',
      isolation: 'microvm',
    },
    validationSpec: {
      entrypoint: 'hello_mod.c',
      timeoutMs: 10000,
      checks: [
        {
          id: 'kbuild-compile',
          label: 'Kbuild produces hello_mod.ko',
          description: 'Module compiles with zero warnings against kernel headers.',
          kind: 'exit_code',
        },
        {
          id: 'dmesg-logs',
          label: 'dmesg records load and unload messages',
          description: 'Kernel ring buffer contains both pr_info lines.',
          kind: 'kernel_log',
        },
      ],
    },
    solution: {
      approach: 'Call `pr_info()` in `ka_init` and `ka_exit` and register both with `module_init()` / `module_exit()`.',
      keyTakeaways: [
        'Kernel modules run in ring 0 inside an isolated microVM when executed on KernelArena.',
      ],
      referenceFiles: [
        {
          path: 'hello_mod.c',
          language: 'c',
          content: `#include <linux/init.h>
#include <linux/kernel.h>
#include <linux/module.h>

MODULE_LICENSE("GPL");
MODULE_AUTHOR("KernelArena");
MODULE_DESCRIPTION("Minimal Loadable Kernel Module");
MODULE_VERSION("0.1");

static int __init ka_init(void) {
    pr_info("kernelarena: module loaded\\n");
    return 0;
}

static void __exit ka_exit(void) {
    pr_info("kernelarena: module unloaded\\n");
}

module_init(ka_init);
module_exit(ka_exit);
`,
        },
      ],
    },
  },
]
