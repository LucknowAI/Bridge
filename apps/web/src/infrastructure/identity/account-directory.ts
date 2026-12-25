import { deleteUser, findUserByEmail } from "@match-maker/auth";
import { attendees } from "@match-maker/db";
import type { AccountDirectory } from "../../application/ports/safety-repository";

export class KeycloakAccountDirectory implements AccountDirectory {
  async erase(email: string): Promise<void> {
    try {
      const user = await findUserByEmail(email);
      if (user) await deleteUser(user.id);
    } catch (error) {
      // Our own data must still go; without it the leftover identity opens nothing.
      console.error("[account] the sign-in identity could not be deleted; remove it by hand", error);
    }
    await attendees.erase(email, { unlessInUse: true });
  }
}
