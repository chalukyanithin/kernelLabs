import type { Problem } from '../../types/problem'

export const PROBLEMS_PART_1: Problem[] = [
  {
    id: 1,
    slug: 'your-first-system-call',
    title: 'Your First System Call',
    availability: 'available',
    difficulty: 'Easy',
    category: 'Process Management',
    challengeType: 'Implement',
    estimatedMinutes: 15,
    shortSummary: 'Bypass libc wrappers and invoke Linux write(2) and getpid(2) directly via syscall(2).',
    description:
      'Standard C library functions like `printf()` buffer output in user space before issuing a system call. In low-level systems code, signal handlers, and minimal runtimes, you often need to invoke kernel system calls directly.\n\nImplement a program that retrieves its process ID and writes a formatted line directly to standard output (file descriptor `1`) using `syscall()` with `SYS_getpid` and `SYS_write` without calling `printf` or `puts`.',
    learningObjectives: [
      'Understand the boundary between user-space libc wrappers and kernel system calls',
      'Use `<sys/syscall.h>` constants (`SYS_write`, `SYS_getpid`) with `syscall(2)`',
      'Handle partial writes and system call error returns (`-1` with `errno`)',
    ],
    prerequisites: ['Basic C syntax', 'File descriptors 0, 1, 2'],
    expectedBehavior: [
      'Retrieve the current PID via `syscall(SYS_getpid)`.',
      'Format the message `PID=<pid>\\n` into a stack buffer.',
      'Write all bytes to `STDOUT_FILENO` using `syscall(SYS_write, STDOUT_FILENO, buf, len)`.',
      'Exit with status `0` on success, or non-zero if `SYS_write` returns `-1`.',
    ],
    examples: [
      {
        title: 'Expected stdout output',
        command: './solution',
        output: 'PID=4182',
        explanation: 'The actual PID varies per run, matching the process ID assigned by the kernel.',
      },
    ],
    constraints: [
      'Do not call `printf()`, `fprintf()`, `puts()`, or `fwrite()`.',
      'Must compile cleanly with `-Wall -Wextra -Werror` using GCC.',
    ],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#define _GNU_SOURCE
#include <errno.h>
#include <stdio.h>
#include <sys/syscall.h>
#include <unistd.h>

int main(void) {
    // TODO: Retrieve PID using syscall(SYS_getpid)
    // TODO: Format "PID=<pid>\\n" using snprintf()
    // TODO: Write buffer to STDOUT_FILENO using syscall(SYS_write, ...)
    return 0;
}
`,
      },
      {
        path: 'Makefile',
        language: 'makefile',
        readOnly: true,
        content: `CC = gcc
CFLAGS = -Wall -Wextra -Werror -O2

all: solution

solution: main.c
\t$(CC) $(CFLAGS) main.c -o solution
`,
      },
    ],
    hints: [
      'Include `<sys/syscall.h>` and `<unistd.h>`. On Linux x86_64/aarch64, `syscall(SYS_getpid)` returns a `long` representing the `pid_t`.',
      'You may use `snprintf()` to format the string into a `char buf[64]` stack buffer, then pass `buf` and the returned length to `syscall(SYS_write, STDOUT_FILENO, buf, len)`.',
      'Check if `syscall(SYS_write, ...)` returns `< 0` and handle `EINTR` or return `1` on failure.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'make', 'strace'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 5000,
      checks: [
        {
          id: 'direct-syscall-symbols',
          label: 'Uses syscall(2) without stdio output wrappers',
          description:
            'Verifies the binary calls syscall() with SYS_getpid/SYS_write and does not link printf/puts/fwrite. (Note: strace alone cannot distinguish printf from syscall(SYS_write) because printf also emits write(1, ...) at the kernel boundary.)',
          kind: 'unit_test',
        },
        {
          id: 'stdout-format',
          label: 'Output matches PID=<num>',
          description: 'Stdout matches ^PID=[0-9]+\\n$ and matches actual executed process PID.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Call `syscall(SYS_getpid)` to get the kernel PID, format it into a fixed stack buffer with `snprintf`, and loop over `syscall(SYS_write, STDOUT_FILENO, ...)` until all bytes are written.',
      keyTakeaways: [
        'System calls transition CPU execution from ring 3 (user space) to ring 0 (kernel space).',
        'Even simple writes can return fewer bytes than requested or fail with `EINTR`.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#define _GNU_SOURCE
#include <errno.h>
#include <stdio.h>
#include <sys/syscall.h>
#include <unistd.h>

int main(void) {
    long pid = syscall(SYS_getpid);
    char buf[64];
    int len = snprintf(buf, sizeof(buf), "PID=%ld\\n", pid);
    if (len < 0 || (size_t)len >= sizeof(buf)) {
        return 1;
    }

    size_t written = 0;
    while (written < (size_t)len) {
        ssize_t n = syscall(SYS_write, STDOUT_FILENO, buf + written, (size_t)len - written);
        if (n < 0) {
            if (errno == EINTR) continue;
            return 1;
        }
        written += (size_t)n;
    }
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 2,
    slug: 'create-a-child-process',
    title: 'Create a Child Process',
    availability: 'available',
    difficulty: 'Easy',
    category: 'Process Management',
    challengeType: 'Implement',
    estimatedMinutes: 20,
    shortSummary: 'Spawn a child process with fork(), distinguish parent vs child execution, and inspect PIDs.',
    description:
      'On POSIX systems, new processes are created by duplicating the calling process with `fork(2)`. Both the parent and child resume execution immediately after `fork()`, differentiated only by its return value.\n\nWrite a C program that forks a child process, prints the child PID and parent PID from the child branch, prints the child PID from the parent branch, and waits for the child to exit cleanly.',
    learningObjectives: [
      'Understand `fork(2)` return values (`0` in child, `> 0` in parent, `-1` on error)',
      'Inspect `getpid()` and `getppid()` across process boundaries',
      'Synchronize parent termination with `waitpid(2)`',
    ],
    prerequisites: ['System calls', 'Basic C pointers and types (`pid_t`)'],
    expectedBehavior: [
      'Call `fork()` and handle `pid < 0` with `perror("fork")`.',
      'Child prints `child: pid=<pid> ppid=<ppid>` and exits with status `42`.',
      'Parent waits for child via `waitpid(pid, &status, 0)` and prints `parent: reaped child=<pid> exit=42`.',
    ],
    examples: [
      {
        title: 'Sample execution',
        command: './solution',
        output: 'child: pid=1205 ppid=1204\nparent: reaped child=1205 exit=42',
      },
    ],
    constraints: [
      'Always flush `stdout` before `fork()` if anything was buffered, or use `fflush(NULL)`.',
      'Extract exit code safely using `WIFEXITED(status)` and `WEXITSTATUS(status)`.',
    ],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    pid_t pid = fork();
    if (pid < 0) {
        perror("fork");
        return 1;
    }

    if (pid == 0) {
        // TODO: Print child PID and parent PID, then exit(42)
    } else {
        // TODO: Wait for child, check WIFEXITED, and print reaped status
    }

    return 0;
}
`,
      },
    ],
    hints: [
      'Call `fflush(NULL);` before `fork()` so buffered stdio data is not duplicated into the child. In the child (`pid == 0`), call `getpid()` and `getppid()`, flush stdout, and terminate with `_exit(42)` to avoid running parent stdio cleanup twice.',
      'In the parent, call `waitpid(pid, &status, 0)`. Check `if (WIFEXITED(status))` before reading `WEXITSTATUS(status)`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'ps', 'strace'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 3000,
      checks: [
        {
          id: 'fork-output',
          label: 'Parent and child PIDs match',
          description: 'Child ppid equals parent pid and reaped exit status is 42.',
          kind: 'stdout',
        },
        {
          id: 'no-orphans',
          label: 'No orphan or zombie processes left',
          description: 'Parent exits only after child has been reaped.',
          kind: 'proc_state',
        },
      ],
    },
    solution: {
      approach:
        'Branch on `fork()` return value. Child prints its `getpid()` and `getppid()` then exits `42`. Parent blocks on `waitpid()` and decodes the exit status with `WIFEXITED`/`WEXITSTATUS`.',
      keyTakeaways: [
        '`fork()` returns twice: once in the parent with the child PID, and once in the child with `0`.',
        'Never read `status` raw; the exit code is encoded in bits 8-15 (`WEXITSTATUS`).',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <stdio.h>
#include <stdlib.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    fflush(NULL);
    pid_t pid = fork();
    if (pid < 0) {
        perror("fork");
        return 1;
    }

    if (pid == 0) {
        printf("child: pid=%d ppid=%d\\n", getpid(), getppid());
        exit(42);
    }

    int status = 0;
    if (waitpid(pid, &status, 0) < 0) {
        perror("waitpid");
        return 1;
    }

    if (WIFEXITED(status)) {
        printf("parent: reaped child=%d exit=%d\\n", pid, WEXITSTATUS(status));
    }
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 3,
    slug: 'the-zombie-process',
    title: 'The Zombie Process',
    availability: 'available',
    difficulty: 'Medium',
    category: 'Process Management',
    challengeType: 'Debug',
    estimatedMinutes: 25,
    featured: true,
    hasInteractiveVisualization: 'zombie-process-tree',
    shortSummary: 'Diagnose and fix a C program that leaves terminated child processes in the Z (defunct) state.',
    description:
      'When a child process terminates on Linux, the kernel releases most of its resources (memory, file descriptors), **but retains its process table entry (`task_struct` exit code and resource usage)** until the parent calls `wait()` or `waitpid()`.\n\nDuring this window, the child is a **zombie process** (`STAT = Z` in `ps`, `<defunct>`). While a single zombie consumes minimal memory, a long-running daemon that spawns workers without reaping them will eventually exhaust the system PID limit (`kernel.pid_max`).\n\nThe starter program below spawns a child process that exits immediately, while the parent continues running for 10 seconds without reaping the child. **Modify the parent process to properly reap its child using `wait()` or `waitpid()`** so no zombie entry lingers in the process table.',
    learningObjectives: [
      'Understand the Linux process lifecycle: Running (`R`), Sleeping (`S`), Zombie (`Z`), and Reaped',
      'Observe why terminated children remain in `/proc/<pid>/stat` until reaped',
      'Use `waitpid(2)` (or `SIGCHLD` + `WNOHANG`) to reap child processes reliably',
    ],
    prerequisites: ['`fork(2)` basics', 'Process states in `/proc` and `ps`'],
    expectedBehavior: [
      'Parent spawns a child process via `fork()`.',
      'Child prints its PID and exits cleanly with status `0`.',
      'Parent reaps the child using `wait(&status)` or `waitpid(pid, &status, 0)` before continuing its work loop.',
      'Inspecting `ps -eo pid,ppid,stat,comm` while the parent sleeps shows **zero** `Z` state processes.',
    ],
    examples: [
      {
        title: 'Before fix (buggy behavior)',
        command: './zombie_demo & sleep 1 && ps -eo pid,ppid,stat,comm | grep zombie',
        output: ' 2104  2103 Z+   zombie_demo <defunct>',
        explanation: 'PID 2104 has exited, but parent 2103 has not called wait()/waitpid().',
      },
      {
        title: 'After fix (expected behavior)',
        command: './zombie_demo',
        output: 'parent (pid=2103): spawned child pid=2104\nchild (pid=2104): exiting\nparent (pid=2103): reaped child pid=2104 (exit=0)',
      },
    ],
    constraints: [
      'Do not simply shorten the parent sleep to hide the zombie; the child must be explicitly reaped.',
      'Check `waitpid()` return value for errors (`-1`).',
      'Handle `EINTR` if `waitpid()` is interrupted by a signal.',
    ],
    starterFiles: [
      {
        path: 'zombie.c',
        language: 'c',
        content: `#include <stdio.h>
#include <stdlib.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    pid_t pid = fork();

    if (pid < 0) {
        perror("fork");
        return 1;
    }

    if (pid == 0) {
        /* Child process: exits immediately */
        printf("child (pid=%d): exiting\\n", getpid());
        fflush(stdout);
        _exit(0);
    }

    /* Parent process: BUG - never reaps the child! */
    printf("parent (pid=%d): spawned child pid=%d\\n", getpid(), pid);
    fflush(stdout);

    /*
     * TODO: Reap the terminated child using wait() or waitpid()
     * so it does not remain in the Z (zombie) state while the parent runs.
     */
    sleep(3);

    printf("parent (pid=%d): finished\\n", getpid());
    return 0;
}
`,
      },
      {
        path: 'Makefile',
        language: 'makefile',
        readOnly: true,
        content: `CC = gcc
CFLAGS = -Wall -Wextra -Werror -O2

all: zombie_demo

zombie_demo: zombie.c
\t$(CC) $(CFLAGS) zombie.c -o zombie_demo
`,
      },
    ],
    hints: [
      'A zombie is created the moment the child calls `_exit(0)` and the parent has not yet called `wait()` or `waitpid()`.',
      'In the parent branch (`pid > 0`), call `int status = 0; pid_t reaped = waitpid(pid, &status, 0);` before `sleep(5);`.',
      'For asynchronous servers where the parent cannot block, install a `SIGCHLD` handler that loops `while (waitpid(-1, &status, WNOHANG) > 0) {}` (or set `SA_NOCLDWAIT`).',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'make', 'ps', 'strace'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'zombie.c',
      timeoutMs: 5000,
      checks: [
        {
          id: 'waitpid-invoked',
          label: 'Parent invokes wait4/waitpid syscall',
          description: 'strace verifies parent calls wait4() on the child PID.',
          kind: 'strace',
        },
        {
          id: 'zero-zombies',
          label: 'No Z-state child in /proc',
          description: 'Sampling /proc/<child>/stat after child exit confirms process entry is removed.',
          kind: 'proc_state',
        },
        {
          id: 'clean-exit',
          label: 'Parent reports reaped child status',
          description: 'Stdout confirms child exit status was collected cleanly.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Call `waitpid(pid, &status, 0)` in the parent process after `fork()`, retrying on `EINTR`. Once `waitpid` returns the child PID, the kernel frees the remaining `task_struct` entry and removes the PID from the process table.',
      keyTakeaways: [
        'You cannot kill a zombie with `SIGKILL` (`kill -9`) because the process is already dead — only the parent (or `init`/PID 1 after reparenting) can reap it.',
        '`waitpid(-1, &status, WNOHANG)` inside a `SIGCHLD` handler prevents blocking the parent event loop.',
      ],
      referenceFiles: [
        {
          path: 'zombie.c',
          language: 'c',
          content: `#include <errno.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    pid_t pid = fork();

    if (pid < 0) {
        perror("fork");
        return 1;
    }

    if (pid == 0) {
        printf("child (pid=%d): exiting\\n", getpid());
        fflush(stdout);
        _exit(0);
    }

    printf("parent (pid=%d): spawned child pid=%d\\n", getpid(), pid);
    fflush(stdout);

    int status = 0;
    pid_t reaped;
    do {
        reaped = waitpid(pid, &status, 0);
    } while (reaped == -1 && errno == EINTR);

    if (reaped < 0) {
        perror("waitpid");
        return 1;
    }

    if (WIFEXITED(status)) {
        printf("parent (pid=%d): reaped child pid=%d (exit=%d)\\n",
               getpid(), reaped, WEXITSTATUS(status));
    }

    sleep(1);
    printf("parent (pid=%d): finished\\n", getpid());
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 4,
    slug: 'parent-and-child-communication',
    title: 'Parent and Child Communication',
    difficulty: 'Medium',
    category: 'Process Management',
    challengeType: 'Implement',
    estimatedMinutes: 25,
    shortSummary: 'Establish a unidirectional byte stream between parent and child using an anonymous pipe(2).',
    description:
      'Processes have isolated virtual address spaces, so sharing data requires an inter-process communication (IPC) mechanism. An anonymous `pipe(2)` provides a kernel-buffered, unidirectional byte stream represented by two file descriptors: `fd[0]` (read end) and `fd[1]` (write end).\n\nImplement a program where the parent writes a message into the pipe, closes its unused ends, and the child reads the message to EOF and prints it.',
    learningObjectives: [
      'Create an anonymous pipe with `pipe(int pipefd[2])` before `fork()`',
      'Close unused pipe file descriptors in both parent and child to avoid deadlocks on EOF',
      'Read until `read()` returns `0` (EOF)',
    ],
    prerequisites: ['`fork(2)`', 'File descriptors and `read(2)`/`write(2)`'],
    expectedBehavior: [
      'Parent closes `pipefd[0]`, writes `"hello from parent\\n"` to `pipefd[1]`, then closes `pipefd[1]`.',
      'Child closes `pipefd[1]`, reads from `pipefd[0]` until EOF, and prints `child received: hello from parent`.',
      'Parent waits for child to exit cleanly.',
    ],
    examples: [
      {
        title: 'Expected output',
        command: './pipe_comm',
        output: 'child received: hello from parent',
      },
    ],
    constraints: [
      'Must close unused descriptors in both processes; otherwise the reader will hang forever waiting for EOF.',
    ],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    int pipefd[2];
    if (pipe(pipefd) < 0) {
        perror("pipe");
        return 1;
    }

    pid_t pid = fork();
    if (pid < 0) {
        perror("fork");
        return 1;
    }

    if (pid == 0) {
        // TODO: Close write end, read from pipefd[0] until EOF, print message
        _exit(0);
    }

    // TODO: Close read end, write message, close write end, waitpid()
    return 0;
}
`,
      },
    ],
    hints: [
      'EOF on a pipe occurs only when **all** file descriptors referring to the write end (`pipefd[1]`) are closed across all processes.',
      'Remember to null-terminate the buffer read by `read()` before printing with `%s`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'strace', 'lsof'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 3000,
      checks: [
        {
          id: 'pipe-eof',
          label: 'Clean EOF without hanging',
          description: 'Program terminates within timeout and prints the transmitted payload.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Call `pipe(pipefd)` before `fork()`. Close `pipefd[1]` in the child and `pipefd[0]` in the parent. After writing, the parent closes `pipefd[1]` so the child sees EOF.',
      keyTakeaways: [
        'Forgetting to close `pipefd[1]` in the reader process is the #1 cause of pipe deadlocks.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <stdio.h>
#include <string.h>
#include <sys/wait.h>
#include <unistd.h>

int main(void) {
    int pipefd[2];
    if (pipe(pipefd) < 0) {
        perror("pipe");
        return 1;
    }

    pid_t pid = fork();
    if (pid < 0) {
        perror("fork");
        return 1;
    }

    if (pid == 0) {
        close(pipefd[1]);
        char buf[128];
        ssize_t n = read(pipefd[0], buf, sizeof(buf) - 1);
        if (n > 0) {
            buf[n] = '\\0';
            printf("child received: %s", buf);
        }
        close(pipefd[0]);
        _exit(0);
    }

    close(pipefd[0]);
    const char *msg = "hello from parent\\n";
    write(pipefd[1], msg, strlen(msg));
    close(pipefd[1]);
    waitpid(pid, NULL, 0);
    return 0;
}
`,
        },
      ],
    },
  },
  {
    id: 5,
    slug: 'file-descriptor-detective',
    title: 'File Descriptor Detective',
    difficulty: 'Medium',
    category: 'File Systems',
    challengeType: 'Debug',
    estimatedMinutes: 25,
    shortSummary: 'Fix an open file descriptor leak and broken stdout redirection caused by incorrect dup2() usage.',
    description:
      'Every open file in a Linux process occupies a slot in its file descriptor table (`RLIMIT_NOFILE`). A service that opens temporary files or redirects output without closing old descriptors will eventually hit `EMFILE` ("Too many open files").\n\nThe starter program attempts to redirect `stdout` to `output.log` using `dup2()` and also leaks file descriptors in a loop. Fix both bugs so the descriptor count stays bounded and `stdout` is properly restored.',
    learningObjectives: [
      'Understand how `dup2(oldfd, newfd)` duplicates file descriptor table entries',
      'Save and restore `STDOUT_FILENO` cleanly',
      'Prevent `EMFILE` by closing descriptors on all code paths',
    ],
    prerequisites: ['`open(2)`', '`close(2)`', '`dup2(2)`'],
    expectedBehavior: [
      'Redirect `stdout` to `output.log`, write one line, and restore original `stdout`.',
      'Open and close 2,000 temporary descriptors without hitting `RLIMIT_NOFILE` (typically 1024).',
      'Print `restored stdout ok` to the terminal.',
    ],
    examples: [
      {
        title: 'Expected terminal output',
        command: './fd_detective',
        output: 'restored stdout ok',
      },
    ],
    constraints: [
      'Do not raise `RLIMIT_NOFILE` to mask the leak.',
    ],
    starterFiles: [
      {
        path: 'main.c',
        language: 'c',
        content: `#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>

int main(void) {
    for (int i = 0; i < 2000; i++) {
        int fd = open("/dev/null", O_RDONLY);
        if (fd < 0) {
            perror("open");
            return 1;
        }
        /* BUG: fd is never closed! */
    }

    int log_fd = open("output.log", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    if (log_fd < 0) {
        perror("open output.log");
        return 1;
    }

    /* BUG: stdout is overwritten without saving original fd */
    dup2(log_fd, STDOUT_FILENO);
    close(log_fd);

    printf("written to log\\n");
    fflush(stdout);

    printf("restored stdout ok\\n");
    return 0;
}
`,
      },
    ],
    hints: [
      'Close `fd` inside the `for` loop immediately after checking `fd < 0`.',
      'Before calling `dup2(log_fd, STDOUT_FILENO)`, save the original stdout with `int saved_stdout = dup(STDOUT_FILENO);`.',
      'After flushing `stdout`, restore it with `dup2(saved_stdout, STDOUT_FILENO); close(saved_stdout);`.',
    ],
    environment: {
      kernelVersion: 'Linux 6.6 LTS',
      architecture: 'x86_64',
      compiler: 'gcc 13.2',
      tools: ['gcc', 'lsof', 'strace'],
      privileges: 'unprivileged',
      isolation: 'container',
    },
    validationSpec: {
      entrypoint: 'main.c',
      timeoutMs: 3000,
      checks: [
        {
          id: 'no-emfile',
          label: 'Loop completes 2000 opens without EMFILE',
          description: 'Process never exceeds RLIMIT_NOFILE.',
          kind: 'exit_code',
        },
        {
          id: 'stdout-restored',
          label: 'restored stdout ok appears on stdout',
          description: 'Log line goes to output.log while final line goes to terminal stdout.',
          kind: 'stdout',
        },
      ],
    },
    solution: {
      approach:
        'Close each `/dev/null` descriptor inside the loop, save `STDOUT_FILENO` via `dup()`, redirect to `log_fd`, flush `stdout`, and restore `saved_stdout` with `dup2()`.',
      keyTakeaways: [
        'Always `fflush(stdout)` before changing `STDOUT_FILENO` with `dup2()` so stdio buffers flush to the intended target.',
      ],
      referenceFiles: [
        {
          path: 'main.c',
          language: 'c',
          content: `#include <fcntl.h>
#include <stdio.h>
#include <unistd.h>

int main(void) {
    for (int i = 0; i < 2000; i++) {
        int fd = open("/dev/null", O_RDONLY);
        if (fd < 0) {
            perror("open");
            return 1;
        }
        close(fd);
    }

    int saved_stdout = dup(STDOUT_FILENO);
    int log_fd = open("output.log", O_WRONLY | O_CREAT | O_TRUNC, 0644);
    if (log_fd < 0 || saved_stdout < 0) {
        perror("open/dup");
        return 1;
    }

    dup2(log_fd, STDOUT_FILENO);
    close(log_fd);

    printf("written to log\\n");
    fflush(stdout);

    dup2(saved_stdout, STDOUT_FILENO);
    close(saved_stdout);

    printf("restored stdout ok\\n");
    return 0;
}
`,
        },
      ],
    },
  },
]
