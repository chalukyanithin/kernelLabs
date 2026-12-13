# KernelLabs

**Go beneath the code.**

KernelLabs (formerly KernelArena) is a Linux internals, systems programming, and low-level engineering practice platform.

- **Public Static Preview (Vercel):** Runs in **Preview Mode** (`UnavailableExecutionService`) with no backend connected.
- **Local Development Mode:** Connects the React + Monaco + xterm.js workspace to a **local Fastify + Docker Engine execution backend** (`server/`) for real GCC compilation, Linux execution, interactive PTY terminals, and automated validation of the first 3 challenges.

---

## Architecture

```text
+-----------------------------------------------------------------------+
| Frontend (Vite + React + TypeScript)                                  |
|  - Monaco Editor + xterm.js PTY + Process Tree Simulation             |
|  - ExecutionService abstraction:                                      |
|      * RemoteExecutionService (when VITE_EXECUTION_API_URL is set)    |
|      * UnavailableExecutionService (static preview fallback)          |
+-----------------------------------------------------------------------+
            | HTTP (/api/v1/*) + WebSocket (/terminal)
            | Bound to 127.0.0.1:4000 (localhost only)
            v
+-----------------------------------------------------------------------+
| Backend Execution Server (server/ — Node.js + Fastify + TS)           |
|  - Auth Middleware (x-ka-dev-token + per-session x-ka-session-secret) |
|  - SessionManager (exclusive operation locks, TTLs, orphan cleanup)   |
|  - ExecutionOrchestrator (playground run vs disposable grading)       |
|  - Authoritative Validators (Problems 1, 2, 3 + libka_audit.so)       |
|  - TerminalGateway (ka-pty TIOCSWINSZ resize, backpressure, UTF-8)    |
+-----------------------------------------------------------------------+
            |                                   |
            v                                   v
+-------------------------------+   +-----------------------------------+
| Interactive Playground        |   | Disposable Grading Sandbox          |
| (ka-play-*, persistent/sess)  |   | (ka-grade-*, 1 per /submit)       |
| - /run & WebSocket PTY        |   | - Immutable source snapshot       |
| - Recreated on TLE/OOM/flood  |   | - Destroyed in finally {}         |
+-------------------------------+   +-----------------------------------+
```

### Interactive Playground vs. Grading Sandbox Separation
- **Interactive Playground (`playground`):** Persistent per workspace session for `/run` and the `xterm.js` PTY terminal. If a run times out, hits OOM, or floods output, the playground container is destroyed and automatically recreated on the next run.
- **Grading Sandbox (`grading`):** Provisioned fresh for each `/submit`, receives an immutable server-side snapshot of the submitted files, compiles and runs authoritative validation, and is **always** destroyed in a `finally` block. The interactive terminal cannot tamper with grading binaries or validator logs.

### Execution Lifecycle & Locking
Each session holds an exclusive `activeOperation` lock (`run` or `submit`) with an `AbortController`. Simultaneous `Run`/`Submit` requests return HTTP `409`. Session deletion or expiration aborts the in-flight operation and prevents stale completion handlers from mutating `terminated`/`expired` session state.

### Supported Challenges (Iteration 2.1)
- **Available (Live Execution + Automated Validation):**
  1. `#1 Your First System Call` (`your-first-system-call`)
  2. `#2 Create a Child Process` (`create-a-child-process`)
  3. `#3 The Zombie Process` (`the-zombie-process`)
- **Preview Only (`#4`–`#15`):** Kernel modules, kernel panics, and privileged challenges remain preview-only until microVM isolation is introduced.

---

## Validation Guarantees & Limitations

- **Trusted Observation:** The sandbox image compiles a read-only `LD_PRELOAD` audit library (`/usr/local/lib/libka_audit.so`) and PTY bridge (`/usr/local/bin/ka-pty`) into `/usr/local/`, outside `/workspace`.
  - **Problem 1:** Verifies `exec` PID match against `$$`, runtime absence of `printf`/`fprintf(stdout)`/`puts`/`fwrite(stdout)` via `libka_audit.so`, and static `nm -u` linkage of `syscall(2)`. *Restriction:* Dynamically linked binary compiled with `gcc` (no `-static` flag, which disables `LD_PRELOAD`).
  - **Problem 2:** Verifies `FORK` and `WAITPID` (`exit=42`) audit events from `libka_audit.so`, consistency with reported PIDs, and zero lingering child/zombie processes.
  - **Problem 3:** Verifies `FORK` and `WAITPID` (`exit=0`) audit events and polls `ps` across the parent's lifetime to reject unreaped `Z`-state children (failing the broken starter code while passing the `waitpid` reference solution).
- **Unavailable Validation:** If required trusted observation artifacts are missing, the backend returns `validation_unavailable` and `validationPassed: false`.

---

## Resource Limits & Configuration

| Setting | Default | Env Variable |
| --- | --- | --- |
| Bind address | `127.0.0.1:4000` | `KA_HOST`, `KA_PORT` |
| Max active sessions | `3` | `KA_MAX_ACTIVE_SESSIONS` |
| Global container cap | `6` | `KA_MAX_TOTAL_CONTAINERS` |
| Memory per container | `256 MB` | `KA_SESSION_MEMORY_MB` |
| CPU per container | `0.5 CPU` | `KA_SESSION_CPU_COUNT` |
| PID limit | `64` | `KA_SESSION_PIDS_LIMIT` |
| Per-command timeout | `5000 ms` | `KA_EXECUTION_TIMEOUT_MS` |
| Total submission budget | `15000 ms` | `KA_SUBMISSION_TOTAL_TIMEOUT_MS` |
| Session idle / max TTL | `5m` / `15m` | `KA_SESSION_IDLE_TIMEOUT_MS`, `KA_SESSION_MAX_LIFETIME_MS` |
| Max file / output size | `64 KB` | `KA_MAX_FILE_SIZE_BYTES`, `KA_MAX_OUTPUT_BYTES` |
| WS max conn / input bytes | `2` / `4096 B` | `KA_WS_MAX_CONN_PER_SESSION`, `KA_WS_MAX_INPUT_BYTES` |

> **Note on `VITE_*` variables:** `VITE_EXECUTION_API_URL` and `VITE_EXECUTION_TOKEN` in `.env.example` are public frontend configuration embedded in the browser bundle—do not treat `VITE_*` variables as secret storage.

---

## Local Setup & Commands

### 1. Build Sandbox Image (Pinned `debian:bookworm-20250113-slim`)
```bash
docker build -t kernelarena-sandbox:bookworm-v1 -f server/docker/Dockerfile server/docker
```
Standard Docker containers share the **host Linux kernel** (`uname -r` inside the container reports the host/LinuxKit kernel).

### 2. Start Backend & Frontend
```bash
cp .env.example .env
cp server/.env.example server/.env

cd server && npm ci && npm run dev
# In a second terminal:
npm ci && npm run dev
```
> **Windows without Docker (WSL2 Fallback):** When `KA_EXECUTION_PROVIDER=auto` (default) and Docker Engine is unavailable on Windows, the backend automatically falls back to `WslContainerProvider` using your local WSL2 distro (`KA_WSL_DISTRO=Ubuntu`, requiring `gcc`). **Security note:** WSL2 fallback shares your local Linux distro without per-container namespaces, cgroups, or network isolation and is strictly for single-user local development.

---

## Running Tests & CI

- **Frontend typecheck, build, and unit/regression tests:**
  ```bash
  npx tsc -b && npm run build && npm run test
  ```
- **Backend typecheck and unit/API tests:**
  ```bash
  cd server && npm run build && npm run test
  ```
- **Mandatory Docker integration tests (fails explicitly if Docker or image is missing):**
  ```bash
  cd server && npm run test:integration
  ```
- **CI:** [ci.yml](file:///f:/kernelArena/.github/workflows/ci.yml) runs all frontend checks, backend unit/API tests, Docker image build, and mandatory Docker integration tests on `push` and `pull_request`.

---

## Security Model & Production-Readiness Blockers

- **Localhost-only:** Backend binds to `127.0.0.1` and validates `Origin` on WebSocket upgrades. Do not expose publicly or via tunneling services.
- **Container hardening:** Non-root UID `10001`, `--cap-drop=ALL`, `--security-opt=no-new-privileges:true`, `--network=none`, `--read-only` rootfs, bounded 32 MB `tmpfs`, no host mounts, no Docker socket.
- **Production blockers:** Ordinary containers share the host Linux kernel syscall surface and are not a multi-tenant security boundary; production multi-tenant deployment requires Firecracker/KVM microVMs, real user authentication, and rate-limited queuing.
