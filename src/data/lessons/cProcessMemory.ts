import type { LessonContent } from '../../types/curriculum'

export const C_PROCESS_MEMORY_LESSON: LessonContent = {
  slug: 'c-process-memory',
  moduleSlug: 'c-low-level',
  number: 1,
  title: 'C Programming — Memory Fundamentals',
  subtitle: 'Objective: Understand how C interacts with memory, the operating system and the CPU.',
  estimatedMinutes: 30,
  learn: {
    motivation:
      'Before learning pointers, memory allocators or kernel memory management, we need to understand what memory actually represents.',
    sections: [
      {
        heading: '1. How does the CPU see memory?',
        body: [
          'Consider RAM as a large collection of addressable bytes. Each byte has an address and can store eight bits of information.',
          'Memory itself does not understand whether the stored data represents an integer, a character, a pointer, a floating-point number, or a machine instruction.',
          'It stores bits. The program and its instructions determine how those bits are interpreted.',
        ],
        diagramId: 'memory-explorer',
      },
      {
        heading: '2. What happens when you declare a variable?',
        code: `int x = 10;`,
        body: [
          'Assume a typical Linux machine where int occupies four bytes and the variable is stored in memory.',
          'The compiler knows that: the variable is named x, its type is int, it requires four bytes of storage, and its initial value is 10.',
          'However, an important distinction is that the compiler can also keep x in a CPU register or optimize it away entirely when permitted.',
        ],
        diagramId: 'little-endian-int',
        callout: 'Declaring a variable does not necessarily mean allocating RAM.',
      },
      {
        heading: '3. Why do data types exist?',
        code: `char a = 10;\nint b = 10;\nlong c = 10;`,
        body: [
          'On a typical 64-bit Linux system using the LP64 data model, each type determines storage size, alignment, bit interpretation, value range, and pointer arithmetic behaviour.',
        ],
        table: {
          headers: ['Data type', 'Size'],
          rows: [
            ['char', '1 byte'],
            ['short', '2 bytes'],
            ['int', '4 bytes'],
            ['long', '8 bytes'],
            ['long long', '8 bytes'],
            ['float', '4 bytes'],
            ['double', '8 bytes'],
            ['Pointer', '8 bytes'],
          ],
        },
        diagramId: 'data-types-bytes',
      },
      {
        heading: '4. Introduction to pointers',
        code: `int x = 10;\nint *p = &x;`,
        body: [
          'A pointer is a variable that can hold an address. Notice that x and p are two different variables occupying separate storage.',
        ],
        diagramId: 'pointer-experiment',
        table: {
          headers: ['Expression', 'Meaning'],
          rows: [
            ['x', 'Value stored in x'],
            ['&x', 'Address of x'],
            ['p', 'Address stored inside p'],
            ['*p', 'Object at the address stored in p'],
            ['&p', 'Address of the pointer variable itself'],
          ],
        },
      },
      {
        heading: '5. Your first practical experiment',
        code: `#include <stdio.h>

int main(void)
{
    int x = 10;
    int *p = &x;

    printf("x  = %d\\n", x);
    printf("&x = %p\\n", (void *)&x);
    printf("p  = %p\\n", (void *)p);
    printf("*p = %d\\n", *p);
    printf("&p = %p\\n", (void *)&p);

    *p = 50;

    printf("New x = %d\\n", x);

    return 0;
}`,
        body: [
          'Compile and run with: gcc -g -O0 memory.c -o memory && ./memory',
          'Run it multiple times. Observe whether the memory addresses change. We will explore why when we reach ASLR and virtual memory.',
        ],
      },
    ],
    takeaways: [
      'RAM is a flat array of addressable bytes; types tell the CPU how to interpret those bits.',
      'Declaring a variable does not guarantee RAM allocation (the compiler may use a CPU register).',
      'A pointer is a regular variable whose stored value is a memory address.',
      'x, &x, p, *p, and &p each refer to a distinct piece of information.',
    ],
  },
  visualize: {
    title: 'Heap & Pointer Playground',
    description:
      'Step through allocating a 4-byte integer on the heap with malloc(4), storing a value through *ptr, and comparing safe free + NULL against leaving a dangling pointer.',
    componentId: 'memory-playground',
  },
  explore: {
    summary:
      'How user-space variables and malloc() connect to Linux virtual memory (mm_struct) and glibc chunks.',
    references: [
      {
        title: 'glibc ptmalloc2 — malloc_chunk header',
        sourcePath: 'glibc: malloc/malloc.c',
        explanation:
          'glibc prefixes each heap allocation with size and flag metadata and keeps freed chunks in thread-local caches before returning memory to the OS.',
        snippet: `struct malloc_chunk {
  INTERNAL_SIZE_T mchunk_prev_size;
  INTERNAL_SIZE_T mchunk_size;
  struct malloc_chunk *fd;
  struct malloc_chunk *bk;
};`,
      },
      {
        title: 'Linux Kernel — Process Address Space (mm_struct)',
        sourcePath: 'linux: include/linux/mm_types.h',
        explanation:
          'The kernel tracks code, data, heap (start_brk, brk), and stack (start_stack) boundaries inside mm_struct.',
        snippet: `struct mm_struct {
  unsigned long start_code, end_code, start_data, end_data;
  unsigned long start_brk, brk, start_stack;
};`,
      },
    ],
  },
  practice: {
    practiceProblem: {
      id: 'L1-P1',
      title: 'Swap Two Integers Using Pointers',
      difficulty: 'Easy',
      statement:
        'Write a C function `swap_ints(int *a, int *b)` that swaps the values of two integers in memory without returning anything.\n\nIf either pointer is NULL, the function must return safely without dereferencing.',
      examples: [
        {
          input: 'a = 10, b = 25',
          output: 'a = 25, b = 10',
          explanation: 'Passing &a and &b lets swap_ints modify the caller variables directly.',
        },
        {
          input: 'a = 10, b = NULL',
          output: 'a = 10 (no crash)',
          explanation: 'NULL guard prevents a segmentation fault.',
        },
      ],
      constraints: [
        'Do not allocate heap memory.',
        'Guard against NULL pointers before dereferencing.',
        'Must compile cleanly with gcc -Wall -Wextra -Werror.',
      ],
      starterCode: `#include <stdio.h>

void swap_ints(int *a, int *b) {
    // TODO: guard NULL pointers and swap *a and *b
}

int main(void) {
    int x = 10, y = 25;
    swap_ints(&x, &y);
    printf("x=%d y=%d\\n", x, y);
    return 0;
}`,
      hints: [
        'Check `if (!a || !b) return;` at the top of `swap_ints`.',
        'Use a temporary `int tmp = *a;` so you do not overwrite `*a` before reading it.',
      ],
      solutionCode: `#include <stdio.h>

void swap_ints(int *a, int *b) {
    if (!a || !b) return;
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void) {
    int x = 10, y = 25;
    swap_ints(&x, &y);
    printf("x=%d y=%d\\n", x, y);
    return 0;
}`,
      compileCommand: 'gcc -Wall -Wextra -Werror -O0 solution.c -o solution && ./solution',
    },
    experiments: [
      {
        title: 'Experiment: Inspect Addresses Across Runs (ASLR)',
        objective:
          'Compile with -g -O0 and run multiple times to observe how stack addresses change across invocations.',
        code: `gcc -g -O0 memory.c -o memory && ./memory && ./memory`,
        expectedObservation:
          'x and p keep the same relative offset, while the base stack address randomizes on each run due to ASLR.',
      },
    ],
    relatedProblemSlugs: ['your-first-system-call', 'fix-the-memory-leak'],
  },
  debug: {
    scenarios: [
      {
        id: 'dbg-uaf-1',
        title: 'Scenario 1: Returning a Pointer to a Stack Local',
        symptom:
          'A function returns int * that prints cleanly once, then becomes garbage after the next call.',
        buggyCode: `int *make_counter(void) {
    int count = 1;
    return &count;
}`,
        rootCause:
          'count lives on make_counter()\'s stack frame, which is reclaimed as soon as the function returns.',
        fix: 'Return by value, pass an int *out parameter from the caller, or allocate on the heap with clear free() ownership.',
      },
      {
        id: 'dbg-uaf-2',
        title: 'Scenario 2: Double-Free After Error Cleanup',
        symptom: 'Program aborts with: free(): double free detected in tcache 2.',
        buggyCode: `void cleanup(int *buf, int retry) {
    free(buf);
    if (retry) {
        free(buf);
    }
}`,
        rootCause:
          'free(buf) does not set buf to NULL, so the second free(buf) frees the same chunk twice.',
        fix: 'Set buf = NULL immediately after free(buf). free(NULL) is a safe no-op.',
      },
    ],
  },
  interview: {
    assessment: {
      level: 'Question 1 · Fundamentals',
      code: `int x = 10;
int y = 20;

int *p = &x;
int *q = p;

*q = 50;
p = &y;
*p = 100;`,
      prompt:
        'Without executing the program, what are the final values of x, y, *p, and *q? More importantly, explain why changing p to point to y does not change q.',
      expectedValues: {
        x: 50,
        y: 100,
        derefP: 100,
        derefQ: 50,
      },
      explanation:
        'q = p copies the address stored in p (&x) into q as an independent pointer variable. *q = 50 writes 50 into x. Reassigning p = &y only updates p\'s own stored address; q still holds &x, so *q remains 50 while *p = 100 writes 100 into y.',
    },
    questions: [
      {
        id: 'iq-1',
        level: 'Foundational',
        question: 'Why does declaring int x = 10; not guarantee that 4 bytes are allocated in RAM?',
        answer:
          'The compiler is free to keep x in a CPU register or constant-fold it away completely if its address (&x) is never taken and observable behaviour is preserved.',
      },
      {
        id: 'iq-2',
        level: 'Systems',
        question: 'Does free(ptr) modify ptr? Why or why not?',
        answer:
          'No. C passes arguments by value, so free(ptr) only receives a copy of the address. Reset ptr = NULL in the caller to avoid dangling pointers.',
      },
    ],
    masteryChecklist: [
      'I understand that RAM stores raw bits and data types define size and interpretation.',
      'I know the difference between x, &x, p, *p, and &p.',
      'I can explain why p = &y does not change q after int *q = p.',
      'I completed the Swap Two Integers practice problem with NULL guards.',
    ],
  },
}
