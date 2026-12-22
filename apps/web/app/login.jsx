"use client";

/**
 * Sign-in for invited attendees and organizers. A phone number or e-mail gets
 * a 6-digit code and a magic link by e-mail; either one signs in. Google goes
 * through Keycloak. Every call is a fetch to this app's own API.
 */

import { useState, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import Brand from "../components/ui/Brand";
import { safeReturnTo } from "../lib/safe-return-to";

const CODE_LENGTH = 6;

// Callback failures come back as ?error=… — map them to human copy.
const ERROR_MESSAGES = {
  unregistered: "That account is not on the attendee list.",
  provider: "Google sign-in failed. Please try again.",
  google_unavailable: "Google sign-in isn't available yet. Please use an email code.",
  state_mismatch: "Your sign-in session expired. Please start again.",
  verification_failed: "We couldn't verify that sign-in. Please try again.",
  invalid_callback: "That sign-in link is incomplete. Please try again.",
  no_email: "Google didn't share an e-mail address with us.",
  email_unverified: "Google couldn't verify your email address. Please use an email code.",
  not_found: "That login link has expired. Request a new one.",
  expired: "That login link has expired. Request a new one.",
  already_used: "That login link has already been used.",
};

function Status({ status }) {
  if (!status) return null;
  const error = status.type === "error";
  return <p role={error ? "alert" : "status"} className={error ? "form-alert" : "notice"}>{status.text}</p>;
}

export default function Login({ onAuthSuccess, googleEnabled = false }) {
  const searchParams = useSearchParams();
  const returnTo = safeReturnTo(searchParams.get("returnTo"));
  const [step, setStep] = useState("choose");
  const [method, setMethod] = useState(null);
  const [input, setInput] = useState("");
  const [resolvedEmail, setResolvedEmail] = useState("");
  const [code, setCode] = useState("");
  const [delivered, setDelivered] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null);
  const [resendTimer, setResendTimer] = useState(0);
  const identifier = method === "phone" ? { phone: input } : { email: input.trim() };

  useEffect(() => {
    if (resendTimer <= 0) return;
    const t = setInterval(() => setResendTimer(p => p - 1), 1000);
    return () => clearInterval(t);
  }, [resendTimer]);

  // Surface a failure handed back by /auth/callback.
  useEffect(() => {
    const err = searchParams.get("error");
    if (!err) return;
    if (err === "unregistered") { setStep("error-unregistered"); return; }
    setStatus({ type: "error", text: ERROR_MESSAGES[err] || "Sign-in failed. Please try again." });
  }, [searchParams]);

  const requestCode = async (isResend = false) => {
    setLoading(true);
    if (!isResend) setStatus(null);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...identifier, returnTo }),
      });
      const data = await res.json();
      if (res.status === 429) throw new Error(data.error);
      if (!res.ok) throw new Error(data.error || "Failed to send login email");
      if (!data.registered) { setStep("error-unregistered"); setLoading(false); return; }

      setResolvedEmail(data.email);
      setDelivered(data.delivered !== false);
      setCode("");
      setStep("code");
      setResendTimer(30);
      if (isResend) setStatus({ type: "success", text: "A new code is on its way." });
    } catch (err) {
      setStatus({ type: "error", text: err.message || "Failed to send login email" });
    }
    setLoading(false);
  };

  const handleCodeSubmit = async () => {
    if (code.length !== CODE_LENGTH || verifying) return;
    setVerifying(true); setStatus(null);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...identifier, code, returnTo }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Verification failed");
      onAuthSuccess?.(returnTo);
    } catch (err) {
      setStatus({ type: "error", text: err.message || "Verification failed" });
      setCode("");
      setVerifying(false);
    }
  };

  const reset = () => { setStep("choose"); setMethod(null); setInput(""); setStatus(null); setResolvedEmail(""); setCode(""); setVerifying(false); };

  const isValid = method === "phone" ? /^\d{10}$/.test(input) : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.trim());

  const choose = (next) => { setMethod(next); setStatus(null); setStep("identify"); };
  const back = (action) => <p><button type="button" className="link-button" onClick={action}>Back</button></p>;

  return (
    <main className="door">
      <Brand />

      {step === "choose" && <>
        <h1>Sign in</h1>
        <p>Use the e-mail or phone number you registered for the event with. No password needed.</p>
        <button type="button" className="btn" onClick={() => choose("email")}>Continue with e-mail</button>
        <button type="button" className="btn btn-secondary" onClick={() => choose("phone")}>Continue with phone</button>
        {googleEnabled && <a className="btn btn-secondary" style={{ gap: 10 }} href={`/api/auth/google/start?returnTo=${encodeURIComponent(returnTo)}`}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
                      <path fill="#4285F4" d="M21.6 12.23c0-.71-.06-1.39-.18-2.05H12v3.88h5.38a4.6 4.6 0 0 1-2 3.02v2.51h3.24c1.9-1.75 2.98-4.32 2.98-7.36Z" />
                      <path fill="#34A853" d="M12 22c2.7 0 4.96-.9 6.62-2.41l-3.24-2.51c-.9.6-2.05.97-3.38.97-2.61 0-4.82-1.76-5.61-4.13H3.05v2.59A10 10 0 0 0 12 22Z" />
                      <path fill="#FBBC05" d="M6.39 13.92A6 6 0 0 1 6.08 12c0-.67.11-1.32.31-1.92V7.49H3.05A10 10 0 0 0 2 12c0 1.61.38 3.14 1.05 4.51l3.34-2.59Z" />
                      <path fill="#EA4335" d="M12 5.95c1.47 0 2.79.51 3.82 1.51l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.95 5.49l3.34 2.59C7.18 7.71 9.39 5.95 12 5.95Z" />
                    </svg>
          Continue with Google
        </a>}
        <Status status={status} />
        <p className="door-foot">Not registered yet? Ask the event organizer to add you.</p>
      </>}

      {step === "identify" && <form onSubmit={(event) => { event.preventDefault(); if (isValid && !loading) requestCode(false); }}>
        {back(reset)}
        <h1>{method === "phone" ? "Your phone number" : "Your e-mail"}</h1>
        <p>{method === "phone" ? "We send a code to the e-mail you registered with this number." : "We send a code to this address."}</p>
        <div className="field">
          <label htmlFor="identifier">{method === "phone" ? "Phone number" : "E-mail"}</label>
          {method === "phone"
            ? <div className="prefix-input">
              <span aria-hidden="true">+91</span>
              <input id="identifier" type="tel" inputMode="numeric" autoComplete="tel-national" autoFocus maxLength={10} placeholder="9876543210"
                aria-label="Registered phone number without the +91 country code"
                value={input} onChange={(event) => setInput(event.target.value.replace(/\D/g, ""))} />
            </div>
            : <input id="identifier" type="email" autoComplete="email" autoFocus placeholder="you@example.com"
              value={input} onChange={(event) => setInput(event.target.value)} />}
        </div>
        <Status status={status} />
        <button type="submit" className="btn" disabled={loading || !isValid}>{loading ? "Sending…" : "Send sign-in code"}</button>
      </form>}

      {step === "code" && <form onSubmit={(event) => { event.preventDefault(); handleCodeSubmit(); }}>
        {back(() => setStep("identify"))}
        <h1>{delivered ? "Check your inbox" : "Enter your code"}</h1>
        {delivered
          ? <p>We sent a 6-digit code to <strong>{resolvedEmail}</strong>. Type it here, or press the button in the e-mail.</p>
          : <p>This test copy of Bridge does not send e-mail. Use your test code for <strong>{resolvedEmail}</strong>, or find the code in the server log.</p>}
        <div className="field">
          <input className="code-input" aria-label="Six-digit email verification code" inputMode="numeric" autoComplete="one-time-code" autoFocus
            maxLength={CODE_LENGTH} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, CODE_LENGTH))} />
        </div>
        <Status status={status} />
        <button type="submit" className="btn" disabled={verifying || code.length !== CODE_LENGTH}>{verifying ? "Checking…" : "Sign in"}</button>
        <p className="door-foot">
          {resendTimer > 0
            ? `Nothing yet? You can send it again in ${resendTimer}s.`
            : <button type="button" className="link-button" onClick={() => requestCode(true)} disabled={loading}>Send the code again</button>}
        </p>
      </form>}

      {step === "error-unregistered" && <>
        <h1>You are not on the list</h1>
        <p>{input ? <><strong>{input}</strong> is not on the attendee list.</> : "This account is not on the attendee list for this event."} Try the other details you may have registered with, or ask the event organizer to add you.</p>
        <button type="button" className="btn" onClick={reset}>Try again</button>
      </>}
    </main>
  );
}
