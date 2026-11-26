import { Search, Sun, Moon, Terminal, Menu, X } from 'lucide-react'
import { useState, type FormEvent } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { useTheme } from '../../hooks/useTheme'
import { FutureBadge } from '../common/Badges'

export function Navbar() {
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const [searchQuery, setSearchQuery] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [signInNoticeOpen, setSignInNoticeOpen] = useState(false)

  const handleSearch = (e: FormEvent) => {
    e.preventDefault()
    const trimmed = searchQuery.trim()
    navigate(trimmed ? `/problems?q=${encodeURIComponent(trimmed)}` : '/problems')
    setMobileMenuOpen(false)
  }

  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `px-2.5 py-1.5 text-sm font-medium rounded transition-colors ${
      isActive
        ? 'text-[var(--ka-text)] bg-[var(--ka-surface-elevated)]'
        : 'text-[var(--ka-text-muted)] hover:text-[var(--ka-text)] hover:bg-[var(--ka-surface-elevated)]/60'
    }`

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--ka-border)] bg-[var(--ka-surface)]">
      <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-6">
          <Link
            to="/"
            className="flex items-center gap-2 text-sm font-semibold tracking-tight text-[var(--ka-text)]"
          >
            <span className="flex h-6 w-6 items-center justify-center rounded border border-emerald-500/40 bg-emerald-500/10 text-emerald-500">
              <Terminal className="h-3.5 w-3.5" />
            </span>
            <span className="font-mono">KernelArena</span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
            <NavLink to="/problems" className={navLinkClass}>
              Problems
            </NavLink>
            <NavLink to="/learn" className={navLinkClass}>
              Learn
            </NavLink>
            <NavLink to="/labs" className={navLinkClass}>
              <span className="inline-flex items-center gap-1.5">
                Labs
                <FutureBadge label="Preview" />
              </span>
            </NavLink>
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          <form onSubmit={handleSearch} className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--ka-text-subtle)]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search challenges..."
              aria-label="Search challenges"
              className="h-8 w-56 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] pl-8 pr-3 text-xs text-[var(--ka-text)] placeholder:text-[var(--ka-text-subtle)] focus:border-emerald-500 focus:outline-none"
            />
          </form>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex h-8 w-8 items-center justify-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-text-muted)] transition-colors hover:border-[var(--ka-border-strong)] hover:text-[var(--ka-text)]"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setSignInNoticeOpen((v) => !v)}
              className="inline-flex h-8 items-center gap-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-2.5 text-xs font-medium text-[var(--ka-text-muted)] transition-colors hover:border-[var(--ka-border-strong)] hover:text-[var(--ka-text)]"
            >
              <span>Sign In</span>
              <FutureBadge label="Soon" />
            </button>

            {signInNoticeOpen && (
              <div
                role="dialog"
                aria-label="Authentication roadmap notice"
                className="absolute right-0 top-10 w-64 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] p-3 text-xs shadow-lg"
              >
                <p className="font-medium text-[var(--ka-text)]">Accounts not enabled yet</p>
                <p className="mt-1 text-[var(--ka-text-muted)]">
                  Authentication and cloud progress sync are planned for a future iteration. Your
                  code drafts and preferences are currently saved locally in your browser.
                </p>
                <button
                  type="button"
                  onClick={() => setSignInNoticeOpen(false)}
                  className="mt-2 font-mono text-[11px] text-emerald-500 hover:underline"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 md:hidden">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
            className="flex h-8 w-8 items-center justify-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-text-muted)]"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="flex h-8 w-8 items-center justify-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-text-muted)]"
          >
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="border-t border-[var(--ka-border)] bg-[var(--ka-surface)] px-4 py-3 md:hidden">
          <form onSubmit={handleSearch} className="mb-3">
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search challenges..."
              aria-label="Search challenges"
              className="h-8 w-full rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-3 text-xs text-[var(--ka-text)] placeholder:text-[var(--ka-text-subtle)] focus:border-emerald-500 focus:outline-none"
            />
          </form>
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            <NavLink to="/problems" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              Problems
            </NavLink>
            <NavLink to="/learn" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              Learn
            </NavLink>
            <NavLink to="/labs" onClick={() => setMobileMenuOpen(false)} className={navLinkClass}>
              Labs (Preview)
            </NavLink>
          </nav>
        </div>
      )}
    </header>
  )
}
