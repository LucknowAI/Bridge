import { isGoogleSignInEnabled } from "@match-maker/auth";
import { BRAND } from "@match-maker/brand";
import Link from "next/link";
import SignIn from "@/components/SignIn";
import Brand from "@/components/ui/Brand";
import { postLoginPath } from "@/lib/safe-return-to";

// Read Google availability per request, not once at build time.
export const dynamic = "force-dynamic";

/** Failures that /auth/callback hands back, in words. */
const PROBLEMS: Record<string, string> = {
  provider: "Google sign-in failed. Please try again.",
  google_unavailable: "Google sign-in is not available yet. Please use an e-mail code.",
  state_mismatch: "Your sign-in took too long. Please start again.",
  verification_failed: "We could not check that sign-in. Please try again.",
  invalid_callback: "That sign-in link is incomplete. Please try again.",
  no_email: "Google did not share an e-mail address with us.",
  email_unverified: "Google could not confirm your e-mail address. Please use an e-mail code.",
  not_found: "That sign-in link has expired. Ask for a new one.",
  expired: "That sign-in link has expired. Ask for a new one.",
  already_used: "That sign-in link has already been used. Ask for a new one.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ returnTo?: string; error?: string }> }) {
  const { returnTo, error } = await searchParams;
  const notOnList = error === "unregistered";
  return <main className="door">
    <Brand />
    <SignIn returnTo={postLoginPath(returnTo)} googleEnabled={isGoogleSignInEnabled()} notOnList={notOnList}
      problem={error && !notOnList ? PROBLEMS[error] ?? "Sign-in failed. Please try again." : undefined}
      intro={<><h1>Sign in</h1><p>Use the e-mail you registered for the event with.</p></>}>
      <p className="door-foot">Not registered yet? Ask the event organiser to add you.</p>
      <p><Link href="/join">{BRAND.runYourEvent}</Link></p>
    </SignIn>
  </main>;
}
