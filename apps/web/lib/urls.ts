/** Where the app is reached from outside, for links that leave it. */
const base = () => (process.env.APP_BASE_URL || "").replace(/\/$/, "");

export const eventUrl = (eventSlug: string) => `${base()}/e/${eventSlug}`;
