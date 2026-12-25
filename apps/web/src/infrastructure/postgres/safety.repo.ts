import { safety } from "@match-maker/db";
import type { SafetyRepository } from "../../application/ports/safety-repository";

export class PostgresSafetyRepository implements SafetyRepository {
  hide(input: Parameters<SafetyRepository["hide"]>[0]) {
    return safety.hide(input);
  }
  async reports(eventId: string, readerId: string) {
    return (await safety.reports(eventId, readerId)).map((row) => ({
      id: row.id, message: row.message, createdAt: row.created_at, handled: Boolean(row.handled_at),
      reported: { id: row.reported_id, name: row.reported_name ?? "Participant", removed: row.removed },
    }));
  }
  openReports(eventId: string, readerId: string) {
    return safety.openReports(eventId, readerId);
  }
  markHandled(eventId: string, readerId: string, reportId: string) {
    return safety.markHandled(eventId, readerId, reportId);
  }
  leaveEvent(eventId: string, attendeeId: string) {
    return safety.leaveEvent(eventId, attendeeId);
  }
}
