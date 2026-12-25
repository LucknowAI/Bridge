"use server";

import { getOtpConfig, issueChallenge, RateLimitError, verifyCode } from "@match-maker/auth";
import { sendLoginEmail } from "@match-maker/email";
import { headers } from "next/headers";
import { runFormAction, type FormState } from "../../lib/form-state";
import { limitByIp } from "../../lib/rate-limit";
import { clientIp, getSession } from "../../lib/session";
import { joinDetails } from "../../src/application/use-cases/keep-bridge";
import { getContainer } from "../../src/composition/container";
import { ValidationError } from "../../src/domain/shared/validation";

/** Where the person is: the form, the code we sent, or done. */
export interface JoinState extends FormState {
  step: "form" | "code" | "sent";
  requestId: string | null;
  email: string;
  /** False on a test copy that writes e-mails to its log. */
  delivered: boolean;
}

const text = (formData: FormData, key: string) => String(formData.get(key) ?? "");

/** Two kinds of submit share one form state: the details first, then the code. */
export async function joinAction(previous: JoinState, formData: FormData): Promise<JoinState> {
  let next: Partial<JoinState> = {};
  const state = await runFormAction(formData, async () => {
    next = formData.has("code") && previous.requestId ? await confirm(previous, text(formData, "code")) : await ask(formData);
  });
  return { ...previous, ...state, ...next };
}

async function ask(formData: FormData): Promise<Partial<JoinState>> {
  const caller = { headers: await headers() } as unknown as Request;
  if (await limitByIp(caller, "join")) throw new Error("Too many requests from this network. Please wait a few minutes and try again.");
  const session = await getSession();
  const { keepers } = getContainer();
  const details = joinDetails({
    person: text(formData, "person"), email: session?.email ?? text(formData, "email"), name: text(formData, "name"), city: text(formData, "city"),
    website: text(formData, "website"), nextEvent: text(formData, "nextEvent"),
  });
  const requestId = await keepers.createRequest(details);
  if (session) {
    // They signed in with this address, so it needs no second proof.
    await keepers.confirmRequest(requestId);
    return { step: "sent", requestId, email: details.email };
  }
  try {
    const { code } = await issueChallenge({ email: details.email, attendeeId: null, ipAddress: clientIp(caller), purpose: "confirm" });
    // Without the name: anyone can type any words there, for someone else's inbox.
    const { delivered } = await sendLoginEmail(details.email, { name: null, code, expiresInMinutes: Math.round(getOtpConfig().ttlSeconds / 60) });
    return { step: "code", requestId, email: details.email, delivered };
  } catch (error) {
    if (error instanceof RateLimitError) throw new ValidationError("email", "We have sent several codes to this address. Wait 15 minutes and try again");
    throw error;
  }
}

async function confirm(previous: JoinState, code: string): Promise<Partial<JoinState>> {
  const { keepers } = getContainer();
  const request = await keepers.findRequest(previous.requestId!);
  const result = request && await verifyCode(request.email, code.replace(/\D/g, ""), "confirm");
  if (!result?.ok) throw new ValidationError("code", "That code did not work. Check it, or go back and ask for a new one");
  await keepers.confirmRequest(request!.id);
  return { step: "sent" };
}
