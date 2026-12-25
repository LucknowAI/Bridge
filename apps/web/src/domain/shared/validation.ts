/**
 * Input limits shared by the forms (maxLength, min/max) and the server-side
 * checks, so the browser and the server always agree on what is accepted.
 */
export const LIMITS = {
  personName: 120,
  communityName: 120,
  city: 80,
  nextEvent: 500,
  designation: 120,
  domain: 120,
  aboutMe: 1000,
  selfDescription: 500,
  /** “People can ask me about…”: a phrase, not an essay. */
  mostImpressiveBuild: 300,
  yearsOfExperience: 80,
  link: 300,
  interestCount: 20,
  interestLength: 40,
  searchQuery: 300,
  introMessage: 500,
  reportMessage: 1000,
  eventNameMin: 2,
  eventName: 120,
  eventDescription: 2000,
  eventSlug: 80,
  venue: 160,
  zoneCount: 30,
  zoneLength: 80,
  rosterBytes: 10 * 1024 * 1024,
  rosterRows: 10_000,
} as const;

/** A rejected input. `field` names the form field so the UI can show the message beside it. */
export class ValidationError extends Error {
  constructor(readonly field: string | null, message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

/** Several rejected inputs at once, so a form can show every mistake in one go. */
export class ValidationErrors extends Error {
  constructor(readonly errors: ValidationError[]) {
    super(errors.map((error) => error.message).join(". "));
    this.name = "ValidationErrors";
  }
}

/** Runs checks that each throw a ValidationError, and reports all that failed together. */
export function checkAll<T extends Record<string, () => unknown>>(checks: T): { [K in keyof T]: ReturnType<T[K]> } {
  const values = {} as { [K in keyof T]: ReturnType<T[K]> };
  const errors: ValidationError[] = [];
  for (const key of Object.keys(checks) as Array<keyof T>) {
    try {
      values[key] = checks[key]() as ReturnType<T[typeof key]>;
    } catch (error) {
      if (!(error instanceof ValidationError)) throw error;
      errors.push(error);
    }
  }
  if (errors.length === 1) throw errors[0];
  if (errors.length) throw new ValidationErrors(errors);
  return values;
}

/** Trims text; empty becomes null. Over-long text is rejected, never silently cut. */
export function boundedText(
  value: string | null | undefined,
  field: string,
  label: string,
  max: number,
  options: { required?: boolean; min?: number } = {}
): string | null {
  const text = value?.trim() ?? "";
  if (!text) {
    if (options.required) throw new ValidationError(field, `${label} is required`);
    return null;
  }
  if (options.min && text.length < options.min) {
    throw new ValidationError(field, `${label} must be at least ${options.min} characters`);
  }
  if (text.length > max) throw new ValidationError(field, `${label} must be ${max} characters or fewer`);
  return text;
}

/** The length comes first: the pattern takes minutes on a text made to be slow. */
export const isEmailAddress = (text: string) => text.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text);

/** An address in the form it is stored and compared in. */
export function emailAddress(value: string): string {
  const email = value.trim().toLowerCase();
  if (!isEmailAddress(email)) throw new ValidationError("email", "Write the whole e-mail address");
  return email;
}

/** Shortened at a word, with an ellipsis, so text from elsewhere fits a form that has a limit. */
export function clip(value: string, max: number): string {
  if (value.length <= max) return value;
  return `${value.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** Trims items, dropping blanks and duplicates, within count and per-item length limits. */
export function boundedItems(
  values: readonly string[],
  field: string,
  label: string,
  limits: { count: number; length: number }
): string[] {
  const items = [...new Set(values.map((item) => item.trim()).filter(Boolean))];
  if (items.length > limits.count) throw new ValidationError(field, `Use at most ${limits.count} ${label}`);
  if (items.some((item) => item.length > limits.length)) {
    throw new ValidationError(field, `Each of the ${label} must be ${limits.length} characters or fewer`);
  }
  return items;
}

/** Same as boundedItems, for a comma-separated form value. */
export function boundedList(
  value: string | null | undefined,
  field: string,
  label: string,
  limits: { count: number; length: number }
): string[] {
  return boundedItems(String(value ?? "").split(","), field, label, limits);
}
