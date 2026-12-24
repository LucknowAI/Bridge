"use client";

import Link from "next/link";
import { useEffect } from "react";
import Brand from "@/components/ui/Brand";

/** Shown instead of a blank crash page when a page fails to render. */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return <main role="alert" className="door">
    <Brand />
    <h1>This page did not load</h1>
    <p>Try again. If it keeps happening, sign in again or tell the event organiser.</p>
    {error.digest && <p className="card-role">Reference: {error.digest}</p>}
    <button className="btn" onClick={reset}>Try again</button>
    <Link className="btn btn-secondary" href="/">Go to the start</Link>
  </main>;
}
