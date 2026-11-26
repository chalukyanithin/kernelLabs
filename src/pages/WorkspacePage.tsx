import { ArrowLeft, Maximize2, Minimize2 } from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CodeEditorPane } from '../components/editor/CodeEditorPane'
import { getProblemBySlug } from '../data/problems'
import { BottomDiagnosticsPane } from '../features/workspace/BottomDiagnosticsPane'
import { ProblemDescriptionPane } from '../features/workspace/ProblemDescriptionPane'
import { useProblemProgress } from '../hooks/useProblemProgress'
import { useWorkspacePreferences } from '../hooks/useWorkspacePreferences'
import { executionService } from '../services/executionService'
import {
  clearProblemFiles,
  loadProblemFiles,
  saveProblemFiles,
} from '../services/storageService'
import type { ExecutionOutcome, ExecutionSession } from '../types/execution'

function generateRequestId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `req-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export function WorkspacePage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const problem = getProblemBySlug(slug)
  const problemSlug = problem?.slug ?? ''
  const { preferences, updatePreferences } = useWorkspacePreferences()
  const { setStatus } = useProblemProgress()

  const [fileContents, setFileContents] = useState<Record<string, string>>({})
  const [activeFilePath, setActiveFilePath] = useState<string>('')
  const [session, setSession] = useState<ExecutionSession | null>(null)
  const [lastOutcome, setLastOutcome] = useState<ExecutionOutcome | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const rightColumnRef = useRef<HTMLDivElement | null>(null)
  const activeSlugRef = useRef<string>(problemSlug)
  const activeSessionIdRef = useRef<string | null>(null)
  const latestRequestIdRef = useRef<string | null>(null)
  const inFlightRef = useRef<boolean>(false)

  activeSlugRef.current = problemSlug

  // Initialize starter files + localStorage drafts only when problem slug changes
  useEffect(() => {
    const currentProblem = getProblemBySlug(problemSlug)
    if (!currentProblem) return

    const saved = loadProblemFiles(currentProblem.slug)
    const initial: Record<string, string> = {}
    for (const file of currentProblem.starterFiles) {
      initial[file.path] = saved?.[file.path] ?? file.content
    }
    setFileContents(initial)
    setActiveFilePath(currentProblem.starterFiles[0]?.path ?? '')
    setLastOutcome(null)
    setIsRunning(false)
    inFlightRef.current = false
    latestRequestIdRef.current = null

    if (currentProblem.hasInteractiveVisualization === 'zombie-process-tree') {
      updatePreferences({ activeBottomTab: 'visualization' })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemSlug])

  // Create & destroy ExecutionService session safely without leaking on fast unmount/navigation
  useEffect(() => {
    if (!problemSlug) return

    let cancelled = false
    let createdSessionId = ''
    activeSessionIdRef.current = null
    setSession({
      sessionId: '',
      problemSlug,
      state: executionService.isAvailable ? 'connecting' : 'unavailable',
      environmentLabel: executionService.isAvailable
        ? 'Provisioning container...'
        : 'Not connected (Preview mode)',
      createdAt: new Date().toISOString(),
    })

    executionService
      .createSession(problemSlug)
      .then((created) => {
        if (cancelled || activeSlugRef.current !== problemSlug) {
          if (created.sessionId) {
            void executionService.destroySession(created.sessionId)
          }
          return
        }
        createdSessionId = created.sessionId
        activeSessionIdRef.current = created.sessionId
        setSession(created)
      })
      .catch((err: unknown) => {
        if (cancelled) return
        setSession({
          sessionId: '',
          problemSlug,
          state: 'failed',
          environmentLabel:
            err instanceof Error ? err.message : 'Failed to create execution session',
          createdAt: new Date().toISOString(),
        })
      })

    return () => {
      cancelled = true
      activeSessionIdRef.current = null
      setSession(null)
      if (createdSessionId) {
        void executionService.destroySession(createdSessionId)
      }
    }
  }, [problemSlug])

  if (!problem) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-3">
        <h1 className="text-lg font-semibold text-[var(--ka-text)]">Challenge not found</h1>
        <p className="text-xs text-[var(--ka-text-muted)]">
          No challenge matches slug <code className="font-mono">{slug}</code>.
        </p>
        <Link
          to="/problems"
          className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] px-3 py-1.5 text-xs text-[var(--ka-text)]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Problem Bank</span>
        </Link>
      </div>
    )
  }

  const handleChangeContent = (path: string, value: string) => {
    const next = { ...fileContents, [path]: value }
    setFileContents(next)
    saveProblemFiles(problem.slug, next)
    setStatus(problem.slug, 'in_progress')
  }

  const handleResetCode = () => {
    clearProblemFiles(problem.slug)
    const resetMap: Record<string, string> = {}
    for (const file of problem.starterFiles) {
      resetMap[file.path] = file.content
    }
    setFileContents(resetMap)
  }

  const executeAction = async (mode: 'run' | 'submit') => {
    if (inFlightRef.current) return

    if (!session || !session.sessionId || session.problemSlug !== problem.slug) {
      setLastOutcome({
        available: executionService.isAvailable,
        requestId: generateRequestId(),
        sessionId: '',
        status: 'internal_error',
        message: 'Execution session is not ready yet. Please wait for provisioning or reconnect.',
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: null,
      })
      updatePreferences({ activeBottomTab: 'output' })
      return
    }

    if (session.state === 'expired' || session.state === 'terminated' || session.state === 'failed') {
      setLastOutcome({
        available: executionService.isAvailable,
        requestId: generateRequestId(),
        sessionId: session.sessionId,
        status: 'internal_error',
        message: `Session is ${session.state}. Reload the workspace to provision a fresh container.`,
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: null,
      })
      updatePreferences({ activeBottomTab: 'output' })
      return
    }

    const requestId = generateRequestId()
    latestRequestIdRef.current = requestId
    inFlightRef.current = true
    setIsRunning(true)
    setSession((prev) => (prev ? { ...prev, state: 'running' } : prev))

    const payload = {
      requestId,
      sessionId: session.sessionId,
      problemSlug: problem.slug,
      entrypoint: problem.validationSpec.entrypoint,
      files: Object.entries(fileContents).map(([path, content]) => ({ path, content })),
    }

    try {
      const outcome =
        mode === 'run'
          ? await executionService.runSourceFiles(payload)
          : await executionService.submitSolution(payload)

      // Discard stale response if user navigated or started a newer request
      if (
        activeSlugRef.current !== payload.problemSlug ||
        activeSessionIdRef.current !== payload.sessionId ||
        latestRequestIdRef.current !== requestId
      ) {
        return
      }

      setLastOutcome(outcome)
      updatePreferences({ activeBottomTab: 'output' })

      if (mode === 'submit' && outcome.available && outcome.validationPassed === true) {
        setStatus(problem.slug, 'completed')
      }
    } catch (err: unknown) {
      if (
        activeSlugRef.current !== payload.problemSlug ||
        activeSessionIdRef.current !== payload.sessionId ||
        latestRequestIdRef.current !== requestId
      ) {
        return
      }
      setLastOutcome({
        available: executionService.isAvailable,
        requestId,
        sessionId: payload.sessionId,
        status: 'internal_error',
        message: err instanceof Error ? err.message : 'Unexpected execution error.',
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: null,
      })
      updatePreferences({ activeBottomTab: 'output' })
    } finally {
      if (latestRequestIdRef.current === requestId) {
        inFlightRef.current = false
        setIsRunning(false)
        setSession((prev) =>
          prev && prev.state === 'running'
            ? { ...prev, state: executionService.isAvailable ? 'ready' : 'unavailable' }
            : prev,
        )
      }
    }
  }

  const startHorizontalResize = (e: React.MouseEvent) => {
    e.preventDefault()
    const container = workspaceRef.current
    if (!container) return

    const onMouseMove = (moveEvent: MouseEvent) => {
      const rect = container.getBoundingClientRect()
      const ratio = Math.min(0.68, Math.max(0.25, (moveEvent.clientX - rect.left) / rect.width))
      updatePreferences({ leftPaneRatio: ratio })
    }

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  const handleHorizontalKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.05 : 0.02
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      updatePreferences({ leftPaneRatio: Math.max(0.25, preferences.leftPaneRatio - step) })
    } else if (e.key === 'ArrowRight') {
      e.preventDefault()
      updatePreferences({ leftPaneRatio: Math.min(0.68, preferences.leftPaneRatio + step) })
    }
  }

  const startVerticalResize = (e: React.MouseEvent) => {
    e.preventDefault()
    const container = rightColumnRef.current
    if (!container) return

    const onMouseMove = (moveEvent: MouseEvent) => {
      const rect = container.getBoundingClientRect()
      const bottomHeight = rect.bottom - moveEvent.clientY
      const ratio = Math.min(0.65, Math.max(0.2, bottomHeight / rect.height))
      updatePreferences({ bottomPaneRatio: ratio })
    }

    const onMouseUp = () => {
      window.removeEventListener('mousemove', onMouseMove)
      window.removeEventListener('mouseup', onMouseUp)
    }

    window.addEventListener('mousemove', onMouseMove)
    window.addEventListener('mouseup', onMouseUp)
  }

  const handleVerticalKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? 0.05 : 0.02
    if (e.key === 'ArrowUp') {
      e.preventDefault()
      updatePreferences({ bottomPaneRatio: Math.min(0.65, preferences.bottomPaneRatio + step) })
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      updatePreferences({ bottomPaneRatio: Math.max(0.2, preferences.bottomPaneRatio - step) })
    }
  }

  const sessionStateLabel = session?.state ?? 'disconnected'
  const isAvailableProblem = problem.availability === 'available'

  return (
    <div
      className={
        preferences.isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[var(--ka-bg)]'
          : 'flex h-[calc(100vh-3rem)] flex-col bg-[var(--ka-bg)]'
      }
    >
      {/* Workspace Sub-header */}
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-[var(--ka-border)] bg-[var(--ka-surface)] px-3 text-xs">
        <div className="flex items-center gap-2.5">
          <Link
            to="/problems"
            className="inline-flex items-center gap-1 text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Problems</span>
          </Link>
          <span className="text-[var(--ka-border-strong)]">/</span>
          <span className="font-mono text-[var(--ka-text)]">
            #{problem.id} {problem.title}
          </span>
          {isAvailableProblem ? (
            <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[10px] text-emerald-500">
              Available
            </span>
          ) : (
            <span className="rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ka-text-subtle)]">
              Preview Only
            </span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2 py-0.5 font-mono text-[10px] text-[var(--ka-text-muted)] sm:inline">
            session: {sessionStateLabel}
          </span>
          <button
            type="button"
            onClick={() => updatePreferences({ isFullscreen: !preferences.isFullscreen })}
            title={preferences.isFullscreen ? 'Exit fullscreen' : 'Fullscreen workspace'}
            aria-label={preferences.isFullscreen ? 'Exit fullscreen' : 'Fullscreen workspace'}
            className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2 py-1 text-xs text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
          >
            {preferences.isFullscreen ? (
              <Minimize2 className="h-3.5 w-3.5" />
            ) : (
              <Maximize2 className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div
        ref={workspaceRef}
        className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden"
      >
        {/* Left Panel */}
        <div className="min-h-[380px] border-b border-[var(--ka-border)] lg:min-h-0 lg:border-b-0">
          <div className="h-full lg:hidden">
            <ProblemDescriptionPane
              problem={problem}
              activeTab={preferences.activeLeftTab}
              onTabChange={(tab) => updatePreferences({ activeLeftTab: tab })}
            />
          </div>
          <div
            className="hidden h-full lg:block"
            style={{ width: `${Math.round(preferences.leftPaneRatio * 100)}vw` }}
          >
            <ProblemDescriptionPane
              problem={problem}
              activeTab={preferences.activeLeftTab}
              onTabChange={(tab) => updatePreferences({ activeLeftTab: tab })}
            />
          </div>
        </div>

        {/* Horizontal Resizer (Desktop + Keyboard Accessible) */}
        <div
          role="separator"
          tabIndex={0}
          aria-orientation="vertical"
          aria-label="Resize description and editor panels"
          aria-valuenow={Math.round(preferences.leftPaneRatio * 100)}
          aria-valuemin={25}
          aria-valuemax={68}
          onMouseDown={startHorizontalResize}
          onKeyDown={handleHorizontalKeyDown}
          className="hidden w-1.5 shrink-0 cursor-col-resize bg-[var(--ka-border)] transition-colors hover:bg-emerald-500/60 focus:bg-emerald-500 focus:outline-none lg:block"
        />

        {/* Right Column: Editor + Bottom Panel */}
        <div ref={rightColumnRef} className="flex min-w-0 flex-1 flex-col">
          <div className="min-h-[340px] flex-1 lg:min-h-0">
            <CodeEditorPane
              files={problem.starterFiles}
              activeFilePath={activeFilePath}
              fileContents={fileContents}
              showFileExplorer={preferences.showFileExplorer}
              isRunning={isRunning}
              onToggleFileExplorer={() =>
                updatePreferences({ showFileExplorer: !preferences.showFileExplorer })
              }
              onSelectFile={setActiveFilePath}
              onChangeContent={handleChangeContent}
              onResetCode={handleResetCode}
              onRun={() => void executeAction('run')}
              onSubmit={() => void executeAction('submit')}
            />
          </div>

          {/* Vertical Resizer (Desktop + Keyboard Accessible) */}
          <div
            role="separator"
            tabIndex={0}
            aria-orientation="horizontal"
            aria-label="Resize editor and diagnostics panels"
            aria-valuenow={Math.round(preferences.bottomPaneRatio * 100)}
            aria-valuemin={20}
            aria-valuemax={65}
            onMouseDown={startVerticalResize}
            onKeyDown={handleVerticalKeyDown}
            className="hidden h-1.5 shrink-0 cursor-row-resize bg-[var(--ka-border)] transition-colors hover:bg-emerald-500/60 focus:bg-emerald-500 focus:outline-none lg:block"
          />

          <div
            className="h-[320px] shrink-0 border-t border-[var(--ka-border)] lg:h-[var(--ka-bottom-h)] lg:border-t-0"
            style={
              {
                '--ka-bottom-h': `${Math.round(preferences.bottomPaneRatio * 100)}%`,
              } as React.CSSProperties
            }
          >
            <BottomDiagnosticsPane
              problem={problem}
              activeTab={preferences.activeBottomTab}
              onTabChange={(tab) => updatePreferences({ activeBottomTab: tab })}
              lastOutcome={lastOutcome}
              session={session}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
