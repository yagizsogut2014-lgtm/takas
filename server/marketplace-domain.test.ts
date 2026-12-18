import { describe, expect, it } from "vitest";
import { canManageListing, canRespondToOffer, filterPublicListings, isAnnouncementVisible } from "./marketplace-domain";

const listings = [
  { id: "1", title: "Türkçe kitap seti", category: "Kitap", city: "İstanbul", status: "active", approved: true, featured: true, createdAt: new Date("2026-01-02") },
  { id: "2", title: "Basketbol topu", category: "Spor", city: "Ankara", status: "active", approved: true, featured: false, createdAt: new Date("2026-01-03") },
  { id: "3", title: "Gizli ilan", category: "Spor", city: "İzmir", status: "suspended", approved: true, featured: true, createdAt: new Date("2026-01-04") },
  { id: "4", title: "Onaysız ürün", category: "Spor", city: "İzmir", status: "active", approved: false, featured: false, createdAt: new Date("2026-01-05") },
];

describe("marketplace domain rules", () => {
  it("only exposes active and approved listings publicly", () => {
    expect(filterPublicListings(listings, {}).map(item => item.id)).toEqual(["2", "1"]);
  });
  it("searches Turkish titles case-insensitively and applies city/category filters", () => {
    expect(filterPublicListings(listings, { search: "TÜRKÇE", city: "İstanbul", category: "Kitap" }).map(item => item.id)).toEqual(["1"]);
  });
  it("sorts featured listings first when requested", () => {
    expect(filterPublicListings(listings, { sort: "featured" }).map(item => item.id)).toEqual(["1", "2"]);
  });
  it("hides inactive or expired announcements", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    expect(isAnnouncementVisible({ active: true, expiresAt: new Date("2026-12-19T00:00:00Z") }, now)).toBe(true);
    expect(isAnnouncementVisible({ active: true, expiresAt: new Date("2026-12-17T00:00:00Z") }, now)).toBe(false);
    expect(isAnnouncementVisible({ active: false }, now)).toBe(false);
  });
  it("allows only the owner or an administrator to manage a listing", () => {
    expect(canManageListing(4, 4, "user")).toBe(true);
    expect(canManageListing(4, 5, "user")).toBe(false);
    expect(canManageListing(4, 5, "admin")).toBe(true);
  });
  it("lets only the recipient respond to a pending offer", () => {
    const pending = { toUserId: 9, status: "pending" };
    expect(canRespondToOffer(pending, 9)).toBe(true);
    expect(canRespondToOffer(pending, 8)).toBe(false);
    expect(canRespondToOffer({ ...pending, status: "accepted" }, 9)).toBe(false);
  });
});
