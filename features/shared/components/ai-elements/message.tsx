import { memo, type ComponentProps } from 'react'
import { defaultRehypePlugins, Streamdown } from 'streamdown'
import { cn } from 'cn'

export type MessageResponseProps = ComponentProps<typeof Streamdown>

const LINK_PROTOCOLS = new Set(['http:', 'https:', 'mailto:'])

function safeHref(href: string | undefined) {
  try {
    return href && LINK_PROTOCOLS.has(new URL(href).protocol) ? href : null
  } catch {
    return null
  }
}

// Onda's own look, so no Tailwind source of the package is needed. A heading falls back to a paragraph. Only the bubble's text-base and text-sm for code.
const components: ComponentProps<typeof Streamdown>['components'] = {
  h1: 'p',
  h2: 'p',
  h3: 'p',
  h4: 'p',
  h5: 'p',
  h6: 'p',
  strong: ({ children }) => <strong className="font-bold">{children}</strong>,
  em: ({ children }) => <em>{children}</em>,
  ul: ({ children }) => <ul className="list-disc space-y-0.5 pl-5">{children}</ul>,
  ol: ({ children }) => <ol className="list-decimal space-y-0.5 pl-5">{children}</ol>,
  li: ({ children }) => <li>{children}</li>,
  blockquote: ({ children }) => <blockquote className="border-l-2 border-line pl-3">{children}</blockquote>,
  code: ({ children }) => <code className="rounded-sm bg-black/5 px-1 font-mono text-sm break-all">{children}</code>,
  pre: ({ children }) => (
    <pre className="overflow-x-auto whitespace-pre-wrap break-all rounded-md bg-black/5 p-2 font-mono text-sm">
      {children}
    </pre>
  ),
  a: ({ href, children }) => {
    const safe = safeHref(href)
    return safe ? (
      <a href={safe} target="_blank" rel="noopener noreferrer" className="font-semibold text-primary underline">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    )
  },
}

// From AI Elements (`message`), cut to the reply renderer. A reply of Mây is Markdown without images or raw HTML (ADR-0004, decision 11).
export const MessageResponse = memo(
  ({ className, ...props }: MessageResponseProps) => (
    <Streamdown
      className={cn(
        'flex flex-col gap-2 break-words [overflow-wrap:anywhere] [&>*:first-child]:mt-0 [&>*:last-child]:mb-0',
        className,
      )}
      components={components}
      rehypePlugins={[defaultRehypePlugins.sanitize!, defaultRehypePlugins.harden!]}
      disallowedElements={['img', 'table', 'thead', 'tbody', 'tr', 'th', 'td', 'hr']}
      unwrapDisallowed
      controls={false}
      linkSafety={{ enabled: false }}
      {...props}
    />
  ),
  (prev, next) => prev.children === next.children,
)

MessageResponse.displayName = 'MessageResponse'
