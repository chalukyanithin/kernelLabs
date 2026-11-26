import type { Problem } from '../../types/problem'

export const PROBLEMS_PART_2: Problem[] = [
  {
    id: 6,
    slug: 'fix-the-memory-leak',
    title: 'Fix the Memory Leak',
    difficulty: 'Easy',
    category: 'Memory Management',
    challengeType: 'Debug',
    estimatedMinutes: 20,
    shortSummary: 'Eliminate heap memory leaks and an off-by-one buffer write detected by Valgrind/ASan.',
    description:
      'Long-lived Linux daemons cannot rely on process exit to reclaim heap allocations. Unfreed `malloc()`/`calloc()` blocks cause RSS growth until the kernel OOM killer terminates the process.\n\nInspect the provided C program that builds a linked list of job records, find the leaked allocations and heap boundary bug, and ensure `valgrind --leak-check=full` reports zero bytes lost.',
    learningObjectives: [
      'Identify heap leaks on early return paths and teardown',
      'Fix off-by-one string allocation (`strlen(s) + 1`)',
      'Verify zero leaks with Valgrind or AddressSanitizer',
    ],
    prerequisites: ['C pointers', '`malloc` / `free`'],
    expectedBehavior: [
      'Allocate exact space for strings including the null terminator.',
      'Free both the `name` field and the `JobNode` struct for every node.',
      'Exit with `0` and zero Valgrind errors or leaks.',
    ],
    examples: [
      {
        title: 'Valgrind verification',
        command: 'valgrind --leak-check=full ./leak_fix',
        output: 'All heap blocks were freed -- no leaks are possible',
      },
    ],
    constraints: ['Must compile with `-fsanitize=address,undefined` without runtime errors.'],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct JobNode {
    int id;
    char *name;
    struct JobNode *next;
} JobNode;

static JobNode *push_job(JobNode *head, int id, const char *name) {
    JobNode *node = malloc(sizeof(JobNode));
    if (!node) return head;
    node->id = id;
    /* BUG 1: missing + 1 for null terminator */
    node->name = malloc(strlen(name));
    strcpy(node->name, name);
    node->next = head;
    return node;
}

int main(void) {
    JobNode *head = NULL;
    head = push_job(head, 1, "index-logs");
    head = push_job(head, 2, "compact-wal");

    for (JobNode *cur = head; cur != NULL; cur = cur->next) {
        printf("job %d: %s\\n", cur->id, cur->name);
    }

    /* BUG 2: nodes and node->name are never freed */
    return 0;
}
`,
      },
    ],
    hints: [
      'Allocate `strlen(name) + 1` bytes (or check for `malloc` failure).',
      'Traverse the list with a `next` temporary pointer so you do not dereference `cur` after `free(cur)`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'valgrind'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 5000,
      checks: [
        {
          id: 'valgrind-clean',
          label: 'Zero definitely/indirectly lost bytes',
          description: 'Valgrind reports 0 errors and 0 leaked bytes.',
          kind: 'valgrind',
        },
      ],
    },
    solution: {
      approach:
        'Fix `malloc(strlen(name) + 1)` and add a `free_jobs(head)` helper that saves `cur->next`, frees `cur->name`, then frees `cur`.',
      keyTakeaways: [
        'Every `malloc` in a struct constructor needs a matching `free` in its destructor.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <stdio.h>
#include <stdlib.h>
#include <string.h>

typedef struct JobNode {
    int id;
    char *name;
    struct JobNode *next;
} JobNode;

static JobNode *push_job(JobNode *head, int id, const char *name) {
    JobNode *node = malloc(sizeof(JobNode));
    if (!node) return head;
    node->id = id;
    node->name = malloc(strlen(name) + 1);
    if (!node->name) {
        free(node);
        return head;
    }
    strcpy(node->name, name);
    node->next = head;
    return node;
}

static void free_jobs(JobNode *head) {
    while (head) {
        JobNode *next = head->next;
        free(head->name);
        free(head);
        head = next;
    }
}

int main(void) {
    JobNode *head = NULL;
    head = push_job(head, 1, "index-logs");
    head = push_job(head, 2, "compact-wal");

    for (JobNode *cur = head; cur != NULL; cur = cur->next) {
        printf("job %d: %s\\n", cur->id, cur->name);
    }

    free_jobs(head);
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 7,
    slug: 'the-deadlock-problem',
    title: 'The Deadlock Problem',
    difficulty: 'Medium',
    category: 'Concurrency',
    challengeType: 'Debug',
    estimatedMinutes: 25,
    shortSummary: 'Resolve a classic AB-BA mutex lock-ordering deadlock between two POSIX threads.',
    description:
      'When two threads acquire two `pthread_mutex_t` locks in opposite orders (`A -> B` vs `B -> A`), a scheduling interleaving where Thread 1 holds `A` and Thread 2 holds `B` causes both threads to block forever.\n\nFix the lock acquisition strategy in `transfer_resources()` so both worker threads complete all iterations without deadlocking.',
    learningObjectives: [
      'Recognize Coffman deadlock conditions (especially circular wait)',
      'Enforce a global total lock ordering (e.g., by mutex address or resource ID)',
      'Verify concurrent execution under ThreadSanitizer (`-fsanitize=thread`)',
    ],
    prerequisites: ['POSIX threads (`pthread_create`, `pthread_join`)', 'Mutexes'],
    expectedBehavior: [
      'Both threads complete 10,000 transfers without hanging.',
      'Total resource balance remains conserved (`balance_a + balance_b == 2000`).',
    ],
    examples: [
      {
        title: 'Expected output',
        command: './deadlock_fix',
        output: 'completed: balance_a=1000 balance_b=1000 total=2000',
      },
    ],
    constraints: ['Do not remove locking or merge both accounts into a single global lock.'],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <pthread.h>
#include <stdio.h>

typedef struct {
    int id;
    int balance;
    pthread_mutex_t lock;
} Account;

static Account acc_a = {1, 1000, PTHREAD_MUTEX_INITIALIZER};
static Account acc_b = {2, 1000, PTHREAD_MUTEX_INITIALIZER};

static void transfer(Account *from, Account *to, int amount) {
    /* BUG: Acquires locks in caller order -> AB-BA deadlock */
    pthread_mutex_lock(&from->lock);
    pthread_mutex_lock(&to->lock);
    from->balance -= amount;
    to->balance += amount;
    pthread_mutex_unlock(&to->lock);
    pthread_mutex_unlock(&from->lock);
}

static void *worker_ab(void *arg) {
    (void)arg;
    for (int i = 0; i < 10000; i++) transfer(&acc_a, &acc_b, 1);
    return NULL;
}

static void *worker_ba(void *arg) {
    (void)arg;
    for (int i = 0; i < 10000; i++) transfer(&acc_b, &acc_a, 1);
    return NULL;
}

int main(void) {
    pthread_t t1, t2;
    pthread_create(&t1, NULL, worker_ab, NULL);
    pthread_create(&t2, NULL, worker_ba, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("completed: balance_a=%d balance_b=%d total=%d\\n",
           acc_a.balance, acc_b.balance, acc_a.balance + acc_b.balance);
    return 0;
}
`,
      },
    ],
    hints: [
      'Compare `from->id < to->id` (or pointer addresses) to always lock the lower-ordered `Account` first.',
      'Handle the `from == to` edge case safely so a thread never self-deadlocks.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'gdb'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 4000,
      checks: [
        {
          id: 'no-hang',
          label: 'Completes within timeout',
          description: 'Both threads finish 10,000 iterations without deadlocking.',
          kind: 'exit_code',
        },
        {
          id: 'invariant',
          label: 'Total balance conserved',
          description: 'Output confirms total=2000.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Order lock acquisition by `from->id < to->id` (breaking circular wait) and return early if `from == to`.',
      keyTakeaways: [
        'Consistent lock hierarchy eliminates circular wait without sacrificing fine-grained locking.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <pthread.h>
#include <stdio.h>

typedef struct {
    int id;
    int balance;
    pthread_mutex_t lock;
} Account;

static Account acc_a = {1, 1000, PTHREAD_MUTEX_INITIALIZER};
static Account acc_b = {2, 1000, PTHREAD_MUTEX_INITIALIZER};

static void transfer(Account *from, Account *to, int amount) {
    if (from == to) return;
    Account *first = from->id < to->id ? from : to;
    Account *second = from->id < to->id ? to : from;

    pthread_mutex_lock(&first->lock);
    pthread_mutex_lock(&second->lock);
    from->balance -= amount;
    to->balance += amount;
    pthread_mutex_unlock(&second->lock);
    pthread_mutex_unlock(&first->lock);
}

static void *worker_ab(void *arg) {
    (void)arg;
    for (int i = 0; i < 10000; i++) transfer(&acc_a, &acc_b, 1);
    return NULL;
}

static void *worker_ba(void *arg) {
    (void)arg;
    for (int i = 0; i < 10000; i++) transfer(&acc_b, &acc_a, 1);
    return NULL;
}

int main(void) {
    pthread_t t1, t2;
    pthread_create(&t1, NULL, worker_ab, NULL);
    pthread_create(&t2, NULL, worker_ba, NULL);
    pthread_join(t1, NULL);
    pthread_join(t2, NULL);
    printf("completed: balance_a=%d balance_b=%d total=%d\\n",
           acc_a.balance, acc_b.balance, acc_a.balance + acc_b.balance);
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 8,
    slug: 'race-against-the-threads',
    title: 'Race Against the Threads',
    difficulty: 'Medium',
    category: 'Concurrency',
    challengeType: 'Debug',
    estimatedMinutes: 20,
    shortSummary: 'Eliminate a data race on a shared counter using C11 atomics or mutex synchronization.',
    description:
      'Incrementing a shared `int` across multiple threads (`counter++`) compiles into separate load, add, and store instructions. Under concurrent execution, threads overwrite each other’s updates, producing non-deterministic lost increments.\n\nFix the data race in the 4-thread counter benchmark so the final count is deterministically `400000` with zero ThreadSanitizer warnings.',
    learningObjectives: [
      'Understand why `counter++` is not atomic on x86_64/aarch64',
      'Use `<stdatomic.h>` (`atomic_fetch_add`) or `pthread_mutex_t`',
      'Compare contention cost of atomics vs mutexes',
    ],
    prerequisites: ['POSIX threads', 'Memory visibility basics'],
    expectedBehavior: [
      '4 threads each increment the counter 100,000 times.',
      'Final output is `counter=400000` on every run.',
    ],
    examples: [
      {
        title: 'Expected output',
        command: './race_fix',
        output: 'counter=400000',
      },
    ],
    constraints: ['Must keep 4 concurrent threads performing 100,000 increments each.'],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <pthread.h>
#include <stdio.h>

static long counter = 0;

static void *increment_worker(void *arg) {
    (void)arg;
    for (int i = 0; i < 100000; i++) {
        /* BUG: Unsynchronized read-modify-write data race */
        counter++;
    }
    return NULL;
}

int main(void) {
    pthread_t threads[4];
    for (int i = 0; i < 4; i++) {
        pthread_create(&threads[i], NULL, increment_worker, NULL);
    }
    for (int i = 0; i < 4; i++) {
        pthread_join(threads[i], NULL);
    }
    printf("counter=%ld\\n", counter);
    return 0;
}
`,
      },
    ],
    hints: [
      'Include `<stdatomic.h>` and declare `static atomic_long counter = 0;`.',
      'Use `atomic_fetch_add_explicit(&counter, 1, memory_order_relaxed)` for fast atomic increments.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 3000,
      checks: [
        {
          id: 'exact-count',
          label: 'Deterministic counter=400000',
          description: 'Repeated runs produce counter=400000 without TSan race reports.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach: 'Replace `long counter` with `atomic_long` from `<stdatomic.h>` and use `atomic_fetch_add`.',
      keyTakeaways: [
        '`volatile` does NOT provide atomicity for read-modify-write operations; use C11 `<stdatomic.h>` or a mutex.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <pthread.h>
#include <stdatomic.h>
#include <stdio.h>

static atomic_long counter = 0;

static void *increment_worker(void *arg) {
    (void)arg;
    for (int i = 0; i < 100000; i++) {
        atomic_fetch_add_explicit(&counter, 1, memory_order_relaxed);
    }
    return NULL;
}

int main(void) {
    pthread_t threads[4];
    for (int i = 0; i < 4; i++) {
        pthread_create(&threads[i], NULL, increment_worker, NULL);
    }
    for (int i = 0; i < 4; i++) {
        pthread_join(threads[i], NULL);
    }
    printf("counter=%ld\\n", atomic_load(&counter));
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 9,
    slug: 'copy-on-write-investigation',
    title: 'Copy-on-Write Investigation',
    difficulty: 'Medium',
    category: 'Memory Management',
    challengeType: 'Explore',
    estimatedMinutes: 30,
    shortSummary: 'Observe Linux Copy-on-Write (CoW) page sharing across fork() using minor page fault metrics.',
    description:
      'When `fork()` creates a child process, Linux does not eagerly copy the parent’s physical memory pages. Instead, it marks page table entries read-only and shares the physical frames until either process writes to a page, triggering a **Copy-on-Write (CoW)** minor page fault.\n\nComplete the instrumentation using `getrusage(RUSAGE_SELF, ...)` to measure `ru_minflt` before and after touching a 64 MiB buffer in a forked child.',
    learningObjectives: [
      'Measure minor page faults (`ru_minflt`) with `getrusage(2)`',
      'Distinguish shared read-only pages from CoW-duplicated private pages',
      'Explain why `fork()` + `execve()` is fast on Linux',
    ],
    prerequisites: ['Virtual memory pages (4 KiB)', '`fork(2)`'],
    expectedBehavior: [
      'Allocate and fault-in a 64 MiB anonymous mapping in the parent.',
      'Fork a child: reading the buffer triggers ~0 new page faults; writing every 4096 bytes triggers ~16,384 minor page faults.',
    ],
    examples: [
      {
        title: 'Sample instrumentation output',
        command: './cow_probe',
        output: 'child read-only delta minflt: 2\nchild write-cow delta minflt: 16384',
      },
    ],
    constraints: ['Use `mmap(NULL, size, PROT_READ | PROT_WRITE, MAP_PRIVATE | MAP_ANONYMOUS, -1, 0)`.'],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <stdint.h>
#include <stdio.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <sys/wait.h>
#include <unistd.h>

#define BUF_SIZE (64 * 1024 * 1024)

static long get_minflt(void) {
    struct rusage ru;
    getrusage(RUSAGE_SELF, &ru);
    return ru.ru_minflt;
}

int main(void) {
    volatile uint8_t *buf = mmap(NULL, BUF_SIZE, PROT_READ | PROT_WRITE,
                                 MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (buf == MAP_FAILED) return 1;

    /* Fault in all pages in parent */
    for (size_t i = 0; i < BUF_SIZE; i += 4096) buf[i] = 1;

    pid_t pid = fork();
    if (pid == 0) {
        long f0 = get_minflt();
        volatile uint64_t sum = 0;
        for (size_t i = 0; i < BUF_SIZE; i += 4096) sum += buf[i];
        long f1 = get_minflt();
        printf("child read-only delta minflt: %ld\\n", f1 - f0);

        /* TODO: Write to each 4096-byte page and print write-cow delta minflt */
        (void)sum;
        _exit(0);
    }

    waitpid(pid, NULL, 0);
    return 0;
}
`,
      },
    ],
    hints: [
      'Record `long f2 = get_minflt();` after writing `buf[i] = 2;` at every 4096-byte stride, then print `f2 - f1`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'perf'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 5000,
      checks: [
        {
          id: 'cow-fault-spike',
          label: 'Write phase triggers ~16k minor faults',
          description: 'Write delta minflt >= 16000 while read-only delta < 100.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Measure `ru_minflt` before and after a write loop touching one byte per 4 KiB page in the child process.',
      keyTakeaways: [
        'CoW defers physical page allocation until a write fault occurs on a shared PTE.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <stdint.h>
#include <stdio.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <sys/wait.h>
#include <unistd.h>

#define BUF_SIZE (64 * 1024 * 1024)

static long get_minflt(void) {
    struct rusage ru;
    getrusage(RUSAGE_SELF, &ru);
    return ru.ru_minflt;
}

int main(void) {
    volatile uint8_t *buf = mmap(NULL, BUF_SIZE, PROT_READ | PROT_WRITE,
                                 MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (buf == MAP_FAILED) return 1;

    for (size_t i = 0; i < BUF_SIZE; i += 4096) buf[i] = 1;

    pid_t pid = fork();
    if (pid == 0) {
        long f0 = get_minflt();
        volatile uint64_t sum = 0;
        for (size_t i = 0; i < BUF_SIZE; i += 4096) sum += buf[i];
        long f1 = get_minflt();
        printf("child read-only delta minflt: %ld\\n", f1 - f0);

        for (size_t i = 0; i < BUF_SIZE; i += 4096) buf[i] = 2;
        long f2 = get_minflt();
        printf("child write-cow delta minflt: %ld\\n", f2 - f1);
        (void)sum;
        _exit(0);
    }

    waitpid(pid, NULL, 0);
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 10,
    slug: 'understanding-page-faults',
    title: 'Understanding Page Faults',
    difficulty: 'Hard',
    category: 'Memory Management',
    challengeType: 'Optimize',
    estimatedMinutes: 35,
    shortSummary: 'Eliminate hot-loop minor page faults and TLB misses using MAP_POPULATE and huge pages.',
    description:
      'On Linux, `mmap()` allocates virtual address space lazily—physical frames are only mapped when each page is first touched. In latency-sensitive workloads (e.g., matching engines or in-memory caches), lazy page faults in the hot path cause tail-latency spikes.\n\nOptimize the provided 128 MiB buffer benchmark so that zero minor page faults occur during the timed traversal phase.',
    learningObjectives: [
      'Understand demand paging vs eager page population (`MAP_POPULATE` / `madvise(MADV_WILLNEED)`)',
      'Use `mlock()` or pre-faulting to stabilize hot-path latency',
      'Measure `ru_minflt` specifically around the critical section',
    ],
    prerequisites: ['`mmap(2)`', 'Virtual memory and TLB basics'],
    expectedBehavior: [
      'Measured `ru_minflt` during the timed traversal loop must be `0`.',
      'Print `hot_loop_minflt=0` and checksum.',
    ],
    examples: [
      {
        title: 'Expected output',
        command: './page_fault_opt',
        output: 'hot_loop_minflt=0 checksum=134217728',
      },
    ],
    constraints: ['Do not move `getrusage()` outside the timed loop to fake a 0 reading.'],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <stdint.h>
#include <stdio.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <unistd.h>

#define SIZE (128 * 1024 * 1024)

static long minflt(void) {
    struct rusage ru;
    getrusage(RUSAGE_SELF, &ru);
    return ru.ru_minflt;
}

int main(void) {
    /* TODO: Add MAP_POPULATE or pre-fault pages before the hot loop */
    uint8_t *buf = mmap(NULL, SIZE, PROT_READ | PROT_WRITE,
                        MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
    if (buf == MAP_FAILED) return 1;

    long before = minflt();
    uint64_t sum = 0;
    for (size_t i = 0; i < SIZE; i += 4096) {
        buf[i] = 1;
        sum += buf[i];
    }
    long after = minflt();

    printf("hot_loop_minflt=%ld checksum=%llu\\n", after - before, (unsigned long long)sum * 4096ULL);
    munmap(buf, SIZE);
    return 0;
}
`,
      },
    ],
    hints: [
      'Pass `MAP_PRIVATE | MAP_ANONYMOUS | MAP_POPULATE` to `mmap()`.',
      'For guaranteed write-fault elimination on private anonymous mappings, pre-touching `buf[i] = 0` before `before = minflt()` ensures CoW zero-page mappings are already resolved.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'perf'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 5000,
      checks: [
        {
          id: 'zero-hot-faults',
          label: 'Zero minor faults in hot loop',
          description: 'hot_loop_minflt=0 reported in stdout.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Use `MAP_POPULATE` in `mmap()` and pre-write a zero byte to each page during initialization so the hot loop experiences zero page faults.',
      keyTakeaways: [
        '`MAP_POPULATE` pre-faults read mappings, while pre-writing ensures private anonymous pages are allocated before latency-critical work.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <stdint.h>
#include <stdio.h>
#include <sys/mman.h>
#include <sys/resource.h>
#include <unistd.h>

#define SIZE (128 * 1024 * 1024)

static long minflt(void) {
    struct rusage ru;
    getrusage(RUSAGE_SELF, &ru);
    return ru.ru_minflt;
}

int main(void) {
    uint8_t *buf = mmap(NULL, SIZE, PROT_READ | PROT_WRITE,
                        MAP_PRIVATE | MAP_ANONYMOUS | MAP_POPULATE, -1, 0);
    if (buf == MAP_FAILED) return 1;

    for (size_t i = 0; i < SIZE; i += 4096) {
        buf[i] = 0;
    }

    long before = minflt();
    uint64_t sum = 0;
    for (size_t i = 0; i < SIZE; i += 4096) {
        buf[i] = 1;
        sum += buf[i];
    }
    long after = minflt();

    printf("hot_loop_minflt=%ld checksum=%llu\\n", after - before, (unsigned long long)sum * 4096ULL);
    munmap(buf, SIZE);
    return 0;
}
`,
        },
      ],
    },
  },
]
