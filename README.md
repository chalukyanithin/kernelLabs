# KernelArena

**Master Linux. Engineer the System.**

KernelArena is a LeetCode-inspired practice platform for Linux internals, operating systems, low-level programming, and systems engineering challenges.

> **Iteration 1 Scope:** This release delivers the complete frontend application, problem dataset, interactive workspace, and architectural `ExecutionService` boundary. Live Linux container/microVM execution, authentication, and cloud grading are intentionally deferred to the next iteration and are clearly labeled in the UI.

## Architecture

```text
src/
  components/
    common/           # Badges, MarkdownBlock
    editor/           # Monaco Editor pane with file explorer and toolbar
    layout/           # Navbar, Footer, AppLayout
    problems/         # ProblemFiltersBar, ProblemTable
    terminal/         # xterm.js PreviewTerminal (explicitly non-connected)
    visualizations/   # Interactive ZombieProcessTreeSim
  data/
    problems/         # 15 typed seed problems (part1, part2, part3, index)
    learningPaths.ts  # 6 structured learning tracks
  features/
    workspace/        # ProblemDescriptionPane, BottomDiagnosticsPane
  hooks/              # useTheme, useProblemProgress, useWorkspacePreferences
  pages/              # HomePage, ProblemsPage, WorkspacePage, LearnPage, LabsPage
  services/           # ExecutionService interface, UnavailableExecutionService, storageService
  types/              # Strict TypeScript domain models
  utils/              # Pure filtering & sorting utilities
  test/               # Vitest unit and routing tests
```

### Design Principles
- **Separation of Concerns:** Problem definitions, learning tracks, storage persistence, and execution adapters live outside React UI components.
- **Explicit Execution Boundary:** `src/services/executionService.ts` exposes an `ExecutionService` interface (`createSession`, `sendTerminalInput`, `onTerminalOutput`, `runSourceFiles`, `submitSolution`, `destroySession`). Iteration 1 binds `UnavailableExecutionService` so Run/Submit and Terminal never fabricate execution results.
- **Local Persistence:** Editor drafts, workspace split ratios, active tabs, and theme preferences persist in `localStorage`.

## Implemented Features (Iteration 1)

- **Homepage:** Engineering-focused hero, workspace preview, featured challenges, 12 Linux engineering categories, and workflow overview.
- **Problem Bank (`/problems`):** Searchable, filterable (category, difficulty, challenge type, local status), sortable table with 15 seed Linux/OS/kernel problems.
- **Problem-Solving Workspace (`/problems/:slug`):**
  - Resizable horizontal and vertical split panes + fullscreen mode
  - Multi-file Monaco Editor with language indicator, read-only file badges, and Reset
  - Description, progressive Hints, and Solution tabs
  - Bottom diagnostics panel: xterm.js Preview Terminal, Output, Test Cases, and Visualization tabs
- **Featured Challenge — The Zombie Process (`/problems/the-zombie-process`):**
  - C starter code demonstrating an unreaped `fork()` child
  - Interactive **Process Tree Lifecycle Simulation** with step, play, pause, and reset controls and simulated `ps` output
- **Learning Paths (`/learn`):** 6 structured tracks (*Linux Fundamentals*, *Systems Programming*, *Operating System Internals*, *Kernel Development*, *Performance Engineering*, *Embedded Linux*).
- **Theme Support:** Dark charcoal mode by default with optional light mode toggle.

## Installation & Development

Prerequisites: Node.js 20+ and npm.

```bash
npm install
npm run dev
```

### Available Commands

```bash
npm run dev       # Start Vite development server
npm run test      # Run Vitest unit & routing tests
npm run build     # Type-check (tsc -b) and build production bundle
npm run preview   # Preview production build locally
```

## Deployment (Vercel / Netlify)

Both `vercel.json` and `netlify.toml` are included with SPA route rewrites so deep links such as `/problems/the-zombie-process` resolve to `index.html`.

- **Vercel:** Connect the repository (or run `npx vercel`), framework preset **Vite**, build command `npm run build`, output directory `dist`.
- **Netlify:** Connect the repository (or run `npx netlify deploy --prod`), build command `npm run build`, publish directory `dist`.

## Known Limitations

- Code execution (`Run` / `Submit`) and the xterm.js terminal are preview interfaces only; no live Linux container or microVM backend is attached yet.
- Problem completion status and code drafts are stored locally in `localStorage`; `Sign In` is labeled as a future feature.

## Future Execution-Engine Integration Plan

1. Implement a `RemoteExecutionService` class conforming to `ExecutionService` in `src/services/`.
2. Connect `createSession` / `sendTerminalInput` / `onTerminalOutput` to a WebSocket PTY gateway backed by ephemeral rootless containers (user-space problems) or Firecracker/KVM microVMs (kernel module & eBPF problems).
3. Stream compiler (`gcc`, `Kbuild`), `strace`, `valgrind`, and `/proc` validation checks back as structured `ExecutionOutcome` payloads into the existing `Output` and `Test Cases` panels.
