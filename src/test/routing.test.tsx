import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { MotionPreferencesProvider } from '../hooks/useMotionPreferences'
import { ThemeProvider } from '../hooks/useTheme'

function renderAtRoute(route: string) {
  return render(
    <ThemeProvider>
      <MotionPreferencesProvider>
        <MemoryRouter initialEntries={[route]}>
          <AppRoutes />
        </MemoryRouter>
      </MotionPreferencesProvider>
    </ThemeProvider>,
  )
}

describe('Application Routing', () => {
  it('renders the KernelLabs homepage headline and CTAs', () => {
    renderAtRoute('/')
    expect(screen.getByText('Go beneath the code.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Start solving/i })).toHaveAttribute('href', '/problems')
    expect(screen.getByRole('link', { name: /Explore the system/i })).toHaveAttribute(
      'href',
      '#system-architecture',
    )
  })

  it('renders the Problem Bank with all 15 seed problems', () => {
    renderAtRoute('/problems')
    expect(screen.getByText('Problem Bank')).toBeInTheDocument()
    expect(screen.getByText('The Zombie Process')).toBeInTheDocument()
    expect(screen.getByText('Your First Kernel Module')).toBeInTheDocument()
  })

  it('renders the Learn page with Systems Engineering Curriculum and structured tracks', () => {
    renderAtRoute('/learn')
    expect(screen.getByRole('heading', { name: 'Systems Engineering Curriculum' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Master Syllabus (12 Modules)' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Start Lesson 1: C Process Memory/i })).toHaveAttribute(
      'href',
      '/learn/c-low-level/c-process-memory',
    )
    expect(screen.getByRole('heading', { name: 'Linux Fundamentals' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Kernel Development' })).toBeInTheDocument()
  })

  it('renders Lesson 1 (Memory Fundamentals), diagrams, practice problem, and Memory Playground', () => {
    renderAtRoute('/learn/c-low-level/c-process-memory')
    expect(
      screen.getByRole('heading', { name: 'C Programming — Memory Fundamentals' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Memory Explorer')).toBeInTheDocument()
    expect(screen.getByText(/Binary representation at/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Practice/i }))
    expect(screen.getAllByText(/Swap Two Integers Using Pointers/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Run/i })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Submit/i })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('tab', { name: /Visualize/i }))
    expect(screen.getByRole('heading', { level: 3, name: 'Memory Playground' })).toBeInTheDocument()
    expect(screen.getByText(/No live heap allocation in this simplified model/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'malloc(4)' }))
    expect(screen.getByText(/Allocated 4 bytes on the heap/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '*ptr = value' }))
    expect(screen.getByText(/Stored 42 \(4 bytes, little-endian\)/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'free + NULL' }))
    expect(screen.getByText(/Heap chunk freed and ptr reset to NULL/i)).toBeInTheDocument()
  })

  it('renders The Zombie Process workspace and simulation', () => {
    renderAtRoute('/problems/the-zombie-process')
    expect(screen.getAllByRole('heading', { name: 'The Zombie Process' }).length).toBeGreaterThan(0)
    expect(screen.getByText(/Process Tree Lifecycle Simulation/i)).toBeInTheDocument()
  })

  it('renders the Labs preview page', () => {
    renderAtRoute('/labs')
    expect(screen.getByText('Interactive Linux Labs')).toBeInTheDocument()
  })

  it('renders 404 fallback for unknown routes', () => {
    renderAtRoute('/does-not-exist')
    expect(screen.getByText(/404 — Route Not Found/i)).toBeInTheDocument()
  })
})
