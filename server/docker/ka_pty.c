#define _GNU_SOURCE
#include <errno.h>
#include <fcntl.h>
#include <pty.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <sys/ioctl.h>
#include <sys/select.h>
#include <sys/wait.h>
#include <unistd.h>

static volatile sig_atomic_t got_winch = 0;
static volatile sig_atomic_t got_term = 0;

static void on_winch(int sig) {
    (void)sig;
    got_winch = 1;
}

static void on_term(int sig) {
    (void)sig;
    got_term = 1;
}

static void apply_winsize(int master_fd, const char *winsz_path) {
    FILE *fp = fopen(winsz_path, "r");
    if (!fp) return;
    int cols = 0, rows = 0;
    if (fscanf(fp, "%d %d", &cols, &rows) == 2 && cols > 0 && cols <= 500 && rows > 0 && rows <= 200) {
        struct winsize ws = {0};
        ws.ws_col = (unsigned short)cols;
        ws.ws_row = (unsigned short)rows;
        ioctl(master_fd, TIOCSWINSZ, &ws);
    }
    fclose(fp);
}

int main(int argc, char **argv) {
    const char *winsz_path = argc > 1 ? argv[1] : "/tmp/ka-pty.winsz";

    struct winsize ws = { .ws_row = 24, .ws_col = 80 };
    int master_fd = -1;
    pid_t child = forkpty(&master_fd, NULL, NULL, &ws);
    if (child < 0) {
        perror("forkpty");
        return 1;
    }

    if (child == 0) {
        setenv("TERM", "xterm-256color", 1);
        execl("/bin/bash", "bash", "-i", (char *)NULL);
        _exit(127);
    }

    struct sigaction sa_winch = {0};
    sa_winch.sa_handler = on_winch;
    sigaction(SIGWINCH, &sa_winch, NULL);

    struct sigaction sa_term = {0};
    sa_term.sa_handler = on_term;
    sigaction(SIGTERM, &sa_term, NULL);
    sigaction(SIGHUP, &sa_term, NULL);

    apply_winsize(master_fd, winsz_path);

    char buf[4096];
    for (;;) {
        if (got_term) {
            kill(child, SIGKILL);
            break;
        }
        if (got_winch) {
            got_winch = 0;
            apply_winsize(master_fd, winsz_path);
        }

        fd_set rfds;
        FD_ZERO(&rfds);
        FD_SET(STDIN_FILENO, &rfds);
        FD_SET(master_fd, &rfds);
        int maxfd = master_fd > STDIN_FILENO ? master_fd : STDIN_FILENO;

        int ready = select(maxfd + 1, &rfds, NULL, NULL, NULL);
        if (ready < 0) {
            if (errno == EINTR) continue;
            break;
        }

        if (FD_ISSET(STDIN_FILENO, &rfds)) {
            ssize_t n = read(STDIN_FILENO, buf, sizeof(buf));
            if (n <= 0) break;
            ssize_t off = 0;
            while (off < n) {
                ssize_t w = write(master_fd, buf + off, (size_t)(n - off));
                if (w <= 0) break;
                off += w;
            }
        }

        if (FD_ISSET(master_fd, &rfds)) {
            ssize_t n = read(master_fd, buf, sizeof(buf));
            if (n <= 0) break;
            ssize_t off = 0;
            while (off < n) {
                ssize_t w = write(STDOUT_FILENO, buf + off, (size_t)(n - off));
                if (w <= 0) break;
                off += w;
            }
        }
    }

    close(master_fd);
    int status = 0;
    waitpid(child, &status, 0);
    return 0;
}
