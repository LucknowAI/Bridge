import { describe, expect, it, vi } from "vitest";
import { addTeamMember, changeTeamMember, updateCommunity } from "@/src/application/use-cases/manage-community";
import type { Community, CommunityRepository } from "@/src/application/ports/community-repository";
import { teamChangeRefusal } from "@/src/domain/shared/team-rules";
import type { OrganizerRole } from "@/src/domain/shared/organizer-permissions";

const member = (id: string, role: OrganizerRole) => ({ id, role });

describe("who may change the team", () => {
  it.each<[string, OrganizerRole | null, OrganizerRole | null, OrganizerRole | null, boolean]>([
    // what, actor, member's role now (null: new), new role (null: off the team), allowed
    ["owner adds an owner", "owner", null, "owner", true],
    ["owner removes another owner", "owner", "owner", null, true],
    ["admin adds an organiser", "admin", null, "organizer", true],
    ["admin removes an admin", "admin", "admin", null, true],
    ["admin adds an owner", "admin", null, "owner", false],
    ["admin makes an admin the owner", "admin", "admin", "owner", false],
    ["admin removes the owner", "admin", "owner", null, false],
    ["organiser adds an organiser", "organizer", null, "organizer", false],
    ["a stranger adds an organiser", null, null, "organizer", false],
  ])("%s", (_what, actor, now, role, allowed) => {
    const refusal = teamChangeRefusal({ actor: { id: "me", role: actor }, member: now && member("them", now), role });
    expect(refusal === null).toBe(allowed);
  });

  it("never lets anyone change themselves, so a community always keeps an owner", () => {
    expect(teamChangeRefusal({ actor: member("me", "owner"), member: member("me", "owner"), role: null })).toMatch(/Ask another/);
    expect(teamChangeRefusal({ actor: member("me", "owner"), member: member("me", "owner"), role: "organizer" })).toMatch(/Ask another/);
  });
});

describe("managing a community", () => {
  const community = { id: "c", name: "Acme", slug: "acme", city: "Lucknow", website: null } as Community;
  const setup = (roles: Record<string, OrganizerRole>) => {
    const repository = {
      member: vi.fn(async (_c: string, id: string) => roles[id] ? { id, role: roles[id] } : null),
      addMember: vi.fn(async () => true), setRole: vi.fn(async () => true), removeMember: vi.fn(async () => true), update: vi.fn(async () => {}),
    };
    return { repository, deps: { communities: repository as unknown as CommunityRepository } };
  };

  it("adds, changes and removes", async () => {
    const { repository, deps } = setup({ me: "owner", them: "organizer" });
    await addTeamMember({ community, actorId: "me", email: " New@Example.com ", role: "admin" }, deps);
    expect(repository.addMember).toHaveBeenCalledWith(expect.objectContaining({ email: "new@example.com", role: "admin" }));
    await changeTeamMember({ community, actorId: "me", memberId: "them", role: "admin" }, deps);
    expect(repository.setRole).toHaveBeenCalledWith("c", "them", "admin");
    await changeTeamMember({ community, actorId: "me", memberId: "them", role: null }, deps);
    expect(repository.removeMember).toHaveBeenCalledWith("c", "them");
  });

  it("checks the role on every change", async () => {
    const { repository, deps } = setup({ me: "organizer", them: "admin" });
    const by = { community, actorId: "me" };
    await expect(addTeamMember({ ...by, email: "a@example.com", role: "organizer" }, deps)).rejects.toThrow(/Only owners and admins/);
    await expect(changeTeamMember({ ...by, memberId: "them", role: null }, deps)).rejects.toThrow(/Only owners and admins/);
    await expect(updateCommunity({ ...by, form: { name: "X", city: "Y", website: "" } }, deps)).rejects.toThrow(/Only owners and admins/);
    await expect(changeTeamMember({ ...by, actorId: "me", memberId: "nobody", role: null }, deps)).rejects.toThrow(/not on your team/);
    for (const change of [repository.addMember, repository.removeMember, repository.update]) expect(change).not.toHaveBeenCalled();
  });

  it("refuses an unknown role and a wrong web address", async () => {
    const { deps } = setup({ me: "owner" });
    await expect(addTeamMember({ community, actorId: "me", email: "a@example.com", role: "king" }, deps)).rejects.toThrow(/Choose what they can do/);
    await expect(updateCommunity({ community, actorId: "me", form: { name: "Acme", city: "Lucknow", website: "javascript:alert(1)" } }, deps)).rejects.toThrow(/web address/);
  });
});
