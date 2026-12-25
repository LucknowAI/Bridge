/**
 * What Bridge takes from an attendee list. Any registration tool will do:
 * columns are recognised by name, the organiser can change the choice, and
 * everything else is left out.
 */
export const ROSTER_FIELDS = {
  name: "Name",
  email: "E-mail",
  phone: "Phone",
  designation: "What they do",
  domain: "Their field",
  about_me: "About them",
  most_impressive_build: "What to ask them about",
  links: "LinkedIn, GitHub or website",
  coming: "Coming, yes or no",
} as const;

export type RosterField = keyof typeof ROSTER_FIELDS;

/** Column names from the tools we have seen, in lower case without the final "?". Add new ones here. */
const NAMES: Record<Exclude<RosterField, "coming">, readonly string[]> = {
  name: ["name", "full name", "attendee name", "guest name"],
  email: ["email", "e-mail", "email address", "e-mail address", "email id", "mail", "attendee email"],
  phone: ["phone number", "phone", "mobile", "mobile number", "contact", "contact number", "whatsapp number"],
  designation: ["designation", "title", "job title", "role", "current role & organization", "current role"],
  domain: ["domain", "primary domain", "field", "industry"],
  about_me: ["about me", "about", "bio", "about_me"],
  most_impressive_build: ["what most impressive thing you have built with ai", "what's the most impressive thing you've built with ai", "most impressive build", "impressive build", "built with ai", "most_impressive_build"],
  links: ["social profile links", "social links", "website", "personal website", "portfolio"],
};
const FIRST_AND_LAST = ["first name", "last name", "first_name", "last_name", "surname"];
const ATTENDING = ["rsvp", "attending", "are you attending", "coming", "are you coming", "will you attend"];
/** Columns a tool fills in itself. Its other words, such as “refunded”, also mean the person is not coming. */
const STATUS = ["registration status", "rsvp status", "approval status", "approval_status", "attendee status"];

const CONFIRMED = new Set(["confirmed", "approved", "accepted", "registered", "going", "attending", "coming", "yes", "y", "true", "checked in"]);
/** People also write things like “in person”, so in a column of answers only a clear no counts as one. */
const NOT_COMING = /^(?:no|n|not|false|maybe|declined|cancell?ed|rejected|waiting|waitlist(?:ed)?|pending)\b/i;

export const normalizeHeader = (value: string) =>
  value.toLowerCase().replace(/[‘’]/g, "'").trim().replace(/\s+/g, " ").replace(/\s*[?:*.]+$/, "");

/** The first guess for every column; null leaves it out. */
export function guessFields(headers: string[]): Array<RosterField | null> {
  const names = headers.map(normalizeHeader);
  const taken = new Set<RosterField>();
  const hasFullName = names.some((name) => NAMES.name.includes(name));
  return names.map((name) => {
    const field = fieldFor(name, hasFullName);
    if (!field) return null;
    // Links and the two halves of a name may be spread over columns; the rest comes from the first match.
    if (taken.has(field) && field !== "links" && field !== "name") return null;
    taken.add(field);
    return field;
  });
}

function fieldFor(name: string, hasFullName: boolean): RosterField | null {
  if (!name) return null;
  if (STATUS.includes(name) || ATTENDING.includes(name)) return "coming";
  if (/linkedin|github|portfolio/.test(name)) return "links";
  if (FIRST_AND_LAST.includes(name)) return hasFullName ? null : "name";
  return (Object.keys(NAMES) as Array<keyof typeof NAMES>).find((field) => NAMES[field].includes(name)) ?? null;
}

/** Whether an answer says the person will not be there. An empty one does not. */
export function saysNo(header: string, answer: string): boolean {
  const text = answer.trim();
  if (!text) return false;
  return NOT_COMING.test(text) || (STATUS.includes(normalizeHeader(header)) && !CONFIRMED.has(text.toLowerCase()));
}
