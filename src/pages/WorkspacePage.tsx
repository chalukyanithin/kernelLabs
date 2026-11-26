import { ArrowLeft, Maximize2, Minimize2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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

export function WorkspacePage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const problem = getProblemBySlug(slug)
  const { preferences, updatePreferences } = useWorkspacePreferences()
  const { setStatus } = useProblemProgress()

  const [fileContents, setFileContents] = useState<Record<string, string>>({})
  const [activeFilePath, setActiveFilePath] = useState<string>('')
  const [session, setSession] = useState<ExecutionSession | null>(null)
  const [lastOutcome, setLastOutcome] = useState<ExecutionOutcome | null>(null)
  const [isRunning, setIsRunning] = useState(false)

  const workspaceRef = useRef<HTMLDivElement | null>(null)
  const rightColumnRef = useRef<HTMLDivElement | null>(null)

  // Initialize starter files + localStorage drafts
  useEffect(() => {
    if (!problem) return
    const saved = loadProblemFiles(problem.slug)
    const initial: Record<string, string> = {}
    for (const file of problem.starterFiles) {
      initial[file.path] = saved?.[file.path] ?? file.content
    }
    setFileContents(initial)
    setActiveFilePath(problem.starterFiles[0]?.path ?? '')
    setLastOutcome(null)

    if (problem.hasInteractiveVisualization === 'zombie-process-tree') {
      updatePreferences({ activeBottomTab: 'visualization' })
    }
  }, [problem, updatePreferences])

  // Create & destroy ExecutionService session
  useEffect(() => {
    if (!problem) return
    let mounted = true
    let activeSessionId = ''

    executionService.createSession(problem.slug).then((created) => {
      if (mounted) {
        activeSessionId = created.sessionId
        setSession(created)
      }
    })

    return () => {
      mounted = false
      if (activeSessionId) {
        void executionService.destroySession(activeSessionId)
      }
    }
  }, [problem])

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

  const handleRun = async () => {
    setIsRunning(true)
    try {
      const outcome = await executionService.runSourceFiles({
        sessionId: session?.sessionId ?? `preview-${problem.slug}`,
        problemSlug: problem.slug,
        entrypoint: problem.validationSpec.entrypoint,
        files: Object.entries(fileContents).map(([path, content]) => ({ path, content })),
      })
      setLastOutcome(outcome)
      updatePreferences({ activeBottomTab: 'output' })
    } finally {
      setIsRunning(false)
    }
  }

  const handleSubmit = async () => {
    setIsRunning(true)
    try {
      const outcome = await executionService.submitSolution({
        sessionId: session?.sessionId ?? `preview-${problem.slug}`,
        problemSlug: problem.slug,
        entrypoint: problem.validationSpec.entrypoint,
        files: Object.entries(fileContents).map(([path, content]) => ({ path, content })),
      })
      setLastOutcome(outcome)
      updatePreferences({ activeBottomTab: 'output' })
    } finally {
      setIsRunning(false)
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
        <div className="flex items-center gap-3">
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
        </div>

        <div className="flex items-center gap-2">
          <span className="hidden font-mono text-[11px] text-[var(--ka-text-subtle)] sm:inline">
            {executionService.providerName}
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
        <div
          style={{ width: undefined }}
          className="min-h-[380px] border-b border-[var(--ka-border)] lg:min-h-0 lg:border-b-0"
        >
          <div
            className="h-full lg:hidden"
          >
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

        {/* Horizontal Resizer (Desktop) */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize description and editor panels"
          onMouseDown={startHorizontalResize}
          className="hidden w-1.5 shrink-0 cursor-col-resize bg-[var(--ka-border)] transition-colors hover:bg-emerald-500/60 lg:block"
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
              onRun={handleRun}
              onSubmit={handleSubmit}
            />
          </div>

          {/* Vertical Resizer (Desktop) */}
          <div
            role="separator"
            aria-orientation="horizontal"
            aria-label="Resize editor and diagnostics panels"
            onMouseDown={startVerticalResize}
            className="hidden h-1.5 shrink-0 cursor-row-resize bg-[var(--ka-border)] transition-colors hover:bg-emerald-500/60 lg:block"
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
              environmentLabel={session?.environmentLabel ?? 'Not connected (Preview mode)'}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
