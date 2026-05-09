import { Highlight, themes } from 'prism-react-renderer'
import type { Language } from 'prism-react-renderer'

import type { DigestLanguage } from '../types'

const languageMap: Record<DigestLanguage, Language> = {
  python: 'python',
  javascript: 'tsx',
  typescript: 'tsx',
  other: 'text',
}

interface CodeBlockProps {
  code: string
  language: DigestLanguage
}

export function CodeBlock({ code, language }: CodeBlockProps) {
  const resolvedLanguage = languageMap[language]

  return (
    <div className="surface-card min-h-0 overflow-hidden">
      <div className="flex items-center justify-between border-b border-white/8 px-4 py-3">
        <span className="text-sm font-medium text-white/80">Source</span>
        <span className="rounded-full border border-white/8 bg-white/[0.03] px-2 py-1 font-mono text-[11px] uppercase tracking-[0.24em] text-white/45">
          {language}
        </span>
      </div>
      <div className="thin-scrollbar max-h-[300px] overflow-auto">
        <Highlight
          code={code.trim() || '// Empty file'}
          language={resolvedLanguage}
          theme={themes.vsDark}
        >
          {({ className, style, tokens, getLineProps, getTokenProps }) => (
            <pre
              className={`${className} m-0 min-w-full bg-transparent px-0 py-4 text-[13px] leading-6`}
              style={{ ...style, background: 'transparent' }}
            >
              {tokens.map((line, index) => {
                const lineProps = getLineProps({ line })
                return (
                  <div
                    key={`${lineProps.key}-${index}`}
                    className="grid grid-cols-[3rem_minmax(0,1fr)] px-4"
                  >
                    <span className="select-none pr-4 text-right font-mono text-white/25">
                      {index + 1}
                    </span>
                    <span {...lineProps} className="min-w-0 font-mono">
                      {line.map((token, tokenIndex) => (
                        <span
                          key={`${token.content}-${tokenIndex}`}
                          {...getTokenProps({ token })}
                        />
                      ))}
                    </span>
                  </div>
                )
              })}
            </pre>
          )}
        </Highlight>
      </div>
    </div>
  )
}
