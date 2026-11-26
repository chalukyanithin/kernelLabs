import { Link } from 'react-router-dom'

export function Footer() {
  return (
    <footer className="border-t border-[var(--ka-border)] bg-[var(--ka-surface)] py-5">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-3 px-4 text-xs text-[var(--ka-text-subtle)] sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <span className="font-mono font-medium text-[var(--ka-text-muted)]">KernelArena</span>
          <span>•</span>
          <span>Frontend Architecture Preview (Iteration 1)</span>
        </div>
        <div className="flex items-center gap-4">
          <Link to="/problems" className="hover:text-[var(--ka-text)]">
            Problems
          </Link>
          <Link to="/learn" className="hover:text-[var(--ka-text)]">
            Learning Paths
          </Link>
          <Link to="/labs" className="hover:text-[var(--ka-text)]">
            Labs
          </Link>
        </div>
      </div>
    </footer>
  )
}
