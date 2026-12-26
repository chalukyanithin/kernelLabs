import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { CodeEditorPane } from '../components/editor/CodeEditorPane'
import { getLessonProblemBySlug } from '../data/lessonProblems'
import { getProblemBySlug, PROBLEMS } from '../data/problems'
import { BottomDiagnosticsPane } from '../features/workspace/BottomDiagnosticsPane'
import { ProblemDescriptionPane } from '../features/workspace/ProblemDescriptionPane'
import { useAuth } from '../hooks/useAuth'
import { useProblemProgress } from '../hooks/useProblemProgress'
import { useWorkspacePreferences } from '../hooks/useWorkspacePreferences'
import { fetchProblemSubmissions, type SubmissionRecord } from '../services/authService'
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

export function WorkspacePage({
  overrideSlug,
  embedded = false,
}: {
  overrideSlug?: string
  embedded?: boolean
} = {}) {
  const { slug: paramSlug = '' } = useParams<{ slug: string }>()
  const slug = overrideSlug ?? paramSlug
  const problem = getProblemBySlug(slug) ?? getLessonProblemBySlug(slug)
  const problemSlug = problem?.slug ?? ''
  const { preferences, updatePreferences } = useWorkspacePreferences()
  const { getStatus, setStatus } = useProblemProgress()
  const auth = useAuth()

  const [fileContents, setFileContents] = useState<Record<string, string>>({})
  const [activeFilePath, setActiveFilePath] = useState<string>('')
  const [session, setSession] = useState<ExecutionSession | null>(null)
  const [lastOutcome, setLastOutcome] = useState<ExecutionOutcome | null>(null)
  const [submissions, setSubmissions] = useState<SubmissionRecord[]>([])
  const [isRunning, setIsRunning] = useState(false)
  const [mobileView, setMobileView] = useState<'problem' | 'editor' | 'diagnostics'>('problem')
  const [reconnectNonce, setReconnectNonce] = useState(0)

  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const rightColumnRef = useRef<HTMLDivElement | null>(null)
  const activeSlugRef = useRef<string>(problemSlug)
  const activeSessionIdRef = useRef<string | null>(null)
  const latestRequestIdRef = useRef<string | null>(null)
  const inFlightRef = useRef<boolean>(false)

  activeSlugRef.current = problemSlug

  // Initialize starter files + localStorage drafts only when problem slug changes
  useEffect(() => {
    const currentProblem = getProblemBySlug(problemSlug) ?? getLessonProblemBySlug(problemSlug)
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

    // Collapse file explorer by default for single-file problems
    updatePreferences({
      showFileExplorer: currentProblem.starterFiles.length > 1,
      ...(currentProblem.hasInteractiveVisualization === 'zombie-process-tree'
        ? { activeBottomTab: 'visualization', bottomCollapsed: false }
        : {}),
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [problemSlug])

  // Load past submissions when authenticated and problem changes
  useEffect(() => {
    if (!problemSlug || !auth.authenticated) {
      setSubmissions([])
      return
    }
    let active = true
    void fetchProblemSubmissions(problemSlug).then((list) => {
      if (active) setSubmissions(list)
    })
    return () => {
      active = false
    }
  }, [problemSlug, auth.authenticated])

  // Create & destroy ExecutionService session safely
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
  }, [problemSlug, reconnectNonce])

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

  const currentIdx = PROBLEMS.findIndex((p) => p.slug === problem.slug)
  const prevProblem = currentIdx > 0 ? PROBLEMS[currentIdx - 1] : null
  const nextProblem =
    currentIdx >= 0 && currentIdx < PROBLEMS.length - 1 ? PROBLEMS[currentIdx + 1] : null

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
      updatePreferences({ activeBottomTab: 'output', bottomCollapsed: false })
      setMobileView('diagnostics')
      return
    }

    if (mode === 'submit' && auth.configured && !auth.authenticated) {
      setLastOutcome({
        available: executionService.isAvailable,
        requestId: generateRequestId(),
        sessionId: session?.sessionId ?? 'auth-required',
        status: 'internal_error',
        message: 'Sign in with Google to submit solutions and record solved problems.',
        compilerStdout: '',
        compilerStderr: '',
        stdout: '',
        stderr: '',
        exitCode: null,
        durationMs: null,
        validationPassed: false,
      })
      updatePreferences({ activeLeftTab: 'submissions', activeBottomTab: 'output', bottomCollapsed: false })
      setMobileView('diagnostics')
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
      updatePreferences({ activeBottomTab: 'output', bottomCollapsed: false })
      setMobileView('diagnostics')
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

      if (
        activeSlugRef.current !== payload.problemSlug ||
        activeSessionIdRef.current !== payload.sessionId ||
        latestRequestIdRef.current !== requestId
      ) {
        return
      }

      setLastOutcome(outcome)
      updatePreferences({
        activeBottomTab: mode === 'submit' && outcome.checkResults?.length ? 'test-cases' : 'output',
        bottomCollapsed: false,
      })
      setMobileView('diagnostics')

      if (mode === 'submit' && outcome.available && outcome.validationPassed === true) {
        setStatus(problem.slug, 'completed')
      }
      if (mode === 'submit' && auth.authenticated) {
        void fetchProblemSubmissions(problem.slug).then((list) => {
          if (activeSlugRef.current === problem.slug) setSubmissions(list)
        })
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
      updatePreferences({ activeBottomTab: 'output', bottomCollapsed: false })
      setMobileView('diagnostics')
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
      updatePreferences({ bottomPaneRatio: ratio, bottomCollapsed: false })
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
      updatePreferences({
        bottomPaneRatio: Math.min(0.65, preferences.bottomPaneRatio + step),
        bottomCollapsed: false,
      })
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      updatePreferences({ bottomPaneRatio: Math.max(0.2, preferences.bottomPaneRatio - step) })
    }
  }

  const sessionStateLabel = session?.state ?? 'disconnected'
  const isAvailableProblem = problem.availability === 'available'
  const canExecute = executionService.isAvailable && isAvailableProblem
  const executionDisabledReason = !executionService.isAvailable
    ? 'Execution backend not connected in preview mode'
    : !isAvailableProblem
      ? 'This challenge is preview-only'
      : undefined

  return (
    <div
      className={
        preferences.isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[var(--ka-bg)]'
          : embedded
            ? 'flex h-[700px] min-h-[580px] flex-col overflow-hidden rounded border border-[var(--ka-border)] bg-[var(--ka-bg)]'
            : 'flex h-[calc(100vh-3rem)] flex-col bg-[var(--ka-bg)]'
      }
    >
      {/* Workspace Sub-header */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--ka-border)] bg-[var(--ka-surface)] px-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          {!embedded && (
            <>
              <Link
                to="/problems"
                className="inline-flex items-center gap-1 text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Problems</span>
              </Link>

              <div className="flex items-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)]">
                {prevProblem ? (
                  <Link
                    to={`/problems/${prevProblem.slug}`}
                    title={`Previous: #${prevProblem.id} ${prevProblem.title}`}
                    aria-label="Previous problem"
                    className="p-1 text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className="p-1 text-[var(--ka-text-subtle)] opacity-40">
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </span>
                )}
                {nextProblem ? (
                  <Link
                    to={`/problems/${nextProblem.slug}`}
                    title={`Next: #${nextProblem.id} ${nextProblem.title}`}
                    aria-label="Next problem"
                    className="border-l border-[var(--ka-border)] p-1 text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <span className="border-l border-[var(--ka-border)] p-1 text-[var(--ka-text-subtle)] opacity-40">
                    <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                )}
              </div>
            </>
          )}

          <span className="truncate font-medium text-[var(--ka-text)]">
            <span className="font-mono text-[var(--ka-text-subtle)]">#{problem.id}</span>{' '}
            {problem.title}
          </span>

          {isAvailableProblem ? (
            <span className="hidden items-center gap-1.5 text-xs text-[var(--ka-accent)] sm:inline-flex">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--ka-accent)]" />
              Runnable
            </span>
          ) : (
            <span className="hidden text-xs text-[var(--ka-text-subtle)] sm:inline">
              Preview
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span className="hidden font-mono text-[11px] text-[var(--ka-text-muted)] sm:inline">
            session: {sessionStateLabel}
          </span>
          {(sessionStateLabel === 'failed' || sessionStateLabel === 'expired') &&
            executionService.isAvailable && (
              <button
                type="button"
                onClick={() => setReconnectNonce((n) => n + 1)}
                className="text-xs font-medium text-[var(--ka-accent)] hover:underline"
              >
                Reconnect
              </button>
            )}

          <button
            type="button"
            onClick={() => updatePreferences({ bottomCollapsed: !preferences.bottomCollapsed })}
            title={preferences.bottomCollapsed ? 'Expand terminal panel' : 'Collapse terminal panel'}
            aria-label={
              preferences.bottomCollapsed ? 'Expand terminal panel' : 'Collapse terminal panel'
            }
            className="hidden items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2 py-1 text-xs text-[var(--ka-text-muted)] hover:text-[var(--ka-text)] lg:inline-flex"
          >
            {preferences.bottomCollapsed ? (
              <ChevronUp className="h-3.5 w-3.5" />
            ) : (
              <ChevronDown className="h-3.5 w-3.5" />
            )}
            <span>Panel</span>
          </button>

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

      {/* Mobile Tab Switcher (< lg) */}
      <div className="flex border-b border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] lg:hidden">
        {(
          [
            ['problem', 'Description'],
            ['editor', 'Editor'],
            ['diagnostics', 'Terminal / Output'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            onClick={() => setMobileView(key)}
            className={`flex-1 border-b-2 py-2 text-xs font-medium transition-colors ${
              mobileView === key
                ? 'border-[var(--ka-accent)] text-[var(--ka-text)]'
                : 'border-transparent text-[var(--ka-text-muted)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Main Split Workspace */}
      <div ref={workspaceRef} className="flex min-h-0 flex-1 flex-col overflow-hidden lg:flex-row">
        {/* Left Panel */}
        <div
          className={`${
            mobileView === 'problem' ? 'flex-1' : 'hidden'
          } min-h-0 lg:block lg:flex-none`}
        >
          <div className="h-full lg:hidden">
            <ProblemDescriptionPane
              problem={problem}
              activeTab={preferences.activeLeftTab}
              onTabChange={(tab) => updatePreferences({ activeLeftTab: tab })}
              isSolved={getStatus(problem.slug) === 'completed'}
              submissions={submissions}
              authConfigured={auth.configured}
              isAuthenticated={auth.authenticated}
              signInUrl={auth.signInUrl}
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
              isSolved={getStatus(problem.slug) === 'completed'}
              submissions={submissions}
              authConfigured={auth.configured}
              isAuthenticated={auth.authenticated}
              signInUrl={auth.signInUrl}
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
          className="hidden w-1.5 shrink-0 cursor-col-resize bg-[var(--ka-border)] transition-colors hover:bg-[var(--ka-accent)]/60 focus:bg-[var(--ka-accent)] focus:outline-none lg:block"
        />

        {/* Right Column: Editor + Bottom Panel */}
        <div
          ref={rightColumnRef}
          className={`${
            mobileView === 'problem' ? 'hidden' : 'flex'
          } min-w-0 flex-1 flex-col lg:flex`}
        >
          <div
            className={`${
              mobileView === 'editor' ? 'flex-1' : 'hidden'
            } min-h-0 lg:block lg:flex-1`}
          >
            <CodeEditorPane
              files={problem.starterFiles}
              activeFilePath={activeFilePath}
              fileContents={fileContents}
              showFileExplorer={preferences.showFileExplorer}
              isRunning={isRunning}
              canExecute={canExecute}
              executionDisabledReason={executionDisabledReason}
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

          {!preferences.bottomCollapsed && (
            <>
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
                className="hidden h-1.5 shrink-0 cursor-row-resize bg-[var(--ka-border)] transition-colors hover:bg-[var(--ka-accent)]/60 focus:bg-[var(--ka-accent)] focus:outline-none lg:block"
              />

              <div
                className={`${
                  mobileView === 'diagnostics' ? 'flex-1' : 'hidden'
                } min-h-0 border-t border-[var(--ka-border)] lg:block lg:h-[var(--ka-bottom-h)] lg:flex-none lg:shrink-0 lg:border-t-0`}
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
            </>
          )}
        </div>
      </div>
    </div>
  )
}
