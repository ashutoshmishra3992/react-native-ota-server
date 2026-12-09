import React, { useState } from 'react';
import { Check, Copy } from 'lucide-react';

interface CodeBlockProps {
  code: string;
  label?: string;
  accent?: 'default' | 'emerald';
}

export const CodeBlock: React.FC<CodeBlockProps> = ({ code, label, accent = 'default' }) => {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="w-full max-w-full min-w-0 rounded-xl overflow-hidden border border-zinc-800 bg-zinc-950">
      {label && (
        <div className="px-4 py-2 bg-zinc-900/80 border-b border-zinc-800 flex items-center justify-between">
          <span className="text-[11px] font-mono font-medium text-zinc-400">{label}</span>
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-[11px] font-medium transition-colors"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5" />
                Copy
              </>
            )}
          </button>
        </div>
      )}
      <div className="relative group">
        {!label && (
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="absolute right-3 top-3 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[11px] opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity"
            aria-label="Copy snippet"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
          </button>
        )}
        <pre
          className={`p-4 max-w-full text-[11px] sm:text-xs font-mono overflow-x-auto leading-relaxed ${
            accent === 'emerald' ? 'text-emerald-400' : 'text-zinc-200'
          }`}
        >
          <code>{code}</code>
        </pre>
      </div>
    </div>
  );
};
