import { ArrowRight, BookOpen, Command, FileCode2, Moon, Search, Sparkles, Sun } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { LEARNING_PATHS } from '../../data/learningPaths'
import { PROBLEMS } from '../../data/problems'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'
import { useTheme } from '../../hooks/useTheme'

interface CommandItem {
  id: string
  group: 'Problems' | 'Learning Paths' | 'Actions'
  title: string
  subtitle: string
  onSelect: () => void
}

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { theme, toggleTheme } = useTheme()
  const { animationsEnabled, toggleAnimations } = useMotionPreferences()
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)

  const items = useMemo<CommandItem[]>(() => {
    const problemItems: CommandItem[] = PROBLEMS.map((p) => ({
      id: `problem-${p.slug}`,
      group: 'Problems',
      title: `#${p.id} ${p.title}`,
      subtitle: `${p.category} • ${p.difficulty} • ${p.availability === 'available' ? 'Runnable' : 'Preview'}`,
      onSelect: () => navigate(`/problems/${p.slug}`),
    }))

    const pathItems: CommandItem[] = LEARNING_PATHS.map((track) => ({
      id: `track-${track.slug}`,
      group: 'Learning Paths',
      title: track.title,
      subtitle: `${track.level} • ~${track.estimatedHours}h`,
      onSelect: () => navigate('/learn'),
    }))

    const actionItems: CommandItem[] = [
      {
        id: 'action-theme',
        group: 'Actions',
        title: `Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`,
        subtitle: 'Appearance preference',
        onSelect: () => toggleTheme(),
      },
      {
        id: 'action-motion',
        group: 'Actions',
        title: `${animationsEnabled ? 'Disable' : 'Enable'} interface animations`,
        subtitle: 'Motion & 3D packet preference',
        onSelect: () => toggleAnimations(),
      },
      {
        id: 'action-labs',
        group: 'Actions',
        title: 'View Labs Roadmap',
        subtitle: 'MicroVM & interactive sandbox preview',
        onSelect: () => navigate('/labs'),
      },
    ]

    return [...problemItems, ...pathItems, ...actionItems]
  }, [navigate, theme, toggleTheme, animationsEnabled, toggleAnimations])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return items.slice(0, 10)
    return items
      .filter(
        (item) =>
          item.title.toLowerCase().includes(q) ||
          item.subtitle.toLowerCase().includes(q) ||
          item.group.toLowerCase().includes(q),
      )
      .slice(0, 12)
  }, [items, query])

  useEffect(() => {
    if (!open) return
    setQuery('')
    setSelectedIndex(0)
    const id = window.setTimeout(() => inputRef.current?.focus(), 10)
    return () => window.clearTimeout(id)
  }, [open])

  useEffect(() => {
    setSelectedIndex(0)
  }, [query])

  if (!open) return null

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => (filtered.length > 0 ? (i + 1) % filtered.length : 0))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) =>
        filtered.length > 0 ? (i - 1 + filtered.length) % filtered.length : 0,
      )
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault()
      filtered[selectedIndex].onSelect()
      onClose()
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command palette"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/65 px-4 pt-[14vh]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-md border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="flex items-center gap-2.5 border-b border-[var(--ka-border)] px-3.5 py-2.5">
          <Search className="h-4 w-4 text-[var(--ka-text-subtle)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search problems, learning paths, or actions..."
            aria-label="Command palette search"
            className="w-full bg-transparent text-sm text-[var(--ka-text)] placeholder:text-[var(--ka-text-subtle)] focus:outline-none"
          />
          <kbd className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--ka-text-subtle)]">
            ESC
          </kbd>
        </div>

        <div className="max-h-80 overflow-y-auto p-1.5">
          {filtered.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-[var(--ka-text-muted)]">
              No matching challenges or commands.
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex
              return (
                <button
                  key={item.id}
                  type="button"
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => {
                    item.onSelect()
                    onClose()
                  }}
                  className={`flex w-full items-center justify-between gap-3 rounded px-3 py-2 text-left text-xs transition-colors ${
                    isSelected
                      ? 'bg-[var(--ka-surface-elevated)] text-[var(--ka-text)]'
                      : 'text-[var(--ka-text-muted)] hover:bg-[var(--ka-surface-elevated)]/50'
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    {item.group === 'Problems' ? (
                      <FileCode2 className="h-3.5 w-3.5 shrink-0 text-[var(--ka-accent)]" />
                    ) : item.group === 'Learning Paths' ? (
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-[var(--ka-accent)]" />
                    ) : item.id === 'action-theme' ? (
                      theme === 'dark' ? (
                        <Sun className="h-3.5 w-3.5 shrink-0 text-[var(--ka-text-muted)]" />
                      ) : (
                        <Moon className="h-3.5 w-3.5 shrink-0 text-[var(--ka-text-muted)]" />
                      )
                    ) : (
                      <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--ka-text-muted)]" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate font-medium text-[var(--ka-text)]">{item.title}</div>
                      <div className="truncate text-[11px] text-[var(--ka-text-subtle)]">
                        {item.subtitle}
                      </div>
                    </div>
                  </div>
                  <ArrowRight
                    className={`h-3.5 w-3.5 shrink-0 ${
                      isSelected ? 'text-[var(--ka-accent)]' : 'text-transparent'
                    }`}
                  />
                </button>
              )
            })
          )}
        </div>

        <div className="flex items-center justify-between border-t border-[var(--ka-border)] bg-[var(--ka-bg)] px-3.5 py-2 text-[11px] text-[var(--ka-text-subtle)]">
          <span className="inline-flex items-center gap-1">
            <Command className="h-3 w-3" />
            <span>Navigate with ↑↓ and Enter</span>
          </span>
          <span className="font-mono">KernelLabs</span>
        </div>
      </div>
    </div>
  )
}
