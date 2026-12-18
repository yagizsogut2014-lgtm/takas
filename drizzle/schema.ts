import { boolean, int, mysqlEnum, mysqlTable, text, timestamp, uniqueIndex, varchar } from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: int("id").autoincrement().primaryKey(),
  openId: varchar("openId", { length: 64 }).notNull().unique(),
  name: text("name"),
  email: varchar("email", { length: 320 }),
  loginMethod: varchar("loginMethod", { length: 64 }),
  teamRole: varchar("teamRole", { length: 64 }),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
  lastSignedIn: timestamp("lastSignedIn").defaultNow().notNull(),
});
export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

export const listings = mysqlTable("listings", {
  id: varchar("id", { length: 32 }).primaryKey(),
  ownerId: int("ownerId").notNull().references(() => users.id),
  title: varchar("title", { length: 160 }).notNull(),
  category: varchar("category", { length: 60 }).notNull(),
  condition: mysqlEnum("condition", ["Yeni", "Yeni gibi", "Çok iyi", "İyi", "Kullanılmış"]).default("İyi").notNull(),
  description: text("description").notNull(),
  desiredItem: varchar("desiredItem", { length: 220 }).notNull(),
  city: varchar("city", { length: 80 }).notNull(),
  district: varchar("district", { length: 80 }),
  imageUrl: text("imageUrl"),
  status: mysqlEnum("status", ["active", "reserved", "completed", "suspended", "removed"]).default("active").notNull(),
  approved: boolean("approved").default(true).notNull(),
  featured: boolean("featured").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const offers = mysqlTable("offers", {
  id: varchar("id", { length: 32 }).primaryKey(),
  listingId: varchar("listingId", { length: 32 }).notNull().references(() => listings.id),
  fromUserId: int("fromUserId").notNull().references(() => users.id),
  toUserId: int("toUserId").notNull().references(() => users.id),
  offeredItem: varchar("offeredItem", { length: 180 }).notNull(),
  note: text("note"),
  status: mysqlEnum("status", ["pending", "accepted", "rejected", "cancelled", "completed"]).default("pending").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const favorites = mysqlTable("favorites", {
  id: int("id").autoincrement().primaryKey(),
  userId: int("userId").notNull().references(() => users.id),
  listingId: varchar("listingId", { length: 32 }).notNull().references(() => listings.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
}, table => [uniqueIndex("favorites_user_listing_unique").on(table.userId, table.listingId)]);

export const announcements = mysqlTable("announcements", {
  id: varchar("id", { length: 32 }).primaryKey(),
  title: varchar("title", { length: 160 }).notNull(),
  body: text("body").notNull(),
  tone: mysqlEnum("tone", ["info", "success", "warning"]).default("info").notNull(),
  active: boolean("active").default(true).notNull(),
  pinned: boolean("pinned").default(true).notNull(),
  expiresAt: timestamp("expiresAt"),
  createdBy: int("createdBy").notNull().references(() => users.id),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});

export const reports = mysqlTable("reports", {
  id: varchar("id", { length: 32 }).primaryKey(),
  listingId: varchar("listingId", { length: 32 }).notNull().references(() => listings.id),
  reporterId: int("reporterId").notNull().references(() => users.id),
  reason: text("reason").notNull(),
  status: mysqlEnum("status", ["open", "closed"]).default("open").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export const appSettings = mysqlTable("appSettings", {
  id: int("id").primaryKey(),
  allowNewListings: boolean("allowNewListings").default(true).notNull(),
  requireApproval: boolean("requireApproval").default(false).notNull(),
  rulesNote: text("rulesNote"),
  updatedAt: timestamp("updatedAt").defaultNow().onUpdateNow().notNull(),
});
