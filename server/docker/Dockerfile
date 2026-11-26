# Pinned Debian Bookworm slim base image (2025-01-13) for reproducible builds.
# Note: Ordinary containers share the host Linux kernel; uname -r inside the container
# reflects the host kernel (or Docker Desktop LinuxKit VM kernel on Windows/macOS).
FROM debian:bookworm-20250113-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libc6-dev \
    linux-libc-dev \
    make \
    bash \
    procps \
    coreutils \
    binutils \
    && rm -rf /var/lib/apt/lists/*

# Build server-controlled PTY bridge and read-only LD_PRELOAD grading audit library
COPY ka_pty.c /tmp/ka_pty.c
COPY ka_audit.c /tmp/ka_audit.c
RUN gcc -O2 -Wall -Wextra -Werror /tmp/ka_pty.c -o /usr/local/bin/ka-pty -lutil \
    && gcc -O2 -shared -fPIC -Wall -Wextra /tmp/ka_audit.c -o /usr/local/lib/libka_audit.so -ldl \
    && chmod 0755 /usr/local/bin/ka-pty /usr/local/lib/libka_audit.so \
    && rm -f /tmp/ka_pty.c /tmp/ka_audit.c

# Create unprivileged execution user
RUN groupadd -g 10001 runner \
    && useradd -m -u 10001 -g 10001 -s /bin/bash runner \
    && mkdir -p /workspace \
    && chown -R runner:runner /workspace /home/runner

USER runner
WORKDIR /workspace

CMD ["sleep", "infinity"]
