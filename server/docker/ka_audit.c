#define _GNU_SOURCE
#include <dlfcn.h>
#include <fcntl.h>
#include <stdarg.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <unistd.h>

static void audit_log(const char *line) {
    const char *path = getenv("KA_AUDIT_FILE");
    if (!path || !*path) return;
    int fd = open(path, O_WRONLY | O_CREAT | O_APPEND, 0600);
    if (fd < 0) return;
    size_t len = strlen(line);
    (void)!write(fd, line, len);
    close(fd);
}

pid_t fork(void) {
    pid_t (*real_fork)(void) = dlsym(RTLD_NEXT, "fork");
    pid_t parent = getpid();
    pid_t ret = real_fork();
    if (ret > 0) {
        char buf[128];
        snprintf(buf, sizeof(buf), "FORK parent=%d child=%d\n", parent, ret);
        audit_log(buf);
    }
    return ret;
}

pid_t waitpid(pid_t pid, int *status, int options) {
    pid_t (*real_waitpid)(pid_t, int *, int) = dlsym(RTLD_NEXT, "waitpid");
    int local_status = 0;
    int *st_ptr = status ? status : &local_status;
    pid_t ret = real_waitpid(pid, st_ptr, options);
    if (ret > 0) {
        char buf[160];
        int exited = WIFEXITED(*st_ptr) ? 1 : 0;
        int code = exited ? WEXITSTATUS(*st_ptr) : -1;
        snprintf(buf, sizeof(buf), "WAITPID caller=%d reaped=%d exited=%d code=%d\n",
                 getpid(), ret, exited, code);
        audit_log(buf);
    }
    return ret;
}

pid_t wait(int *status) {
    pid_t (*real_wait)(int *) = dlsym(RTLD_NEXT, "wait");
    int local_status = 0;
    int *st_ptr = status ? status : &local_status;
    pid_t ret = real_wait(st_ptr);
    if (ret > 0) {
        char buf[160];
        int exited = WIFEXITED(*st_ptr) ? 1 : 0;
        int code = exited ? WEXITSTATUS(*st_ptr) : -1;
        snprintf(buf, sizeof(buf), "WAITPID caller=%d reaped=%d exited=%d code=%d\n",
                 getpid(), ret, exited, code);
        audit_log(buf);
    }
    return ret;
}

int puts(const char *s) {
    int (*real_puts)(const char *) = dlsym(RTLD_NEXT, "puts");
    audit_log("STDIO_WRITE fn=puts\n");
    return real_puts(s);
}

int printf(const char *fmt, ...) {
    audit_log("STDIO_WRITE fn=printf\n");
    va_list ap;
    va_start(ap, fmt);
    int ret = vprintf(fmt, ap);
    va_end(ap);
    return ret;
}

int fprintf(FILE *stream, const char *fmt, ...) {
    if (stream == stdout) {
        audit_log("STDIO_WRITE fn=fprintf_stdout\n");
    }
    va_list ap;
    va_start(ap, fmt);
    int ret = vfprintf(stream, fmt, ap);
    va_end(ap);
    return ret;
}

size_t fwrite(const void *ptr, size_t size, size_t nmemb, FILE *stream) {
    size_t (*real_fwrite)(const void *, size_t, size_t, FILE *) = dlsym(RTLD_NEXT, "fwrite");
    if (stream == stdout) {
        audit_log("STDIO_WRITE fn=fwrite_stdout\n");
    }
    return real_fwrite(ptr, size, nmemb, stream);
}
