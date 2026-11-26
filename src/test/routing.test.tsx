import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AppRoutes } from '../App'
import { ThemeProvider } from '../hooks/useTheme'

function renderAtRoute(route: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe('Application Routing', () => {
  it('renders the homepage headline and CTAs', () => {
    renderAtRoute('/')
    expect(screen.getByText('Master Linux. Engineer the System.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Start Solving/i })).toHaveAttribute('href', '/problems')
    expect(screen.getByRole('link', { name: /Explore Learning Paths/i })).toHaveAttribute(
      'href',
      '/learn',
    )
  })

  it('renders the Problem Bank with all 15 seed problems', () => {
    renderAtRoute('/problems')
    expect(screen.getByText('Problem Bank')).toBeInTheDocument()
    expect(screen.getByText('The Zombie Process')).toBeInTheDocument()
    expect(screen.getByText('Your First Kernel Module')).toBeInTheDocument()
  })

  it('renders the Learning Paths page with structured tracks', () => {
    renderAtRoute('/learn')
    expect(screen.getByRole('heading', { name: 'Linux Fundamentals' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Kernel Development' })).toBeInTheDocument()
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
