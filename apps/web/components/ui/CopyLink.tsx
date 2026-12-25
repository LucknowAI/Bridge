"use client";

import { useState } from "react";

/** A link to share, with a button that copies it. */
export default function CopyLink({ label, url }: { label: string; url: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // No clipboard permission: select the text so it can be copied by hand.
      document.querySelector<HTMLInputElement>("#copy-link")?.select();
    }
  }
  return <>
    <div className="field"><label htmlFor="copy-link">{label}</label><input id="copy-link" readOnly value={url} onFocus={(event) => event.target.select()} /></div>
    <button type="button" className="btn" onClick={copy}>{copied ? "Copied" : "Copy link"}</button>
    <span role="status" className="visually-hidden">{copied ? "Link copied" : ""}</span>
  </>;
}
