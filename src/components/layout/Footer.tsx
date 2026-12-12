import { Link } from 'react-router-dom'
import { KernelLabsLogo } from '../common/KernelLabsLogo'

export function Footer() {
  return (
    <footer className="border-t border-[var(--ka-border)] bg-[var(--ka-surface)] py-6">
      <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-4 px-4 text-xs text-[var(--ka-text-subtle)] sm:flex-row sm:items-center">
        <div className="flex items-center gap-2.5">
          <KernelLabsLogo className="h-5 w-5" />
          <span className="font-medium text-[var(--ka-text)]">KernelLabs</span>
          <span>•</span>
          <span>Systems Engineering Practice Environment</span>
        </div>
        <div className="flex items-center gap-5">
          <Link to="/problems" className="transition-colors hover:text-[var(--ka-text)]">
            Problems
          </Link>
          <Link to="/learn" className="transition-colors hover:text-[var(--ka-text)]">
            Learning Paths
          </Link>
          <Link to="/labs" className="transition-colors hover:text-[var(--ka-text)]">
            Labs
          </Link>
        </div>
      </div>
    </footer>
  )
}
