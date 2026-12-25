import { Intent } from "./intent";
import { boundedItems, boundedText, checkAll, LIMITS, ValidationError } from "../shared/validation";
import { validateProfileLink, type ProfileLinkKey, type ProfileLinks } from "./profile-links";
import { QUESTIONS } from "./profile-questions";

export interface ParticipantProfile extends Partial<ProfileLinks> {
  eventId: string;
  attendeeId: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  designation: string | null;
  domain: string | null;
  aboutMe: string | null;
  selfDescription: string | null;
  yearsOfExperience: number | null;
  mostImpressiveBuild: string | null;
  intent: Intent;
  interests: string[];
  visible: boolean;
  /** Whether accepted connections see the detail. */
  shareEmail?: boolean;
  sharePhone?: boolean;
  profileComplete?: boolean;
  /** Goes up on every save; background jobs carry the revision they reflect. */
  revision?: number;
  /** When the profile was last saved; part of cached explanation keys. */
  profileRevision?: string | null;
  /** Read only for the person a list is made for; never for the candidates. */
  embedding?: number[] | null;
  /** How close this candidate is to the viewer and to the search, 0–1, worked out by the database where the vectors are. */
  viewerSimilarity?: number | null;
  querySimilarity?: number | null;
  /** The provider/model that produced `embedding`; vectors are only compared within one model. */
  embeddingModel?: string | null;
}

export type ParticipantProfileInput = Pick<
  ParticipantProfile,
  | "eventId"
  | "attendeeId"
  | "designation"
  | "domain"
  | "aboutMe"
  | "mostImpressiveBuild"
  | "intent"
  | "interests"
> & Partial<Pick<ParticipantProfile, "selfDescription" | "yearsOfExperience" | "visible" | ProfileLinkKey | "shareEmail" | "sharePhone">>;

/**
 * What the matching model reads about someone. Never their name, e-mail,
 * phone or links: the model is run by another company.
 */
export function profileText(profile: ParticipantProfile): string {
  return [
    profile.designation,
    profile.domain,
    profile.aboutMe,
    profile.selfDescription,
    profile.mostImpressiveBuild,
    profile.interests.join(" "),
    profile.intent,
  ]
    .filter(Boolean)
    .join("\n");
}

/** Checks what someone typed on the questions or the profile page. */
export function validateProfile(input: ParticipantProfileInput): ParticipantProfileInput {
  if (!input.eventId || !input.attendeeId) throw new ValidationError(null, "Participant and event are required");
  const text = (key: "designation" | "domain" | "aboutMe" | "mostImpressiveBuild", missing?: string) => () => {
    if (missing && !input[key]?.trim()) throw new ValidationError(key, missing);
    return boundedText(input[key], key, QUESTIONS[key].label.replace(/[?…]+$/, ""), LIMITS[key]);
  };
  return {
    ...input,
    ...checkAll({
      intent: () => {
        if (!Object.values(Intent).includes(input.intent)) throw new ValidationError("intent", "Choose what you are looking for");
        return input.intent;
      },
      designation: text("designation", "Tell people what you do"),
      domain: text("domain", "Choose your field"),
      interests: () => {
        const interests = boundedItems(input.interests, "interests", "interests", { count: LIMITS.interestCount, length: LIMITS.interestLength });
        if (!interests.length) throw new ValidationError("interests", "Pick at least one interest");
        return interests;
      },
      mostImpressiveBuild: text("mostImpressiveBuild", "Give people one thing to ask you about"),
      aboutMe: text("aboutMe"),
      selfDescription: () => boundedText(input.selfDescription, "selfDescription", "Current focus", LIMITS.selfDescription),
      yearsOfExperience: () => {
        const years = input.yearsOfExperience ?? null;
        if (years != null && (!Number.isInteger(years) || years < 0 || years > LIMITS.yearsOfExperience)) {
          throw new ValidationError("yearsOfExperience", `Years of experience must be a whole number from 0 to ${LIMITS.yearsOfExperience}`);
        }
        return years;
      },
      linkedinUrl: () => validateProfileLink("linkedinUrl", input.linkedinUrl),
      githubUrl: () => validateProfileLink("githubUrl", input.githubUrl),
      portfolioUrl: () => validateProfileLink("portfolioUrl", input.portfolioUrl),
    }),
  };
}
