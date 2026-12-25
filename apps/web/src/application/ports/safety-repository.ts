export interface ReportView {
  id: string;
  message: string;
  createdAt: Date;
  handled: boolean;
  /** Null once the reporter has deleted their account. */
  reporterName: string | null;
  reported: { id: string; name: string; removed: boolean };
}

export interface SafetyRepository {
  /** Hides two people from each other for this event; with a report, also tells its managers. */
  hide(input: { eventId: string; personId: string; hiddenId: string; report: string | null }): Promise<void>;
  /** An event's reports, those still to handle first. */
  reports(eventId: string): Promise<ReportView[]>;
  openReports(eventId: string): Promise<number>;
  markHandled(eventId: string, reportId: string): Promise<boolean>;
  /** Deletes someone's part in one event; null when they are not on it. `elsewhere`: they are still on or running another. */
  leaveEvent(eventId: string, attendeeId: string): Promise<{ email: string; elsewhere: boolean } | null>;
}

/** The person's whole account: sign-in identity and registration. */
export interface AccountDirectory {
  erase(email: string): Promise<void>;
}
