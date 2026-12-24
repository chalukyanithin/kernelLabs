import { LogOut, Menu, Moon, Search, Sun, X } from 'lucide-react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'
import { useTheme } from '../../hooks/useTheme'
import { CommandPalette } from '../common/CommandPalette'
import { KernelLabsLogo } from '../common/KernelLabsLogo'

export function Navbar() {
  const { theme, toggleTheme } = useTheme()
  const { shouldAnimate } = useMotionPreferences()
  const auth = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((open) => !open)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const navItems = [
    { to: '/problems', label: 'Problems' },
    { to: '/learn', label: 'Learn' },
    { to: '/labs', label: 'Labs' },
  ]

  return (
    <>
      <header className="sticky top-0 z-40 border-b border-[var(--ka-border)] bg-[var(--ka-surface)]/95 backdrop-blur-sm">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-4 px-4">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2.5 text-sm font-semibold tracking-tight text-[var(--ka-text)]"
            >
              <KernelLabsLogo className="h-6 w-6" />
              <span>KernelLabs</span>
            </Link>

            <nav className="hidden items-center gap-1 md:flex" aria-label="Primary navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  className={({ isActive }) =>
                    `relative px-2.5 py-1.5 text-sm font-medium transition-colors ${
                      isActive
                        ? 'text-[var(--ka-text)]'
                        : 'text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span>{item.label}</span>
                      {isActive &&
                        (shouldAnimate ? (
                          <motion.span
                            layoutId="navbar-active-indicator"
                            className="absolute inset-x-2 -bottom-[11px] h-[2px] bg-[var(--ka-accent)]"
                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                          />
                        ) : (
                          <span className="absolute inset-x-2 -bottom-[11px] h-[2px] bg-[var(--ka-accent)]" />
                        ))}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </div>

          <div className="hidden items-center gap-2 md:flex">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="inline-flex h-8 w-56 items-center justify-between rounded-md border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 text-xs text-[var(--ka-text-subtle)] transition-colors hover:border-[var(--ka-border-strong)] hover:text-[var(--ka-text-muted)]"
            >
              <span className="inline-flex items-center gap-2">
                <Search className="h-3.5 w-3.5" />
                <span>Search challenges...</span>
              </span>
              <span className="font-mono text-[11px] text-[var(--ka-text-subtle)]">⌘K</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              className="flex h-8 w-8 items-center justify-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-text-muted)] transition-colors hover:border-[var(--ka-border-strong)] hover:text-[var(--ka-text)]"
            >
              {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            </button>

            {auth.configured &&
              (auth.authenticated && auth.user ? (
                <div className="flex items-center gap-2 pl-1">
                  <span className="max-w-[140px] truncate text-xs font-medium text-[var(--ka-text-muted)]">
                    {auth.user.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => void auth.signOut()}
                    aria-label="Sign out"
                    title="Sign out"
                    className="flex h-8 items-center gap-1.5 rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-2.5 text-xs text-[var(--ka-text-muted)] transition-colors hover:border-[var(--ka-border-strong)] hover:text-[var(--ka-text)]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sign out</span>
                  </button>
                </div>
              ) : (
                auth.signInUrl && (
                  <a
                    href={auth.signInUrl}
                    className="inline-flex h-8 items-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-3 text-xs font-medium text-[var(--ka-text)] transition-colors hover:border-[var(--ka-accent)] hover:text-[var(--ka-accent-hi)]"
                  >
                    Sign in
                  </a>
                )
              ))}
          </div>

          <div className="flex items-center gap-2 md:hidden">
            <button
              type="button"
              onClick={() => setPaletteOpen(true)}
              aria-label="Open command palette"
              className="flex h-8 w-8 items-center justify-center rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] text-[var(--ka-text-muted)]"
            >
              <Search className="h-3.5 w-3.5" />
            </button>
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
            <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
              {navItems.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `rounded px-2.5 py-1.5 text-sm font-medium ${
                      isActive
                        ? 'bg-[var(--ka-surface-elevated)] text-[var(--ka-text)]'
                        : 'text-[var(--ka-text-muted)]'
                    }`
                  }
                >
                  {item.label}
                </NavLink>
              ))}
            </nav>
          </div>
        )}
      </header>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </>
  )
}
