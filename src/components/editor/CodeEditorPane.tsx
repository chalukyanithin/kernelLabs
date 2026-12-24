import Editor, { type Monaco } from '@monaco-editor/react'
import { FileCode2, FolderTree, Lock, Play, RotateCcw, Send } from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'
import type { ProblemFile } from '../../types/problem'

interface CodeEditorPaneProps {
  files: ProblemFile[]
  activeFilePath: string
  fileContents: Record<string, string>
  showFileExplorer: boolean
  isRunning: boolean
  canExecute: boolean
  executionDisabledReason?: string
  onToggleFileExplorer: () => void
  onSelectFile: (path: string) => void
  onChangeContent: (path: string, value: string) => void
  onResetCode: () => void
  onRun: () => void
  onSubmit: () => void
}

function toMonacoLanguage(lang: ProblemFile['language']): string {
  switch (lang) {
    case 'c':
      return 'c'
    case 'cpp':
      return 'cpp'
    case 'rust':
      return 'rust'
    case 'shell':
      return 'shell'
    case 'makefile':
      return 'plaintext'
  }
}

function defineKernelLabsThemes(monaco: Monaco) {
  monaco.editor.defineTheme('kernellabs-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: 'comment', foreground: '6B7280', fontStyle: 'italic' },
      { token: 'keyword', foreground: '4ADE80' },
      { token: 'type', foreground: '86EFAC' },
      { token: 'string', foreground: 'D1FAE5' },
      { token: 'number', foreground: 'F59E0B' },
    ],
    colors: {
      'editor.background': '#080909',
      'editor.foreground': '#F5F5F5',
      'editor.lineHighlightBackground': '#101212',
      'editorLineNumber.foreground': '#52525B',
      'editorLineNumber.activeForeground': '#22C55E',
      'editorCursor.foreground': '#22C55E',
      'editor.selectionBackground': '#16653455',
    },
  })

  monaco.editor.defineTheme('kernellabs-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: 'keyword', foreground: '15803D' },
      { token: 'type', foreground: '166534' },
    ],
    colors: {
      'editor.background': '#FFFFFF',
      'editor.foreground': '#09090B',
      'editor.lineHighlightBackground': '#F4F4F5',
      'editorLineNumber.foreground': '#A1A1AA',
      'editorLineNumber.activeForeground': '#15803D',
      'editorCursor.foreground': '#15803D',
      'editor.selectionBackground': '#22C55E33',
    },
  })
}

export function CodeEditorPane({
  files,
  activeFilePath,
  fileContents,
  showFileExplorer,
  isRunning,
  canExecute,
  executionDisabledReason,
  onToggleFileExplorer,
  onSelectFile,
  onChangeContent,
  onResetCode,
  onRun,
  onSubmit,
}: CodeEditorPaneProps) {
  const { theme } = useTheme()
  const activeFile = files.find((f) => f.path === activeFilePath) ?? files[0]
  const currentContent = activeFile ? (fileContents[activeFile.path] ?? activeFile.content) : ''

  return (
    <div className="flex h-full flex-col bg-[var(--ka-surface)]">
      {/* Editor Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ka-border)] bg-[var(--ka-surface-elevated)] px-3 py-1.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleFileExplorer}
            title="Toggle file explorer"
            className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-xs transition-colors ${
              showFileExplorer
                ? 'border-[var(--ka-border-strong)] bg-[var(--ka-surface)] text-[var(--ka-text)]'
                : 'border-transparent text-[var(--ka-text-muted)] hover:text-[var(--ka-text)]'
            }`}
          >
            <FolderTree className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Files</span>
          </button>

          {activeFile && (
            <div className="flex items-center gap-1.5 font-mono text-xs text-[var(--ka-text)]">
              <FileCode2 className="h-3.5 w-3.5 text-[var(--ka-accent)]" />
              <span>{activeFile.path}</span>
              <span className="rounded border border-[var(--ka-border)] bg-[var(--ka-bg)] px-1.5 py-0.5 text-[10px] uppercase text-[var(--ka-text-subtle)]">
                {activeFile.language}
              </span>
              {activeFile.readOnly && (
                <span className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] px-1.5 py-0.5 text-[10px] text-[var(--ka-text-subtle)]">
                  <Lock className="h-2.5 w-2.5" />
                  Read-only
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResetCode}
            title="Reset code to starter template"
            className="inline-flex items-center gap-1 rounded border border-[var(--ka-border)] bg-[var(--ka-surface)] px-2.5 py-1 text-xs text-[var(--ka-text-muted)] transition-colors hover:border-[var(--ka-border-strong)] hover:text-[var(--ka-text)] active:scale-[0.98]"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onRun}
            disabled={isRunning}
            title={canExecute ? 'Compile and run in sandbox' : executionDisabledReason}
            className="inline-flex items-center gap-1.5 rounded border border-[var(--ka-border-strong)] bg-[var(--ka-surface)] px-2.5 py-1 text-xs font-medium text-[var(--ka-text)] transition-colors hover:border-[var(--ka-accent)]/60 active:scale-[0.98] disabled:opacity-50"
          >
            <Play className="h-3 w-3 text-[var(--ka-accent)]" />
            <span>Run</span>
          </button>

          <button
            type="button"
            onClick={onSubmit}
            disabled={isRunning}
            title={canExecute ? 'Submit for automated grading' : executionDisabledReason}
            className="inline-flex items-center gap-1.5 rounded bg-[var(--ka-accent)] px-2.5 py-1 text-xs font-medium text-[#080909] transition-colors hover:bg-[#4ADE80] active:scale-[0.98] disabled:opacity-50"
          >
            <Send className="h-3 w-3" />
            <span>Submit</span>
          </button>
        </div>
      </div>

      {/* File Explorer + Monaco */}
      <div className="flex min-h-0 flex-1">
        {showFileExplorer && (
          <aside
            aria-label="Workspace files"
            className="w-44 shrink-0 overflow-y-auto border-r border-[var(--ka-border)] bg-[var(--ka-bg)] p-2"
          >
            <div className="mb-1.5 px-1.5 text-[11px] font-medium text-[var(--ka-text-subtle)]">
              Files
            </div>
            <ul className="space-y-0.5">
              {files.map((file) => {
                const isActive = file.path === activeFile?.path
                return (
                  <li key={file.path}>
                    <button
                      type="button"
                      onClick={() => onSelectFile(file.path)}
                      className={`flex w-full items-center justify-between rounded px-2 py-1.5 text-left font-mono text-xs transition-colors ${
                        isActive
                          ? 'bg-[var(--ka-surface-elevated)] font-medium text-[var(--ka-text)]'
                          : 'text-[var(--ka-text-muted)] hover:bg-[var(--ka-surface)] hover:text-[var(--ka-text)]'
                      }`}
                    >
                      <span className="truncate">{file.path}</span>
                      {file.readOnly && <Lock className="h-3 w-3 shrink-0 text-[var(--ka-text-subtle)]" />}
                    </button>
                  </li>
                )
              })}
            </ul>
          </aside>
        )}

        <div className="min-w-0 flex-1">
          {activeFile && (
            <Editor
              height="100%"
              language={toMonacoLanguage(activeFile.language)}
              value={currentContent}
              beforeMount={defineKernelLabsThemes}
              theme={theme === 'dark' ? 'kernellabs-dark' : 'kernellabs-light'}
              onChange={(val) => {
                if (!activeFile.readOnly && val !== undefined) {
                  onChangeContent(activeFile.path, val)
                }
              }}
              options={{
                readOnly: Boolean(activeFile.readOnly),
                minimap: { enabled: false },
                fontSize: 13,
                fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
                lineNumbersMinChars: 3,
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: 4,
                padding: { top: 10, bottom: 10 },
              }}
            />
          )}
        </div>
      </div>
    </div>
  )
}
