import { areIntentsMutuallyCompatible, Intent } from "../participant/intent";
import type { ParticipantProfile } from "../participant/participant.entity";

type Person = Pick<ParticipantProfile, "designation" | "domain" | "interests" | "intent" | "mostImpressiveBuild" | "selfDescription">;

/** Pairs worth naming: what the viewer wants, then what the other person wants. */
const INTENT_OPENERS: Partial<Record<Intent, Partial<Record<Intent, string>>>> = {
  [Intent.HIRING]: { [Intent.LOOKING_FOR_WORK]: "You are hiring and they are looking for work. Tell them about the role." },
  [Intent.LOOKING_FOR_WORK]: { [Intent.HIRING]: "They are hiring. Ask who they need on the team." },
  [Intent.SEEKING_MENTOR]: { [Intent.MENTORING]: "They want to mentor. Bring one question you are stuck on." },
  [Intent.MENTORING]: { [Intent.SEEKING_MENTOR]: "They are looking for a mentor. Ask what they are stuck on." },
  [Intent.RAISING_FUNDING]: { [Intent.INVESTING]: "They invest. Ask what they like to back." },
  [Intent.INVESTING]: { [Intent.RAISING_FUNDING]: "They are raising. Ask what they are building." },
  [Intent.LOOKING_FOR_COFOUNDER]: { [Intent.LOOKING_FOR_COFOUNDER]: "You both want a co-founder. Ask what problem they keep coming back to." },
  [Intent.LOOKING_FOR_COLLABORATORS]: { [Intent.LOOKING_FOR_COLLABORATORS]: "You both want collaborators. Ask what they would start this month." },
};

const key = (value: string) => value.trim().toLowerCase();

/** Topics both people listed, in the other person's spelling. */
export function commonGround(viewer: Person, other: Person): string[] {
  const mine = new Set([...viewer.interests, viewer.domain ?? ""].map(key).filter(Boolean));
  const seen = new Set<string>();
  return [other.domain ?? "", ...other.interests].filter((topic) => {
    const id = key(topic);
    if (!id || !mine.has(id) || seen.has(id)) return false;
    seen.add(id);
    return true;
  }).map((topic) => topic.trim()).slice(0, 4);
}

/**
 * One thing to say first, taken only from what the other person wrote. No
 * model call, so it is instant, free and never invents a fact.
 */
export function iceBreaker(viewer: Person, other: Person): string {
  const intent = areIntentsMutuallyCompatible(viewer.intent, other.intent) && INTENT_OPENERS[viewer.intent]?.[other.intent];
  if (intent) return intent;
  if (other.mostImpressiveBuild?.trim()) return `Ask about what they built: “${shorten(other.mostImpressiveBuild)}”`;
  const [topic] = commonGround(viewer, other);
  if (topic) return `You both care about ${topic}. Ask what got them into it.`;
  if (other.selfDescription?.trim()) return `Ask about what they are doing now: “${shorten(other.selfDescription)}”`;
  if (other.interests[0]?.trim()) return `Ask what they are exploring in ${other.interests[0].trim()}.`;
  if (other.designation?.trim()) return `Ask what they are working on as ${article(other.designation.trim())}.`;
  return "Ask what brought them to this event.";
}

const article = (role: string) => `${/^(?:[aeiou]|m[lb]\b)/i.test(role) ? "an" : "a"} ${role}`;

function shorten(value: string, max = 90): string {
  const text = value.trim().replace(/\s+/g, " ").replace(/[.\s]+$/, "");
  if (text.length <= max) return text;
  return `${text.slice(0, max).replace(/\s+\S*$/, "")}…`;
}
