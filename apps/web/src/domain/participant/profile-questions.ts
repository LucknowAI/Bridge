/**
 * What every participant is asked, and the choices they pick from. This is
 * the one place to change the wording or add a choice; the first-visit
 * questions, the profile page and the server checks all read it.
 */
export const QUESTIONS = {
  intent: { label: "What are you looking for?" },
  designation: { label: "What do you do?", hint: "Your role, and where." },
  domain: { label: "Your field" },
  interests: { label: "Pick three interests" },
  /** Stored as mostImpressiveBuild, which is what rosters call it. */
  mostImpressiveBuild: { label: "People can ask me about…", hint: "We use this to help them start talking to you." },
  aboutMe: { label: "More about you", hint: "Optional. It helps us find better matches." },
} as const;

export const FIELD_CHOICES = ["Software", "AI and data", "Design", "Education", "Finance", "Health", "Climate", "Retail", "Marketing"] as const;

/** The choice that opens a text box, for a field that is not in the list. */
export const OTHER_FIELD = "other";

export const INTEREST_CHOICES = [
  "AI", "Startups", "Education", "Product", "Design", "Data", "Climate", "Open source", "Health", "Finance", "Marketing", "Hardware",
] as const;

/** Shown under the search box, for people who do not know what to type. */
export const SEARCH_EXAMPLES = ["Someone hiring", "A founder in health", "Loves open source"] as const;

/** Splits a saved or registered field into the choice to select and the text beside “Something else”. */
export function fieldChoice(value: string | null | undefined): { choice: string; other: string } {
  const text = value?.trim() ?? "";
  if (!text) return { choice: "", other: "" };
  const known = FIELD_CHOICES.find((choice) => choice.toLowerCase() === text.toLowerCase());
  return known ? { choice: known, other: "" } : { choice: OTHER_FIELD, other: text };
}
