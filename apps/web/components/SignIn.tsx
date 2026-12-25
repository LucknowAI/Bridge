"use client";

/**
 * Sign-in for attendees and organisers. An e-mail address gets a 6-digit code
 * and a magic link; either one signs in. Google goes through Keycloak. The
 * page around it says what the person is signing in to.
 */

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { BRAND } from "@match-maker/brand";

const CODE_LENGTH = 6;

type Step = "e-mail" | "code" | "not on the list";
interface Answer { error?: string; registered?: boolean; email?: string; delivered?: boolean }

async function post(path: string, body: Record<string, string>): Promise<{ status: number; ok: boolean; data: Answer }> {
  const response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  return { status: response.status, ok: response.ok, data: await response.json().catch(() => ({})) };
}

export default function SignIn({ returnTo, intro, emailLabel = "E-mail", problem, notOnList = false, googleEnabled = false, children }: {
  returnTo: string;
  /** Shown above the e-mail box: a heading and what this is. */
  intro: ReactNode;
  emailLabel?: string;
  /** Why the last attempt, by link or Google, did not work. */
  problem?: string;
  /** That attempt was with an account nobody registered. */
  notOnList?: boolean;
  googleEnabled?: boolean;
  /** Shown under the button. */
  children?: ReactNode;
}) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(notOnList ? "not on the list" : "e-mail");
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState("");
  const [delivered, setDelivered] = useState(true);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(problem ?? "");
  const [news, setNews] = useState("");
  const [wait, setWait] = useState(0);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const address = email.trim();
  const isAddress = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address);
  const lostConnection = "That did not work. Check your connection and try again.";

  async function sendCode(again = false) {
    setBusy(true); setError(""); setNews("");
    try {
      const { ok, data } = await post("/api/auth/otp/request", { email: address, returnTo });
      if (!ok) setError(data.error || "We could not send the code. Please try again.");
      else if (!data.registered) setStep("not on the list");
      else {
        setSentTo(data.email ?? "");
        setDelivered(data.delivered !== false);
        setCode("");
        setStep("code");
        setWait(30);
        if (again) setNews("A new code is on its way.");
      }
    } catch {
      setError(lostConnection);
    }
    setBusy(false);
  }

  async function checkCode() {
    if (busy || code.length !== CODE_LENGTH) return;
    setBusy(true); setError(""); setNews("");
    try {
      const { ok, data } = await post("/api/auth/otp/verify", { email: address, code, returnTo });
      if (ok) {
        // The answer set the session cookie; refresh so the server sees it.
        router.replace(returnTo);
        router.refresh();
        return;
      }
      setError(data.error || "That code did not work. Please try again.");
      setCode("");
    } catch {
      setError(lostConnection);
    }
    setBusy(false);
  }

  const submit = (work: () => void) => (event: FormEvent) => { event.preventDefault(); work(); };
  const alert = <>{error && <p role="alert" className="form-alert">{error}</p>}{news && <p role="status" className="notice">{news}</p>}</>;

  if (step === "not on the list") {
    return <>
      <h1>You are not on the list</h1>
      <p>{address ? <><strong>{address}</strong> is not on the attendee list.</> : "This account is not on the attendee list."} Try another e-mail you may have used, or ask the event organiser to add you.</p>
      <button type="button" className="btn" onClick={() => { setStep("e-mail"); setEmail(""); setError(""); }}>Try again</button>
      <p className="door-foot"><Link href="/join">{BRAND.runYourEvent}</Link></p>
    </>;
  }

  if (step === "code") {
    return <form onSubmit={submit(checkCode)}>
      <p><button type="button" className="link-button" onClick={() => { setStep("e-mail"); setError(""); }}>Back</button></p>
      <h1>{delivered ? "Check your inbox" : "Enter your code"}</h1>
      {delivered
        ? <p>We sent a 6-digit code to <strong>{sentTo}</strong>. Type it here, or press the button in the e-mail.</p>
        : <p>This test copy of {BRAND.name} does not send e-mail. Use your test code for <strong>{sentTo}</strong>, or find the code in the server log.</p>}
      <div className="field">
        <input className="code-input" aria-label="Six-digit email verification code" inputMode="numeric" autoComplete="one-time-code" autoFocus
          maxLength={CODE_LENGTH} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))} />
      </div>
      {alert}
      <button type="submit" className="btn" disabled={busy || code.length !== CODE_LENGTH}>{busy ? "Checking…" : "Sign in"}</button>
      <p className="door-foot">{wait > 0
        ? `Nothing yet? Resend it in ${wait}s.`
        : <button type="button" className="link-button" onClick={() => sendCode(true)} disabled={busy}>Resend the code</button>}</p>
    </form>;
  }

  return <form onSubmit={submit(() => { if (!isAddress) setError("Enter the whole e-mail address, like you@example.com"); else if (!busy) sendCode(); })}>
    {intro}
    <div className="field">
      <label htmlFor="email">{emailLabel}</label>
      <input id="email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(event) => setEmail(event.target.value)} />
    </div>
    {alert}
    <button type="submit" className="btn" disabled={busy}>{busy ? "Sending…" : "Send sign-in code"}</button>
    {googleEnabled && <a className="btn btn-secondary" href={`/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}`}>
      <GoogleMark /> Continue with Google
    </a>}
    {children}
  </form>;
}

function GoogleMark() {
  return <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.32 2.98-7.36Z" />
    <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.97-3.38.97-2.61 0-4.82-1.76-5.61-4.13H3.05v2.59A10 10 0 0 0 12 22Z" />
    <path fill="#FBBC05" d="M6.39 13.92A6 6 0 0 1 6.08 12c0-.67.11-1.32.31-1.92V7.49H3.05A10 10 0 0 0 2 12c0 1.61.38 3.14 1.05 4.51l3.34-2.59Z" />
    <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.34 2.59C7.18 7.71 9.39 5.95 12 5.95Z" />
  </svg>;
}
