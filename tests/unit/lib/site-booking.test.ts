// Booking helpers in src/lib/site.ts (owner: qa-engineer / Tess).
// Every case passes the URL explicitly, so the result does not depend on what BOOKING_URL is on disk.
import { describe, it, expect } from "vitest";
import { isBookingOpen, bookingIsExternal } from "../../../src/lib/site";

const SITE = "https://thesolojournal.example";

describe("isBookingOpen", () => {
  it("is open for a valid https URL", () => {
    expect(isBookingOpen("https://cal.com/your-name/intro")).toBe(true);
  });
  it.each([
    ["empty string", ""],
    ["http (not https)", "http://cal.com/your-name/intro"],
    ["no scheme", "cal.com/your-name/intro"],
    ["javascript: URL", "javascript:alert(1)"],
    ["https with nothing after it", "https://"],
    ["whitespace only", "   "],
    ["uppercase scheme (must be typed https://)", "HTTPS://cal.com/x"],
  ])("is Soon for %s", (_name, url) => {
    expect(isBookingOpen(url)).toBe(false);
  });
  it("is Soon for a non-string", () => {
    expect(isBookingOpen(null as unknown as string)).toBe(false);
  });
});

describe("bookingIsExternal", () => {
  it("is external for a different origin", () => {
    expect(bookingIsExternal(SITE, "https://cal.com/your-name/intro")).toBe(true);
  });
  it("is not external for the same origin", () => {
    expect(bookingIsExternal(SITE, `${SITE}/somewhere`)).toBe(false);
  });
  it("is external for a different subdomain or port", () => {
    expect(bookingIsExternal(SITE, "https://book.thesolojournal.example/x")).toBe(true);
    expect(bookingIsExternal(SITE, "https://thesolojournal.example:8443/x")).toBe(true);
  });
  it("is never external when booking is Soon (empty or non-https)", () => {
    expect(bookingIsExternal(SITE, "")).toBe(false);
    expect(bookingIsExternal(SITE, "http://cal.com/x")).toBe(false);
  });
});
