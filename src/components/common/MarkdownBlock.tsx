import { Fragment } from 'react'

function renderInline(text: string) {
  const tokens = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return tokens.map((token, idx) => {
    if (token.startsWith('`') && token.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded border border-[var(--ka-border)] bg-[var(--ka-code-bg)] px-1 py-0.5 font-mono text-[0.85em] text-[var(--ka-text)]"
        >
          {token.slice(1, -1)}
        </code>
      )
    }
    if (token.startsWith('**') && token.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold text-[var(--ka-text)]">
          {token.slice(2, -2)}
        </strong>
      )
    }
    return <Fragment key={idx}>{token}</Fragment>
  })
}

export function MarkdownBlock({ content }: { content: string }) {
  const paragraphs = content.split('\n\n')
  return (
    <div className="space-y-3 text-sm leading-relaxed text-[var(--ka-text-muted)]">
      {paragraphs.map((para, idx) => (
        <p key={idx}>{renderInline(para)}</p>
      ))}
    </div>
  )
}

export function InlineRichText({ text }: { text: string }) {
  return <>{renderInline(text)}</>
}
