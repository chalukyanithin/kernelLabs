import type { Problem } from '../types/problem'

export const C_POINTER_SWAP_PROBLEM: Problem = {
  id: 101,
  slug: 'c-pointer-swap',
  title: 'Swap Two Integers Using Pointers',
  availability: 'available',
  difficulty: 'Easy',
  category: 'Memory Management',
  challengeType: 'Implement',
  estimatedMinutes: 15,
  shortSummary:
    'Implement swap_ints(int *a, int *b) to swap two integers in memory with NULL-pointer safety.',
  description:
    'In C, arguments are passed by value. To modify variables owned by a caller, a function must receive their memory addresses (`int *`) and dereference them.\n\nImplement `void swap_ints(int *a, int *b)` so that it swaps the integers stored at `a` and `b`. If either `a` or `b` is `NULL`, return safely without dereferencing.',
  learningObjectives: [
    'Pass addresses (&x, &y) to modify caller-owned variables',
    'Dereference pointers (*a, *b) safely',
    'Guard against NULL pointers and same-address aliasing (&x, &x)',
  ],
  prerequisites: ['Lesson 1: Memory Fundamentals'],
  expectedBehavior: [
    'swap_ints(&x, &y) exchanges the values of x and y.',
    'swap_ints(&x, &x) leaves x intact.',
    'swap_ints(NULL, &y) and swap_ints(&x, NULL) return without crashing.',
  ],
  examples: [
    {
      title: 'Example 1 — Basic swap',
      output: 'a = 25, b = 10',
      explanation: 'Given a = 10, b = 25, calling swap_ints(&a, &b) swaps their values in memory.',
    },
    {
      title: 'Example 2 — NULL pointer guard',
      output: 'y = 99 (no SIGSEGV)',
      explanation: 'Calling swap_ints(NULL, &y) returns immediately without dereferencing NULL.',
    },
  ],
  constraints: [
    'Do not allocate heap memory.',
    'Must compile cleanly with gcc -Wall -Wextra -Werror.',
    'Keep the signature: void swap_ints(int *a, int *b).',
  ],
  starterFiles: [
    {
      path: 'main.c',
      language: 'c',
      content: `#include <stdio.h>

void swap_ints(int *a, int *b) {
    // TODO: guard NULL pointers and swap *a and *b
}

int main(void) {
    int x = 10;
    int y = 25;
    swap_ints(&x, &y);
    printf("x=%d y=%d\\n", x, y);
    return 0;
}
`,
    },
  ],
  hints: [
    'Check `if (a == NULL || b == NULL) return;` before dereferencing.',
    'Use a temporary `int tmp = *a;` (avoid XOR swap, which breaks when `a == b`).',
  ],
  environment: {
    kernelVersion: 'Linux userspace (GCC)',
    architecture: 'x86_64',
    compiler: 'gcc',
    tools: ['gcc'],
    privileges: 'unprivileged',
    isolation: 'container',
  },
  validationSpec: {
    entrypoint: 'main.c',
    timeoutMs: 5000,
    checks: [
      {
        id: 'c-swap-compile',
        label: 'Compiles cleanly with GCC (-Wall -Wextra -Werror)',
        description: 'Zero warnings or errors.',
        kind: 'exit_code',
      },
      {
        id: 'c-swap-basic',
        label: 'Test Case 1: swap_ints(10, 25) -> (25, 10)',
        description: 'Swaps two positive integers.',
        kind: 'unit_test',
      },
      {
        id: 'c-swap-neg',
        label: 'Test Case 2: swap_ints(-7, 0) -> (0, -7)',
        description: 'Handles negative and zero values.',
        kind: 'unit_test',
      },
      {
        id: 'c-swap-alias',
        label: 'Test Case 3: Same-address aliasing swap_ints(&x, &x)',
        description: 'Preserves value when both pointers reference the same address.',
        kind: 'unit_test',
      },
      {
        id: 'c-swap-null',
        label: 'Test Case 4: NULL pointer guard',
        description: 'Does not segfault when either argument is NULL.',
        kind: 'unit_test',
      },
    ],
  },
  solution: {
    approach:
      'Guard against NULL pointers first, then swap using a temporary integer variable so same-address aliasing (a == b) also works safely.',
    keyTakeaways: [
      'Always validate pointer parameters for NULL before dereferencing.',
      'A temporary variable is both clearer and safer than in-place XOR when pointers may alias.',
    ],
    referenceFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <stdio.h>

void swap_ints(int *a, int *b) {
    if (a == NULL || b == NULL) {
        return;
    }
    int tmp = *a;
    *a = *b;
    *b = tmp;
}

int main(void) {
    int x = 10;
    int y = 25;
    swap_ints(&x, &y);
    printf("x=%d y=%d\\n", x, y);
    return 0;
}
`,
      },
    ],
  },
}

const LESSON_PROBLEMS: Problem[] = [C_POINTER_SWAP_PROBLEM]

export function getLessonProblemBySlug(slug: string): Problem | undefined {
  return LESSON_PROBLEMS.find((p) => p.slug === slug)
}
