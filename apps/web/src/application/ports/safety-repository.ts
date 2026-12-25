/** What an organiser sees of a report. Never who made it. */
export interface ReportView {
  id: string;
  message: string;
  createdAt: Date;
  handled: boolean;
  reported: { id: string; name: string; removed: boolean };
}

export interface SafetyRepository {
  /** Hides two people from each other for this event; with a report, also tells its managers. */
  hide(input: { eventId: string; personId: string; hiddenId: string; report: string | null }): Promise<void>;
  /** An event's reports, those still to handle first. Nobody reads or closes a report about themselves. */
  reports(eventId: string, readerId: string): Promise<ReportView[]>;
  openReports(eventId: string, readerId: string): Promise<number>;
  markHandled(eventId: string, readerId: string, reportId: string): Promise<boolean>;
  /** Deletes someone's part in one event; null when they are not on it. `elsewhere`: they are still on or running another. */
  leaveEvent(eventId: string, attendeeId: string): Promise<{ email: string; elsewhere: boolean } | null>;
}

/** The person's whole account: sign-in identity and registration. */
export interface AccountDirectory {
  erase(email: string): Promise<void>;
}
