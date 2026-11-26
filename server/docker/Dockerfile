# Pinned Debian Bookworm slim base image for KernelArena local execution sandboxes.
# Note: Ordinary containers share the host Linux kernel; uname -r inside the container
# reflects the host kernel (or Docker Desktop LinuxKit VM kernel on Windows/macOS).
FROM debian:bookworm-slim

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
    util-linux \
    && rm -rf /var/lib/apt/lists/*

# Create unprivileged execution user
RUN groupadd -g 10001 runner \
    && useradd -m -u 10001 -g 10001 -s /bin/bash runner \
    && mkdir -p /workspace \
    && chown -R runner:runner /workspace /home/runner

USER runner
WORKDIR /workspace

CMD ["sleep", "infinity"]
