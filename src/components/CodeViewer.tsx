import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { AndroidProjectFile } from '../utils/kotlinProject';
import { tokenizeLine, type TokenKind } from '../utils/syntaxHighlight';

interface CodeViewerProps {
  file: AndroidProjectFile;
}

const TOKEN_CLASSES: Record<TokenKind, string> = {
  plain: 'text-slate-200',
  comment: 'text-slate-500 italic',
  string: 'text-emerald-300',
  keyword: 'text-sky-400 font-medium',
  type: 'text-amber-200',
  annotation: 'text-orange-300',
  number: 'text-teal-300',
  xmlTag: 'text-sky-400',
  xmlAttr: 'text-amber-200',
};

export function CodeViewer({ file }: CodeViewerProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const lines = file.content.replace(/\n$/, '').split('\n');
  const isCopied = copiedId === file.id;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(file.content);
      setCopiedId(file.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === file.id ? null : prev));
      }, 2000);
    } catch {
      // Clipboard fallback for non-secure preview frames
      const area = document.createElement('textarea');
      area.value = file.content;
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      setCopiedId(file.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === file.id ? null : prev));
      }, 2000);
    }
  };

  return (
    <section
      aria-label={`Source code for ${file.name}`}
      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col min-w-0"
    >
      <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 text-xs text-slate-500 font-mono truncate">
            <span className="truncate">{file.path}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums shrink-0">{lines.length} lines</span>
          </div>
          <p className="text-sm text-slate-700 mt-1 leading-relaxed">{file.summary}</p>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1.5 text-xs text-slate-500 font-mono">
            {file.keyApis.map((api, idx) => (
              <span key={api} className="inline-flex items-center gap-2">
                {idx > 0 && <span aria-hidden="true">·</span>}
                <span className="text-slate-600">{api}</span>
              </span>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={handleCopy}
          aria-label={`Copy ${file.name} to clipboard`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-900"
        >
          {isCopied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
              <span className="text-emerald-700">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
              <span>Copy File</span>
            </>
          )}
        </button>
      </div>

      <div className="bg-slate-950 text-slate-200 overflow-auto max-h-[600px] lg:max-h-[650px] code-scroll">
        <pre className="p-4 sm:p-5 text-[12.5px] leading-[1.6] font-mono">
          <code>
            {lines.map((line, index) => {
              const tokens = tokenizeLine(line, file.language);
              return (
                <div
                  key={`${file.id}-${index}`}
                  className="flex hover:bg-slate-900/70 -mx-4 px-4 sm:-mx-5 sm:px-5"
                >
                  <span
                    aria-hidden="true"
                    className="select-none w-10 pr-4 text-right text-slate-600 tabular-nums shrink-0"
                  >
                    {index + 1}
                  </span>
                  <span className="whitespace-pre">
                    {tokens.map((tok, tIdx) => (
                      <span key={tIdx} className={TOKEN_CLASSES[tok.kind]}>
                        {tok.text}
                      </span>
                    ))}
                  </span>
                </div>
              );
            })}
          </code>
        </pre>
      </div>
    </section>
  );
}
