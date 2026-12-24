import type { LessonContent } from '../../types/curriculum'

export const C_PROCESS_MEMORY_LESSON: LessonContent = {
  slug: 'c-process-memory',
  moduleSlug: 'c-low-level',
  number: 1,
  title: 'C Process Memory & Heap Lifecycle',
  subtitle:
    'Understand virtual address spaces, stack vs. heap lifetimes, malloc/free mechanics, and why NULL-resetting prevents dangling-pointer bugs.',
  estimatedMinutes: 30,
  learn: {
    motivation:
      'In systems and kernel code, memory is never "garbage collected." Every byte belongs to a specific region of the process virtual address space with strict lifetime and ownership rules. Confusing stack frames with heap allocations—or dereferencing freed/NULL pointers—causes silent corruption, security vulnerabilities (Use-After-Free), and SIGSEGV crashes.',
    sections: [
      {
        heading: '1. Virtual Address Space of a Linux C Process',
        body: [
          'When Linux execs a C binary, the kernel constructs a private virtual address space (tracked by mm_struct and vm_area_struct regions). From low to high virtual addresses, a typical x86-64 ELF process contains:',
          '• .text (RX): executable machine instructions.\n• .rodata / .data / .bss (R / RW): string literals, initialized globals, and zero-initialized globals.\n• Heap (RW, grows upward): managed in user space by glibc ptmalloc2 (or jemalloc/tcmalloc), backed by brk()/sbrk() for small increments and anonymous mmap() for large allocations.\n• Memory-mapped region: shared libraries (.so) and mmap() buffers.\n• Stack (RW, grows downward): automatic local variables, saved return addresses, and frame state.',
        ],
      },
      {
        heading: '2. Stack vs. Heap Lifetime',
        body: [
          'A stack variable exists only while its enclosing function frame is active. Returning a pointer to a local stack array creates an instant dangling pointer because the stack pointer (RSP) rewinds on ret.',
          'Heap memory allocated via malloc(size) lives until explicitly passed to free(ptr) (or process exit). Notice the split: the pointer variable int *ptr itself usually lives on the stack (8 bytes on x86-64), while the target 4-byte integer lives on the heap.',
        ],
        code: `int *ptr = NULL;          // ptr lives on the stack (8 bytes, value = 0x0)
ptr = malloc(sizeof(int)); // heap chunk allocated; ptr holds its virtual address
if (ptr == NULL) return -1;
*ptr = 42;                 // writes 4 bytes (little-endian: 2a 00 00 00) to heap
free(ptr);                 // returns chunk to allocator; ptr STILL holds old address!
ptr = NULL;                // clears the stale address so accidental dereference fails fast`,
      },
      {
        heading: '3. Why free(ptr); ptr = NULL; Matters',
        body: [
          'Calling free(ptr) does NOT zero out the pointer variable in the caller—C passes ptr by value. After free(ptr), ptr still contains the heap address, making it a dangling pointer. Any subsequent read/write (*ptr) is Undefined Behavior (Use-After-Free), and another free(ptr) is a double-free.',
          'Setting ptr = NULL immediately after free() turns silent heap corruption into a deterministic crash (dereferencing 0x0 triggers SIGSEGV) and makes a duplicate free(NULL) a guaranteed no-op per the C standard.',
        ],
      },
    ],
    takeaways: [
      'A pointer variable and the memory it points to have independent lifetimes.',
      'Always check malloc() return values for NULL before dereferencing.',
      'free(ptr) returns ownership to the allocator; it does not invalidate the pointer variable.',
      'Resetting ptr = NULL after free() prevents Use-After-Free and double-free bugs on that handle.',
    ],
  },
  visualize: {
    title: 'Memory Playground',
    description:
      'Step through allocating a 4-byte integer on the heap, storing a value through the stack pointer, and comparing safe free + NULL against leaving a dangling pointer.',
    componentId: 'memory-playground',
  },
  explore: {
    summary:
      'How user-space malloc() connects to Linux kernel virtual memory management (brk, mmap, and mm_struct).',
    references: [
      {
        title: 'glibc ptmalloc2 — malloc_chunk header & free()',
        sourcePath: 'glibc: malloc/malloc.c',
        explanation:
          'glibc prefixes each heap allocation with a size/flags header (8–16 bytes) and aligns user pointers to 16 bytes on x86-64. Small freed chunks enter thread-local tcache or fastbins rather than immediately returning to the kernel.',
        snippet: `struct malloc_chunk {
  INTERNAL_SIZE_T mchunk_prev_size;
  INTERNAL_SIZE_T mchunk_size;      /* Size in bytes, including overhead + flags (P/M/A) */
  struct malloc_chunk *fd;          /* Only used when chunk is FREE */
  struct malloc_chunk *bk;
};`,
      },
      {
        title: 'Linux Kernel — Process Address Space (mm_struct)',
        sourcePath: 'linux: include/linux/mm_types.h',
        explanation:
          'The kernel tracks the process heap bounds (start_brk, brk) and stack base (start_stack) inside mm_struct. Calling malloc(4) usually reuses user-space tcache/arena memory without a syscall, whereas growing the heap issues brk(2) or mmap(2).',
        snippet: `struct mm_struct {
  unsigned long start_code, end_code, start_data, end_data;
  unsigned long start_brk, brk, start_stack;
  ...
};`,
      },
    ],
  },
  practice: {
    experiments: [
      {
        title: 'Experiment 1: Inspect Stack vs. Heap Addresses in /proc/self/maps',
        objective:
          'Print the virtual addresses of a global, a stack local, and a malloc(4) pointer, then compare them against /proc/self/maps.',
        code: `#include <stdio.h>
#include <stdlib.h>

int global_var = 10;

int main(void) {
    int stack_var = 20;
    int *heap_ptr = malloc(sizeof(int));
    if (!heap_ptr) return 1;
    *heap_ptr = 30;

    printf("global : %p\\n", (void *)&global_var);
    printf("heap   : %p\\n", (void *)heap_ptr);
    printf("stack  : %p\\n", (void *)&stack_var);

    free(heap_ptr);
    heap_ptr = NULL;
    return 0;
}`,
        expectedObservation:
          'With ASLR enabled, addresses change each run, but relative ordering remains: global (.data) < heap < mmap libs < stack.',
      },
      {
        title: 'Experiment 2: Catch Use-After-Free with AddressSanitizer',
        objective:
          'Compile with -fsanitize=address -g and observe how ASan detects reading a freed 4-byte allocation.',
        code: `gcc -Wall -Wextra -g -fsanitize=address exp.c -o exp && ./exp`,
        expectedObservation:
          'ASan aborts immediately with "ERROR: AddressSanitizer: heap-use-after-free" and prints both the freeing stack trace and the allocation stack trace.',
      },
    ],
    relatedProblemSlugs: ['fix-the-memory-leak', 'understanding-page-faults'],
  },
  debug: {
    scenarios: [
      {
        id: 'dbg-uaf-1',
        title: 'Scenario 1: Returning a Pointer to a Stack Local',
        symptom:
          'Function returns an int * that appears valid in one printf(), then turns into garbage after the next function call.',
        buggyCode: `int *make_counter(void) {
    int count = 1;
    return &count; // Stack frame is popped on return!
}`,
        rootCause:
          'count lives on make_counter()\'s stack frame. Once make_counter() returns, subsequent function calls overwrite that stack slot.',
        fix: 'Allocate on the heap (int *count = malloc(sizeof *count)) and document caller free() ownership, or pass an out-parameter from the caller.',
      },
      {
        id: 'dbg-uaf-2',
        title: 'Scenario 2: Double-Free on Error Path',
        symptom:
          'Under low-memory or error cleanup, glibc aborts with: "free(): double free detected in tcache 2".',
        buggyCode: `void cleanup(int *buf, int retry) {
    free(buf);
    if (retry) {
        /* ... */
        free(buf); // buf was never set to NULL!
    }
}`,
        rootCause:
          'buf remained non-NULL after the first free(buf), so the second free(buf) corrupted/triggered tcache double-free detection.',
        fix: 'Set buf = NULL immediately after free(buf) (or pass int **buf so cleanup can null the caller handle).',
      },
    ],
  },
  interview: {
    questions: [
      {
        id: 'iq-1',
        level: 'Foundational',
        question: 'Does calling free(ptr) change the value stored in ptr? Why or why not?',
        answer:
          'No. C passes arguments by value, so free(ptr) only receives a copy of the address. The caller\'s pointer variable still holds the freed address until explicitly overwritten (e.g. ptr = NULL).',
      },
      {
        id: 'iq-2',
        level: 'Systems',
        question:
          'Why does malloc(4) not necessarily issue a system call every time, and when does glibc actually call brk() or mmap()?',
        answer:
          'glibc ptmalloc2 caches freed chunks in per-thread tcache and arena bins. malloc(4) is satisfied in user space if a suitable chunk exists; only when the arena lacks space does it extend the heap with brk()/sbrk(), or use mmap() directly for allocations above MMAP_THRESHOLD (typically 128 KB, dynamically tuned).',
      },
      {
        id: 'iq-3',
        level: 'Kernel / Debug',
        question:
          'Why can a Use-After-Free bug pass unit tests without crashing, yet fail intermittently in production?',
        answer:
          'Freed heap memory is rarely unmapped from the process page tables immediately—it stays mapped RW in the allocator freelist. Reading or writing through the dangling pointer silently succeeds at the MMU level until another allocation reuses that chunk and overwrites it (or ASan/KASAN poisons the shadow memory).',
      },
    ],
    masteryChecklist: [
      'I can draw the virtual address space layout (.text, .data/.bss, heap, mmap, stack).',
      'I understand the difference between the pointer variable (stack) and the pointee (heap).',
      'I always check malloc() for NULL and reset freed pointers to NULL.',
      'I can explain Use-After-Free and reproduce/catch it using AddressSanitizer.',
    ],
  },
}
