/**
 * Site settings the owner can edit (Remy).
 *
 * BOOKING_URL: the link to your booking site for the free 20-minute call on /book/.
 *
 * How to fill it in:
 *   1. Set up a scheduler. Any of these work: a Google Calendar appointment schedule, Cal.com or Calendly.
 *   2. Copy the public booking link it gives you, for example "https://cal.com/your-name/intro".
 *   3. Paste it between the quotes below, then save and publish.
 *
 * The link must start with https://. Leave it empty ("") until the calendar is ready: /book/ then shows
 * "Booking opens soon", the Home page leaves out its booking section, and there is no external link anywhere.
 * Anything that is not https:// is treated the same as empty, and the build prints a warning.
 * The link is public by nature. It is not a secret.
 */
export const BOOKING_URL = "";

/** Booking is open only for a non-empty string that starts with https://. */
export function isBookingOpen(url: string = BOOKING_URL): boolean {
  return typeof url === "string" && url.startsWith("https://") && URL.canParse(url);
}
export const bookingOpen = isBookingOpen();

if (BOOKING_URL !== "" && !bookingOpen) {
  console.warn(`[site] BOOKING_URL "${BOOKING_URL}" is not a valid https:// link, so /book/ shows "Booking opens soon". Fix it in src/lib/site.ts.`);
}

/** True when the booking link leaves this site (always, for Google Calendar, Cal.com or Calendly). */
export function bookingIsExternal(siteOrigin: string, url: string = BOOKING_URL): boolean {
  if (!isBookingOpen(url)) return false;
  return new URL(url).origin !== siteOrigin;
}
