'use client';

import { useState } from 'react';

/** Read-only invite link with a copy button; the clipboard API needs a client component. */
export default function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      return; // older browsers / denied permission: the input is still select-all
    }
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <input
        readOnly
        value={url}
        aria-label="Invitation link"
        onFocus={(e) => e.currentTarget.select()}
        className="field w-full max-w-[550px] bg-white font-mono text-[13px] text-ink select-all"
      />
      <button type="button" onClick={copy} className="rounded-full border border-emerald-400 bg-white px-4 py-2 text-[12px] font-semibold text-emerald-900 transition-colors hover:border-emerald-600">
        {copied ? 'Copied' : 'Copy link'}
      </button>
    </div>
  );
}
