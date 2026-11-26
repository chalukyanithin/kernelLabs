# KernelArena

**Master Linux. Engineer the System.**

KernelArena is a practice platform for Linux internals, operating systems, low-level programming, and systems engineering challenges.

- **Public Static Preview (Vercel):** Runs in **Preview Mode** (`UnavailableExecutionService`) with no backend connected.
- **Local Development Mode:** Connects the React + Monaco + xterm.js workspace to a **local Fastify + Docker Engine execution backend** (`server/`) for real GCC compilation, Linux execution, interactive PTY terminals, and automated validation of the first 3 challenges.

---

## Architecture

```text
+-------------------------------------------------------------------+
| Frontend (Vite + React + TypeScript)                              |
|  - Monaco Editor + xterm.js PTY + Process Tree Simulation         |
|  - ExecutionService abstraction:                                  |
|      * RemoteExecutionService (when VITE_EXECUTION_API_URL set)   |
|      * UnavailableExecutionService (static preview fallback)      |
+-------------------------------------------------------------------+
            | HTTP (/api/v1/*) + WebSocket (/terminal)
            | Bound to 127.0.0.1:4000 (localhost only)
            v
+-------------------------------------------------------------------+
| Backend Execution Server (server/ — Node.js + Fastify + TS)       |
|  - Auth Middleware (x-ka-dev-token + per-session secret)          |
|  - SessionManager (lifecycle, idle/max TTL, orphan reconciliation)|
|  - ExecutionOrchestrator (GCC compile, bounded output, timeouts)  |
|  - Authoritative Validators (Problems 1, 2, 3)                    |
|  - ContainerProvider abstraction -> DockerContainerProvider       |
+-------------------------------------------------------------------+
            | docker run / exec / rm (no host mounts, no Docker sock)
            v
+-------------------------------------------------------------------+
| Isolated Sandbox Container (debian:bookworm-slim)                 |
|  - User 10001:10001 (non-root), --cap-drop=ALL, --network=none    |
|  - --read-only rootfs, bounded /tmp & /workspace tmpfs (32 MB)    |
|  - 256 MB RAM, 0.5 CPU, 64 PIDs, 5s execution timeout             |
+-------------------------------------------------------------------+
```

### Supported Challenges (Iteration 2)
- **Available (Live Execution + Automated Validation):**
  1. `#1 Your First System Call` (`your-first-system-call`)
  2. `#2 Create a Child Process` (`create-a-child-process`)
  3. `#3 The Zombie Process` (`the-zombie-process`)
- **Preview Only (`#4`–`#15`):** Descriptions, starter code, hints, and solutions are available; kernel modules, kernel panics, and privileged challenges remain preview-only until microVM isolation is added.

---

## Local Setup & Docker Installation (Ubuntu)

### 1. Install Docker Engine (Ubuntu 22.04 / 24.04)

```bash
sudo apt-get update
sudo apt-get install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc

echo \
  "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu \
  $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | \
  sudo tee /etc/apt/sources.list.d/docker.list > /dev/null

sudo apt-get update
sudo apt-get install -y docker-ce docker-ce-cli containerd.io
sudo usermod -aG docker "$USER"
newgrp docker
```

### 2. Build the Sandbox Container Image

```bash
docker build -t kernelarena-sandbox:bookworm-v1 -f server/docker/Dockerfile server/docker
```

### 3. Configure Environment Variables

Copy the example env files (or set them in your shell):

```bash
cp .env.example .env
cp server/.env.example server/.env
```

Frontend (`.env`):
```env
VITE_EXECUTION_API_URL=http://127.0.0.1:4000
VITE_EXECUTION_TOKEN=kernelarena-local-dev-token
```

Backend (`server/.env`):
```env
KA_HOST=127.0.0.1
KA_PORT=4000
KA_CORS_ORIGIN=http://localhost:5173
KA_DEV_TOKEN=kernelarena-local-dev-token
KA_DOCKER_IMAGE=kernelarena-sandbox:bookworm-v1
```

### 4. Start Backend & Frontend

Terminal 1 (Backend):
```bash
cd server
npm install
npm run dev
```

Terminal 2 (Frontend):
```bash
npm install
npm run dev
```

Open `http://localhost:5173`.

---

## API Documentation (`/api/v1`)

All session endpoints require `x-ka-dev-token: <KA_DEV_TOKEN>`. Session-scoped endpoints also require `x-ka-session-secret: <sessionSecret>` returned at creation time.

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Health check and active resource limits |
| `POST` | `/api/v1/sessions` | Provision a sandbox container for an available `problemSlug` |
| `GET` | `/api/v1/sessions/:id` | Retrieve session state and limits |
| `POST` | `/api/v1/sessions/:id/run` | Compile (`gcc -Wall -Wextra -Werror -O2`) and execute source files |
| `POST` | `/api/v1/sessions/:id/submit` | Compile and run authoritative server-side validation checks |
| `DELETE` | `/api/v1/sessions/:id` | Idempotently terminate session and remove container |
| `WS` | `/api/v1/sessions/:id/terminal?token=...&secret=...` | Interactive Linux PTY stream (`input` / `resize` JSON frames) |

---

## Execution Environment

- **Base image:** `debian:bookworm-slim` (pinned Debian 12 userspace)
- **Installed toolchain:** `gcc`, `libc6-dev`, `linux-libc-dev`, `make`, `bash`, `procps`, `coreutils`, `binutils` (`nm`), `util-linux` (`script`)
- **Kernel note:** Standard Docker containers share the **host Linux kernel** (`uname -r` inside the container reports the host kernel, or the Docker Desktop LinuxKit VM kernel on Windows/macOS). Containers do not run an independent kernel.

---

## Security Model & Known Limitations

- **Localhost-only by default:** The backend binds to `127.0.0.1`. Do **not** expose this development server to the public internet or via public tunneling services.
- **Container hardening:** Non-root UID `10001`, `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`, `--network=none`, `--read-only` rootfs, bounded 32 MB `tmpfs` for `/tmp` and `/workspace`, 256 MB RAM, 0.5 CPU, 64 PIDs, 5s execution timeout, 64 KB file/output caps, and no host mounts or Docker socket mounts.
- **Shared-kernel caveat:** Ordinary containers share the host kernel syscall surface and are **not** a sufficient security boundary for untrusted public multi-tenant execution. Future public deployments will replace `DockerContainerProvider` with Firecracker/KVM microVMs.
- **Public Vercel deployment:** Remains in static preview mode (`VITE_EXECUTION_API_URL` unset).

---

## Running Tests

### Frontend (TypeScript, Unit/Regression Tests, Production Build)
```bash
npm run test
npm run build
```

### Backend (TypeScript, Unit/API Tests, Docker Integration Tests)
```bash
cd server
npm run build
npm run test
```

> Note: `server/tests/dockerIntegration.test.ts` automatically runs against the real Docker Engine when the Docker daemon is running and `kernelarena-sandbox:bookworm-v1` is built, and skips cleanly if Docker is unavailable.

---

## Troubleshooting

- **Docker permission denied on Ubuntu:** Ensure your user is in the `docker` group (`sudo usermod -aG docker $USER`) and re-login or run `newgrp docker`.
- **`SANDBOX_PROVISION_FAILED`:** Verify Docker daemon is running (`docker info`) and the sandbox image exists (`docker images | grep kernelarena-sandbox`).
- **`MAX_SESSIONS_REACHED` (HTTP 429):** Default limit is 3 concurrent sessions. Close unused workspace tabs or wait for the 5-minute idle timeout.
