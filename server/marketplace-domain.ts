export type ListingFilterItem = {
  status: string;
  approved: boolean;
  title: string;
  category: string;
  city: string;
  featured: boolean;
  createdAt: Date | string;
};

export function filterPublicListings<T extends ListingFilterItem>(
  items: T[],
  filters: { search?: string; category?: string; city?: string; sort?: "newest" | "featured" },
): T[] {
  const query = (filters.search ?? "").trim().toLocaleLowerCase("tr-TR");
  const category = filters.category && filters.category !== "Tümü" ? filters.category : undefined;
  const city = filters.city && filters.city !== "Tümü" ? filters.city : undefined;
  const visible = items.filter(item => {
    if (item.status !== "active" || !item.approved) return false;
    if (category && item.category !== category) return false;
    if (city && item.city !== city) return false;
    if (query && ![item.title, item.category, item.city].some(value => value.toLocaleLowerCase("tr-TR").includes(query))) return false;
    return true;
  });
  return visible.sort((a, b) => {
    if (filters.sort === "featured" && a.featured !== b.featured) return Number(b.featured) - Number(a.featured);
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
}

export function isAnnouncementVisible(
  announcement: { active: boolean; expiresAt?: Date | string | null },
  now = new Date(),
): boolean {
  if (!announcement.active) return false;
  if (!announcement.expiresAt) return true;
  return new Date(announcement.expiresAt).getTime() > now.getTime();
}

export function canManageListing(ownerId: number, actorId: number, actorRole: string): boolean {
  return ownerId === actorId || actorRole === "admin";
}

export function canRespondToOffer(offer: { toUserId: number; status: string }, actorId: number): boolean {
  return offer.toUserId === actorId && offer.status === "pending";
}
