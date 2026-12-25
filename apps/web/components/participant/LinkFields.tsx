import type { FormState } from "@/lib/form-state";
import { PROFILE_LINKS, type ProfileLinks } from "@/src/domain/participant/profile-links";
import { LIMITS } from "@/src/domain/shared/validation";
import { TextField } from "../ui/form";

/** One box per link people can put on their profile. */
export default function LinkFields({ state, links }: { state: FormState; links: ProfileLinks }) {
  return PROFILE_LINKS.map(({ key, label, example }) => <TextField key={key} label={key === "portfolioUrl" ? "Portfolio or website" : label} name={key} state={state}
    defaultValue={links[key]} placeholder={example} maxLength={LIMITS.link} inputMode="url" />);
}
