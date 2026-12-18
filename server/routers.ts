import { COOKIE_NAME } from "@shared/const";
import { getSessionCookieOptions } from "./_core/cookies";
import { systemRouter } from "./_core/systemRouter";
import { adminProcedure, protectedProcedure, publicProcedure, router } from "./_core/trpc";
import { TRPCError } from "@trpc/server";
import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { nanoid } from "nanoid";
import { announcements, appSettings, favorites, listings, offers, reports, users } from "../drizzle/schema";
import { getDb } from "./db";
import { storagePutPublic } from "./storage";
import { canManageListing, canRespondToOffer, filterPublicListings, isAnnouncementVisible } from "./marketplace-domain";

async function database() {
  const db = await getDb();
  if (!db) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Veritabanına şu anda ulaşılamıyor." });
  return db;
}

const categories = ["Kitap & kaynak", "Kırtasiye", "Spor ekipmanı", "Teknoloji", "Ev & yaşam", "Kıyafet", "Oyuncak", "Diğer"] as const;
const conditions = ["Yeni", "Yeni gibi", "Çok iyi", "İyi", "Kullanılmış"] as const;
const listingFields = {
  title: z.string().trim().min(3).max(160),
  category: z.enum(categories),
  condition: z.enum(conditions),
  description: z.string().trim().min(8).max(3000),
  desiredItem: z.string().trim().min(2).max(220),
  city: z.string().trim().min(2).max(80),
  district: z.string().trim().max(80).optional().default(""),
  imageUrl: z.string().max(500).optional().default(""),
};
const listingWithOwner = {
  id: listings.id,
  ownerId: listings.ownerId,
  title: listings.title,
  category: listings.category,
  condition: listings.condition,
  description: listings.description,
  desiredItem: listings.desiredItem,
  city: listings.city,
  district: listings.district,
  imageUrl: listings.imageUrl,
  status: listings.status,
  approved: listings.approved,
  featured: listings.featured,
  createdAt: listings.createdAt,
  ownerName: users.name,
};

async function getSettings() {
  const db = await database();
  const [saved] = await db.select().from(appSettings).where(eq(appSettings.id, 1)).limit(1);
  return saved ?? { id: 1, allowNewListings: true, requireApproval: false, rulesNote: "Takas öncesinde ürünün durumunu ve ayrıntılarını karşılıklı olarak doğrulayın." };
}

async function insertListing(input: z.infer<z.ZodObject<typeof listingFields>>, ownerId: number, isAdmin: boolean) {
  const db = await database();
  const settings = await getSettings();
  if (!settings.allowNewListings && !isAdmin) throw new TRPCError({ code: "FORBIDDEN", message: "Yeni ilan ekleme şu anda duraklatıldı." });
  const id = nanoid(18);
  await db.insert(listings).values({
    id,
    ownerId,
    title: input.title,
    category: input.category,
    condition: input.condition,
    description: input.description,
    desiredItem: input.desiredItem,
    city: input.city,
    district: input.district || null,
    imageUrl: input.imageUrl || null,
    approved: isAdmin || !settings.requireApproval,
    status: "active",
  });
  const [created] = await db.select(listingWithOwner).from(listings).leftJoin(users, eq(listings.ownerId, users.id)).where(eq(listings.id, id)).limit(1);
  return created;
}

async function rowsWithOwner(includeHidden = false) {
  const db = await database();
  const rows = await db.select(listingWithOwner).from(listings).leftJoin(users, eq(listings.ownerId, users.id)).orderBy(desc(listings.featured), desc(listings.createdAt));
  return includeHidden ? rows : filterPublicListings(rows, {});
}

export const appRouter = router({
  system: systemRouter,
  auth: router({
    me: publicProcedure.query(opts => opts.ctx.user),
    logout: publicProcedure.mutation(({ ctx }) => {
      const cookieOptions = getSessionCookieOptions(ctx.req);
      ctx.res.clearCookie(COOKIE_NAME, { ...cookieOptions, maxAge: -1 });
      return { success: true } as const;
    }),
  }),

  marketplace: router({
    list: publicProcedure.input(z.object({
      search: z.string().max(120).optional().default(""),
      category: z.string().max(60).optional().default("Tümü"),
      city: z.string().max(80).optional().default("Tümü"),
      sort: z.enum(["newest", "featured"]).optional().default("featured"),
    })).query(async ({ input }) => {
      const rows = await rowsWithOwner();
      return filterPublicListings(rows, input);
    }),
    announcements: publicProcedure.query(async () => {
      const db = await database();
      const rows = await db.select({ id: announcements.id, title: announcements.title, body: announcements.body, tone: announcements.tone, active: announcements.active, pinned: announcements.pinned, expiresAt: announcements.expiresAt, createdAt: announcements.createdAt })
        .from(announcements).where(eq(announcements.active, true)).orderBy(desc(announcements.pinned), desc(announcements.createdAt));
      return rows.filter(item => isAnnouncementVisible(item));
    }),
    cities: publicProcedure.query(async () => {
      const rows = await rowsWithOwner();
      return [...new Set(rows.map(item => item.city))].sort((a, b) => a.localeCompare(b, "tr"));
    }),
    mine: protectedProcedure.query(async ({ ctx }) => {
      const db = await database();
      return db.select(listingWithOwner).from(listings).leftJoin(users, eq(listings.ownerId, users.id))
        .where(eq(listings.ownerId, ctx.user.id)).orderBy(desc(listings.createdAt));
    }),
    favorites: protectedProcedure.query(async ({ ctx }) => {
      const db = await database();
      const rows = await db.select(listingWithOwner).from(favorites)
        .innerJoin(listings, eq(favorites.listingId, listings.id))
        .leftJoin(users, eq(listings.ownerId, users.id))
        .where(eq(favorites.userId, ctx.user.id)).orderBy(desc(favorites.createdAt));
      return rows;
    }),
    createListing: protectedProcedure.input(z.object(listingFields)).mutation(async ({ input, ctx }) => {
      const created = await insertListing(input, ctx.user.id, ctx.user.role === "admin");
      return { listing: created, approved: created?.approved ?? false };
    }),
    updateMyListing: protectedProcedure.input(z.object({ id: z.string().min(1).max(32), ...listingFields })).mutation(async ({ input, ctx }) => {
      const db = await database();
      const [existing] = await db.select().from(listings).where(eq(listings.id, input.id)).limit(1);
      if (!existing || !canManageListing(existing.ownerId, ctx.user.id, ctx.user.role) || existing.ownerId !== ctx.user.id && ctx.user.role !== "admin") {
        throw new TRPCError({ code: "NOT_FOUND", message: "İlan bulunamadı veya düzenleme yetkiniz yok." });
      }
      const settings = await getSettings();
      const values = {
        title: input.title, category: input.category, condition: input.condition, description: input.description,
        desiredItem: input.desiredItem, city: input.city, district: input.district || null,
        imageUrl: input.imageUrl || null, updatedAt: new Date(),
      };
      await db.update(listings).set(values).where(eq(listings.id, input.id));
      const [updated] = await db.select(listingWithOwner).from(listings).leftJoin(users, eq(listings.ownerId, users.id)).where(eq(listings.id, input.id)).limit(1);
      return { listing: updated, approved: existing.approved || ctx.user.role === "admin" || !settings.requireApproval };
    }),
    toggleFavorite: protectedProcedure.input(z.object({ listingId: z.string().min(1).max(32) })).mutation(async ({ input, ctx }) => {
      const db = await database();
      const [listing] = await db.select({ id: listings.id, status: listings.status, approved: listings.approved }).from(listings).where(eq(listings.id, input.listingId)).limit(1);
      if (!listing || listing.status === "removed") throw new TRPCError({ code: "NOT_FOUND", message: "İlan bulunamadı." });
      const [existing] = await db.select({ id: favorites.id }).from(favorites).where(and(eq(favorites.userId, ctx.user.id), eq(favorites.listingId, input.listingId))).limit(1);
      if (existing) {
        await db.delete(favorites).where(eq(favorites.id, existing.id));
        return { saved: false };
      }
      await db.insert(favorites).values({ userId: ctx.user.id, listingId: input.listingId });
      return { saved: true };
    }),
    uploadPhoto: protectedProcedure.input(z.object({ contentType: z.enum(["image/jpeg", "image/png", "image/webp"]), base64: z.string().min(16).max(7_000_000) })).mutation(async ({ input, ctx }) => {
      const bytes = Buffer.from(input.base64, "base64");
      if (bytes.length < 64 || bytes.length > 5 * 1024 * 1024) throw new TRPCError({ code: "PAYLOAD_TOO_LARGE", message: "Fotoğraf 5 MB sınırında olmalı." });
      const signatures: Record<string, boolean> = {
        "image/png": bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
        "image/jpeg": bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff,
        "image/webp": bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP",
      };
      if (!signatures[input.contentType]) throw new TRPCError({ code: "BAD_REQUEST", message: "Fotoğraf biçimi doğrulanamadı." });
      const ext = input.contentType.split("/")[1].replace("jpeg", "jpg");
      const { url } = await storagePutPublic(`listings/${ctx.user.id}-${nanoid(14)}.${ext}`, bytes, input.contentType);
      return { url };
    }),
    createOffer: protectedProcedure.input(z.object({ listingId: z.string().min(1).max(32), offeredItem: z.string().trim().min(2).max(180), note: z.string().trim().max(1000).optional().default("") })).mutation(async ({ input, ctx }) => {
      const db = await database();
      const [listing] = await db.select().from(listings).where(eq(listings.id, input.listingId)).limit(1);
      if (!listing || listing.status !== "active" || !listing.approved) throw new TRPCError({ code: "NOT_FOUND", message: "Bu ilan şu anda teklif kabul etmiyor." });
      if (listing.ownerId === ctx.user.id) throw new TRPCError({ code: "BAD_REQUEST", message: "Kendi ilanınıza teklif gönderemezsiniz." });
      const [duplicate] = await db.select({ id: offers.id }).from(offers).where(and(eq(offers.listingId, listing.id), eq(offers.fromUserId, ctx.user.id), eq(offers.status, "pending"))).limit(1);
      if (duplicate) throw new TRPCError({ code: "CONFLICT", message: "Bu ilana bekleyen bir teklifiniz var." });
      const id = nanoid(18);
      await db.insert(offers).values({ id, listingId: listing.id, fromUserId: ctx.user.id, toUserId: listing.ownerId, offeredItem: input.offeredItem, note: input.note, status: "pending" });
      return { id };
    }),
    offers: protectedProcedure.query(async ({ ctx }) => {
      const db = await database();
      const offerRows = await db.select().from(offers).where(eq(offers.fromUserId, ctx.user.id)).orderBy(desc(offers.createdAt));
      const incoming = await db.select().from(offers).where(eq(offers.toUserId, ctx.user.id)).orderBy(desc(offers.createdAt));
      const all = [...new Map([...offerRows, ...incoming].map(item => [item.id, item])).values()];
      const listingRows = await db.select({ id: listings.id, title: listings.title, imageUrl: listings.imageUrl }).from(listings);
      const userRows = await db.select({ id: users.id, name: users.name }).from(users);
      const listingMap = new Map(listingRows.map(item => [item.id, item]));
      const userMap = new Map(userRows.map(item => [item.id, item.name || "Üye"]));
      return all.map(item => ({ ...item, listingTitle: listingMap.get(item.listingId)?.title ?? "Kaldırılmış ilan", listingImage: listingMap.get(item.listingId)?.imageUrl ?? null, fromName: userMap.get(item.fromUserId) ?? "Üye", toName: userMap.get(item.toUserId) ?? "Üye", direction: item.fromUserId === ctx.user.id ? "outgoing" as const : "incoming" as const }));
    }),
    respondOffer: protectedProcedure.input(z.object({ id: z.string().min(1).max(32), status: z.enum(["accepted", "rejected", "cancelled", "completed"]) })).mutation(async ({ input, ctx }) => {
      const db = await database();
      const [offer] = await db.select().from(offers).where(eq(offers.id, input.id)).limit(1);
      if (!offer) throw new TRPCError({ code: "NOT_FOUND", message: "Teklif bulunamadı." });
      const mayReply = canRespondToOffer(offer, ctx.user.id);
      const mayCancel = offer.fromUserId === ctx.user.id && offer.status === "pending" && input.status === "cancelled";
      const mayComplete = offer.toUserId === ctx.user.id && offer.status === "accepted" && input.status === "completed";
      if (!mayReply && !mayCancel && !mayComplete) throw new TRPCError({ code: "FORBIDDEN", message: "Bu teklif üzerinde işlem yetkiniz yok." });
      await db.update(offers).set({ status: input.status, updatedAt: new Date() }).where(eq(offers.id, offer.id));
      if (input.status === "accepted") await db.update(listings).set({ status: "reserved", updatedAt: new Date() }).where(eq(listings.id, offer.listingId));
      if (input.status === "completed") await db.update(listings).set({ status: "completed", updatedAt: new Date() }).where(eq(listings.id, offer.listingId));
      return { success: true };
    }),
    report: protectedProcedure.input(z.object({ listingId: z.string().min(1).max(32), reason: z.string().trim().min(5).max(1000) })).mutation(async ({ input, ctx }) => {
      const db = await database();
      const [listing] = await db.select({ id: listings.id }).from(listings).where(eq(listings.id, input.listingId)).limit(1);
      if (!listing) throw new TRPCError({ code: "NOT_FOUND", message: "İlan bulunamadı." });
      await db.insert(reports).values({ id: nanoid(18), listingId: listing.id, reporterId: ctx.user.id, reason: input.reason });
      return { success: true };
    }),
  }),

  admin: router({
    dashboard: adminProcedure.query(async () => {
      const db = await database();
      const [allListings, allUsers, allOffers, openReports, allAnnouncements] = await Promise.all([
        db.select().from(listings), db.select({ id: users.id, name: users.name, role: users.role, createdAt: users.createdAt }).from(users),
        db.select().from(offers), db.select().from(reports).where(eq(reports.status, "open")),
        db.select().from(announcements).orderBy(desc(announcements.createdAt)),
      ]);
      return { listings: allListings, users: allUsers, offers: allOffers, openReports, announcements: allAnnouncements, settings: await getSettings() };
    }),
    listings: adminProcedure.query(() => rowsWithOwner(true)),
    announcements: adminProcedure.query(async () => {
      const db = await database();
      return db.select().from(announcements).orderBy(desc(announcements.createdAt));
    }),
    reports: adminProcedure.query(async () => {
      const db = await database();
      const rows = await db.select({ id: reports.id, listingId: reports.listingId, reporterId: reports.reporterId, reason: reports.reason, status: reports.status, createdAt: reports.createdAt, listingTitle: listings.title, reporterName: users.name })
        .from(reports).leftJoin(listings, eq(reports.listingId, listings.id)).leftJoin(users, eq(reports.reporterId, users.id)).orderBy(desc(reports.createdAt));
      return rows;
    }),
    saveAnnouncement: adminProcedure.input(z.object({ id: z.string().max(32).optional(), title: z.string().trim().min(3).max(160), body: z.string().trim().min(5).max(2000), tone: z.enum(["info", "success", "warning"]), active: z.boolean(), pinned: z.boolean(), expiresAt: z.string().datetime().nullable().optional() })).mutation(async ({ input, ctx }) => {
      const db = await database();
      const expiresAt = input.expiresAt ? new Date(input.expiresAt) : null;
      if (input.id) {
        const [existing] = await db.select({ id: announcements.id }).from(announcements).where(eq(announcements.id, input.id)).limit(1);
        if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "Duyuru bulunamadı." });
        await db.update(announcements).set({ title: input.title, body: input.body, tone: input.tone, active: input.active, pinned: input.pinned, expiresAt, updatedAt: new Date() }).where(eq(announcements.id, input.id));
        return { id: input.id };
      }
      const id = nanoid(18);
      await db.insert(announcements).values({ id, title: input.title, body: input.body, tone: input.tone, active: input.active, pinned: input.pinned, expiresAt, createdBy: ctx.user.id });
      return { id };
    }),
    deleteAnnouncement: adminProcedure.input(z.object({ id: z.string().min(1).max(32) })).mutation(async ({ input }) => {
      const db = await database();
      await db.delete(announcements).where(eq(announcements.id, input.id));
      return { success: true };
    }),
    changeListing: adminProcedure.input(z.object({ id: z.string().min(1).max(32), status: z.enum(["active", "reserved", "completed", "suspended", "removed"]).optional(), approved: z.boolean().optional(), featured: z.boolean().optional() })).mutation(async ({ input }) => {
      const db = await database();
      const [existing] = await db.select({ id: listings.id }).from(listings).where(eq(listings.id, input.id)).limit(1);
      if (!existing) throw new TRPCError({ code: "NOT_FOUND", message: "İlan bulunamadı." });
      const updates: Partial<typeof listings.$inferInsert> = { updatedAt: new Date() };
      if (input.status !== undefined) updates.status = input.status;
      if (input.approved !== undefined) updates.approved = input.approved;
      if (input.featured !== undefined) updates.featured = input.featured;
      await db.update(listings).set(updates).where(eq(listings.id, input.id));
      return { success: true };
    }),
    closeReport: adminProcedure.input(z.object({ id: z.string().min(1).max(32) })).mutation(async ({ input }) => {
      const db = await database();
      await db.update(reports).set({ status: "closed" }).where(eq(reports.id, input.id));
      return { success: true };
    }),
    saveSettings: adminProcedure.input(z.object({ allowNewListings: z.boolean(), requireApproval: z.boolean(), rulesNote: z.string().trim().max(2000) })).mutation(async ({ input }) => {
      const db = await database();
      await db.insert(appSettings).values({ id: 1, ...input }).onDuplicateKeyUpdate({ set: { ...input, updatedAt: new Date() } });
      return { success: true };
    }),
    createListing: adminProcedure.input(z.object(listingFields)).mutation(async ({ input, ctx }) => ({ listing: await insertListing(input, ctx.user.id, true) })),
  }),
});

export type AppRouter = typeof appRouter;
