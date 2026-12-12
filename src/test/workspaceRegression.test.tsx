import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ThemeProvider } from '../hooks/useTheme'
import { WorkspacePage } from '../pages/WorkspacePage'
import { executionService } from '../services/executionService'
import type { ExecutionOutcome, ExecutionSession } from '../types/execution'

function NavHelper({ to }: { to: string }) {
  const navigate = useNavigate()
  return (
    <button type="button" onClick={() => navigate(to)}>
      Navigate Next
    </button>
  )
}

describe('WorkspacePage Iteration 2 Regressions', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    window.localStorage.clear()
  })

  it('destroys late-resolved session if workspace unmounts before createSession completes', async () => {
    let resolveSession!: (s: ExecutionSession) => void
    const pendingSession = new Promise<ExecutionSession>((res) => {
      resolveSession = res
    })

    vi.spyOn(executionService, 'createSession').mockReturnValueOnce(pendingSession)
    const destroySpy = vi.spyOn(executionService, 'destroySession').mockResolvedValue()

    const { unmount } = render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/problems/your-first-system-call']}>
          <Routes>
            <Route path="/problems/:slug" element={<WorkspacePage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    )

    // Unmount before createSession resolves
    unmount()

    await act(async () => {
      resolveSession({
        sessionId: 'late-session-123',
        problemSlug: 'your-first-system-call',
        state: 'ready',
        environmentLabel: 'test-env',
        createdAt: new Date().toISOString(),
      })
    })

    await waitFor(() => {
      expect(destroySpy).toHaveBeenCalledWith('late-session-123')
    })
  })

  it('discards stale execution response after navigating to another problem and prevents duplicate runs', async () => {
    vi.spyOn(executionService, 'createSession').mockImplementation(async (slug) => ({
      sessionId: `sess-${slug}`,
      problemSlug: slug,
      state: 'ready',
      environmentLabel: 'test-env',
      createdAt: new Date().toISOString(),
    }))
    vi.spyOn(executionService, 'destroySession').mockResolvedValue()

    let resolveRun!: (o: ExecutionOutcome) => void
    const runSpy = vi.spyOn(executionService, 'runSourceFiles').mockImplementation(
      () =>
        new Promise<ExecutionOutcome>((res) => {
          resolveRun = res
        }),
    )

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/problems/your-first-system-call']}>
          <NavHelper to="/problems/create-a-child-process" />
          <Routes>
            <Route path="/problems/:slug" element={<WorkspacePage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    )

    await waitFor(() => {
      expect(screen.getByText(/session: ready/i)).toBeInTheDocument()
    })

    const runBtn = screen.getByRole('button', { name: /^Run$/i })
    fireEvent.click(runBtn)
    fireEvent.click(runBtn) // Duplicate click while in-flight
    expect(runSpy).toHaveBeenCalledTimes(1)

    // Navigate to a different problem while request is still in-flight
    fireEvent.click(screen.getByRole('button', { name: 'Navigate Next' }))

    await waitFor(() => {
      expect(screen.getAllByText(/Create a Child Process/i).length).toBeGreaterThan(0)
    })

    await act(async () => {
      resolveRun({
        available: true,
        requestId: 'req-stale',
        sessionId: 'sess-your-first-system-call',
        status: 'completed',
        message: 'STALE_SHOULD_NOT_APPEAR',
        compilerStdout: '',
        compilerStderr: '',
        stdout: 'PID=999',
        stderr: '',
        exitCode: 0,
        durationMs: 12,
      })
    })

    expect(screen.queryByText('STALE_SHOULD_NOT_APPEAR')).not.toBeInTheDocument()
  }, 15000)

  it('supports keyboard-accessible workspace resizing on separators', async () => {
    vi.spyOn(executionService, 'createSession').mockResolvedValue({
      sessionId: 'sess-kbd',
      problemSlug: 'your-first-system-call',
      state: 'unavailable',
      environmentLabel: 'preview',
      createdAt: new Date().toISOString(),
    })

    render(
      <ThemeProvider>
        <MemoryRouter initialEntries={['/problems/your-first-system-call']}>
          <Routes>
            <Route path="/problems/:slug" element={<WorkspacePage />} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>,
    )

    const separator = screen.getByRole('separator', {
      name: /Resize description and editor panels/i,
    })
    const initialVal = Number(separator.getAttribute('aria-valuenow'))
    fireEvent.keyDown(separator, { key: 'ArrowRight' })
    const updatedVal = Number(separator.getAttribute('aria-valuenow'))
    expect(updatedVal).toBeGreaterThan(initialVal)
  })
})
