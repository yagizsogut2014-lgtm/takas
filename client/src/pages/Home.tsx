import { useEffect, useMemo, useState, type FormEvent } from "react";
import { toast } from "sonner";
import {
  ArrowDownUp, ArrowRight, ArrowUpRight, Bell, Check, ChevronDown, ChevronLeft, ChevronRight,
  CircleHelp, Compass, Heart, LayoutDashboard, Leaf, LogOut, MapPin, Menu, PackagePlus,
  Search, ShieldCheck, Sparkles, Tag, Trash2, X, Plus, LoaderCircle, BookOpen, Laptop,
  Shirt, Dumbbell, Home as HomeIcon, Puzzle, MoreHorizontal, SlidersHorizontal, AlertTriangle,
} from "lucide-react";
import { startLogin } from "@/const";
import { trpc } from "@/lib/trpc";

type View = "explore" | "mine" | "offers" | "favorites" | "admin";
type Listing = {
  id: string; ownerId: number; title: string; category: string; condition: string; description: string;
  desiredItem: string; city: string; district: string | null; imageUrl: string | null; status: string;
  approved: boolean; featured: boolean; createdAt: Date; ownerName: string | null;
};
type Announcement = { id: string; title: string; body: string; tone: "info" | "success" | "warning"; active: boolean; pinned: boolean; expiresAt: Date | string | null; createdAt: Date | string };
type OfferEntry = { id: string; status: string; createdAt: Date | string; offeredItem: string; note: string | null; listingTitle: string; listingImage: string | null; fromName: string; toName: string; direction: "incoming" | "outgoing" };
type ListingInput = { title: string; category: "Kitap & kaynak" | "Kırtasiye" | "Spor ekipmanı" | "Teknoloji" | "Ev & yaşam" | "Kıyafet" | "Oyuncak" | "Diğer"; condition: "Yeni" | "Yeni gibi" | "Çok iyi" | "İyi" | "Kullanılmış"; description: string; desiredItem: string; city: string; district: string; imageUrl: string };
const categories = ["Tümü", "Kitap & kaynak", "Kırtasiye", "Spor ekipmanı", "Teknoloji", "Ev & yaşam", "Kıyafet", "Oyuncak", "Diğer"];
const categoryIcon: Record<string, typeof Tag> = { "Kitap & kaynak": BookOpen, Kırtasiye: Tag, "Spor ekipmanı": Dumbbell, Teknoloji: Laptop, "Ev & yaşam": HomeIcon, Kıyafet: Shirt, Oyuncak: Puzzle, Diğer: MoreHorizontal };
const categoryEmoji: Record<string, string> = { "Kitap & kaynak": "📚", Kırtasiye: "✏️", "Spor ekipmanı": "🏀", Teknoloji: "🎧", "Ev & yaşam": "🪴", Kıyafet: "🧥", Oyuncak: "🧸", Diğer: "📦" };
const conditionLabel: Record<string, string> = { Yeni: "Sıfır", "Yeni gibi": "Yeni gibi", "Çok iyi": "Çok iyi", İyi: "İyi", Kullanılmış: "Kullanılmış" };
const statusLabel: Record<string, string> = { active: "Yayında", reserved: "Rezerve", completed: "Tamamlandı", suspended: "Askıda", removed: "Kaldırıldı", pending: "Bekliyor", accepted: "Kabul edildi", rejected: "Reddedildi", cancelled: "İptal edildi" };
const dateLabel = (value: Date | string) => new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short" }).format(new Date(value));
const initials = (name?: string | null) => (name || "Takas üyesi").trim().split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("tr-TR");
const isAdminRole = (role?: string) => role === "admin";

function Brand({ onHome }: { onHome: () => void }) {
  return <button className="brand" aria-label="Takas Noktası ana sayfa" onClick={onHome}>
    <img className="brand-mark" src="/manus-storage/public/async-images/G7rlzXrD1tvp8wKEjfLMRQ/image-2.webp" alt="" />
    <span className="brand-copy"><strong>Takas Noktası</strong><small>Değerini paylaş.</small></span>
  </button>;
}

function LoadingState({ label = "Yükleniyor…" }: { label?: string }) {
  return <div className="loading-state"><LoaderCircle size={21} className="spin" /><span>{label}</span></div>;
}

function ListingCard({ listing, isSaved, onOpen, onFavorite }: { listing: Listing; isSaved: boolean; onOpen: () => void; onFavorite: () => void }) {
  const Icon = categoryIcon[listing.category] ?? Tag;
  return <article className="listing-card">
    <button className="card-image" onClick={onOpen} aria-label={`${listing.title} ilanını görüntüle`}>
      {listing.imageUrl ? <img src={listing.imageUrl} alt={listing.title} loading="lazy" /> : <div className="image-fallback"><span>{categoryEmoji[listing.category] ?? "📦"}</span><small>{listing.category}</small></div>}
      <span className="condition-chip">{conditionLabel[listing.condition] ?? listing.condition}</span>
      {listing.featured && <span className="featured-chip"><Sparkles size={12} /> Öne çıkan</span>}
    </button>
    <div className="card-content">
      <div className="card-category"><Icon size={13} /><span>{listing.category}</span></div>
      <button className="card-title" onClick={onOpen}>{listing.title}</button>
      <p className="card-wanted"><span>Aradığı takas</span>{listing.desiredItem}</p>
      <div className="card-bottom">
        <div className="seller-meta"><span className="avatar-mini">{initials(listing.ownerName)}</span><span className="seller-copy"><b>{listing.ownerName || "Takas üyesi"}</b><small><MapPin size={11} /> {listing.city}</small></span></div>
        <button className={`favorite-button ${isSaved ? "saved" : ""}`} onClick={onFavorite} aria-label={isSaved ? "Favorilerden çıkar" : "Favoriye ekle"}><Heart size={17} fill={isSaved ? "currentColor" : "none"} /></button>
      </div>
    </div>
  </article>;
}

function ListingDialog({ initial, admin, onClose, onDone }: { initial?: Listing; admin: boolean; onClose: () => void; onDone: () => void }) {
  const utils = trpc.useUtils();
  const upload = trpc.marketplace.uploadPhoto.useMutation();
  const createMember = trpc.marketplace.createListing.useMutation();
  const createAdmin = trpc.admin.createListing.useMutation();
  const update = trpc.marketplace.updateMyListing.useMutation();
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<string>(initial?.imageUrl ?? "");
  const [error, setError] = useState("");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  const handleFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith("image/") || file.size > 12 * 1024 * 1024) { setError("JPG, PNG veya WebP fotoğraf seçin (en fazla 12 MB). "); return; }
    setError("");
    setPreview(URL.createObjectURL(file));
  };
  const compress = async (file: File) => {
    const bitmap = await createImageBitmap(file);
    const ratio = Math.min(1, 1500 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * ratio);
    canvas.height = Math.round(bitmap.height * ratio);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(result => result ? resolve(result) : reject(new Error("Fotoğraf küçültülemedi")), "image/webp", 0.82));
    if (blob.size > 5 * 1024 * 1024) throw new Error("Fotoğraf 5 MB sınırını aşıyor.");
    const data = await blob.arrayBuffer();
    let binary = "";
    new Uint8Array(data).forEach(byte => binary += String.fromCharCode(byte));
    return { contentType: "image/webp" as const, base64: btoa(binary) };
  };
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true); setError("");
    const form = event.currentTarget;
    const data = new FormData(form);
    const file = (form.elements.namedItem("photo") as HTMLInputElement).files?.[0];
    try {
      let imageUrl = initial?.imageUrl ?? "";
      if (file) imageUrl = (await upload.mutateAsync(await compress(file))).url;
      const values: ListingInput = {
        title: String(data.get("title") ?? "").trim(), category: String(data.get("category")) as ListingInput["category"],
        condition: String(data.get("condition")) as ListingInput["condition"], description: String(data.get("description") ?? "").trim(),
        desiredItem: String(data.get("desiredItem") ?? "").trim(), city: String(data.get("city") ?? "").trim(),
        district: String(data.get("district") ?? "").trim(), imageUrl,
      };
      if (initial) await update.mutateAsync({ id: initial.id, ...values });
      else if (admin) await createAdmin.mutateAsync(values);
      else await createMember.mutateAsync(values);
      await Promise.all([utils.marketplace.list.invalidate(), utils.marketplace.mine.invalidate(), utils.admin.listings.invalidate(), utils.admin.dashboard.invalidate()]);
      toast.success(initial ? "İlan güncellendi." : "İlanın kaydedildi.");
      onDone(); onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "İlan kaydedilemedi. Yeniden deneyin.");
    } finally { setBusy(false); }
  };
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="dialog listing-dialog" role="dialog" aria-modal="true" aria-labelledby="listing-dialog-title">
      <div className="dialog-head"><div><span className="eyebrow">TAKAS İLANI</span><h2 id="listing-dialog-title">{initial ? "İlanını düzenle" : "Yeni ilan oluştur"}</h2><p>Elindekini anlat, aradığın takası ekle.</p></div><button className="icon-button" onClick={onClose} aria-label="Kapat"><X size={19} /></button></div>
      <form className="listing-form" onSubmit={submit}>
        <div className="form-grid">
          <label className="form-field full"><span>İlan başlığı</span><input name="title" required minLength={3} maxLength={160} defaultValue={initial?.title} placeholder="Örn. Temiz kullanılmış çocuk bisikleti" /></label>
          <label className="form-field"><span>Kategori</span><select name="category" defaultValue={initial?.category ?? "Kitap & kaynak"}>{categories.slice(1).map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Ürün durumu</span><select name="condition" defaultValue={initial?.condition ?? "İyi"}>{["Yeni", "Yeni gibi", "Çok iyi", "İyi", "Kullanılmış"].map(item => <option key={item}>{item}</option>)}</select></label>
          <label className="form-field"><span>Şehir</span><input name="city" required minLength={2} maxLength={80} defaultValue={initial?.city} placeholder="İstanbul" /></label>
          <label className="form-field"><span>İlçe <small>İsteğe bağlı</small></span><input name="district" maxLength={80} defaultValue={initial?.district ?? ""} placeholder="Kadıköy" /></label>
          <label className="form-field full"><span>Açıklama</span><textarea name="description" required minLength={8} maxLength={3000} defaultValue={initial?.description} placeholder="Ürünün durumu, kullanımı ve varsa önemli ayrıntıları…" rows={4} /></label>
          <label className="form-field full"><span>Ne ile takas etmek istersin?</span><input name="desiredItem" required minLength={2} maxLength={220} defaultValue={initial?.desiredItem} placeholder="Örn. 5. sınıf kaynak kitapları veya masa lambası" /></label>
          <label className="form-field full"><span>Ürün fotoğrafı <small>İsteğe bağlı · en fazla 5 MB</small></span>
            <span className="photo-input-row">{preview ? <img src={preview} alt="İlan fotoğrafı önizlemesi" /> : <span className="photo-empty"><PackagePlus size={19} /></span>}<input name="photo" type="file" accept="image/jpeg,image/png,image/webp" onChange={event => handleFile(event.target.files?.[0])} /></span>
          </label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
        <div className="dialog-actions"><button className="btn btn-quiet" type="button" onClick={onClose}>Vazgeç</button><button className="btn btn-primary" disabled={busy}>{busy ? <LoaderCircle size={16} className="spin" /> : <Plus size={16} />}{busy ? "Kaydediliyor…" : initial ? "Değişiklikleri kaydet" : "İlanı yayımla"}</button></div>
      </form>
    </section>
  </div>;
}

function DetailDialog({ listing, saved, signedIn, onClose, onFavorite, onOffer, onEdit, onReport, admin }: { listing: Listing; saved: boolean; signedIn: boolean; onClose: () => void; onFavorite: () => void; onOffer: () => void; onEdit: () => void; onReport: () => void; admin: boolean }) {
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="dialog detail-dialog" role="dialog" aria-modal="true">
    <button className="detail-close icon-button" onClick={onClose} aria-label="Kapat"><X size={19} /></button>
    <div className="detail-image">{listing.imageUrl ? <img src={listing.imageUrl} alt={listing.title} /> : <div className="image-fallback"><span>{categoryEmoji[listing.category] ?? "📦"}</span><small>{listing.category}</small></div>}</div>
    <div className="detail-copy"><div className="card-category"><Tag size={13} /> {listing.category} <span className="condition-chip inline">{conditionLabel[listing.condition] ?? listing.condition}</span></div>
      <h2>{listing.title}</h2><div className="detail-location"><MapPin size={15} /> {listing.district ? `${listing.district}, ` : ""}{listing.city} <span>·</span> {dateLabel(listing.createdAt)}</div>
      <p className="detail-description">{listing.description}</p>
      <div className="wanted-box"><span>TAKAS BEKLENTİSİ</span><strong>{listing.desiredItem}</strong></div>
      <div className="detail-owner"><span className="avatar-mini large">{initials(listing.ownerName)}</span><span><b>{listing.ownerName || "Takas üyesi"}</b><small>Takas Noktası üyesi</small></span><ShieldCheck size={17} /></div>
      <div className="detail-actions">{admin && <button className="btn btn-quiet" onClick={onEdit}>Düzenle</button>}{signedIn && <button className="btn btn-quiet" onClick={onFavorite}><Heart size={16} fill={saved ? "currentColor" : "none"} />{saved ? "Favoride" : "Favori"}</button>}{listing.status === "active" && signedIn && listing.ownerId !== -1 && <button className="btn btn-primary" onClick={onOffer}><ArrowDownUp size={16} /> Takas teklifi</button>}{signedIn && !admin && <button className="detail-report" onClick={onReport}>Bildir</button>}</div>
    </div>
  </section></div>;
}

function OfferDialog({ listing, onClose, onDone }: { listing: Listing; onClose: () => void; onDone: () => void }) {
  const mutation = trpc.marketplace.createOffer.useMutation();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError("");
    const data = new FormData(event.currentTarget);
    try {
      await mutation.mutateAsync({ listingId: listing.id, offeredItem: String(data.get("offeredItem") ?? "").trim(), note: String(data.get("note") ?? "").trim() });
      toast.success("Teklifin ilan sahibine iletildi."); onDone(); onClose();
    } catch (err) { setError(err instanceof Error ? err.message : "Teklif gönderilemedi."); } finally { setBusy(false); }
  };
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="dialog small-dialog" role="dialog" aria-modal="true"><div className="dialog-head"><div><span className="eyebrow">TAKAS TEKLİFİ</span><h2>{listing.title}</h2><p>Karşılığında ne sunacağını yaz.</p></div><button className="icon-button" onClick={onClose} aria-label="Kapat"><X size={19} /></button></div><form className="listing-form" onSubmit={submit}><label className="form-field"><span>Sunacağın ürün</span><input name="offeredItem" required minLength={2} maxLength={180} placeholder="Örn. Çocuk bisikleti" /></label><label className="form-field"><span>Not <small>İsteğe bağlı</small></span><textarea name="note" maxLength={1000} rows={3} placeholder="Ürünün durumu veya takas ayrıntısı…" /></label>{error && <p className="form-error">{error}</p>}<div className="dialog-actions"><button className="btn btn-quiet" type="button" onClick={onClose}>Vazgeç</button><button className="btn btn-primary" disabled={busy}>{busy ? "Gönderiliyor…" : "Teklif gönder"}</button></div></form></section></div>;
}

function ReportDialog({ listing, onClose, onDone }: { listing: Listing; onClose: () => void; onDone: () => void }) {
  const mutation = trpc.marketplace.report.useMutation();
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    try { await mutation.mutateAsync({ listingId: listing.id, reason: String(data.get("reason") ?? "").trim() }); toast.success("Bildirimin yönetime iletildi."); onDone(); onClose(); }
    catch { toast.error("Bildirim gönderilemedi."); }
  };
  return <div className="modal-backdrop" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}><section className="dialog small-dialog" role="dialog" aria-modal="true"><div className="dialog-head"><div><span className="eyebrow">GÜVENLİ TOPLULUK</span><h2>İlanı bildir</h2><p>{listing.title}</p></div><button className="icon-button" onClick={onClose} aria-label="Kapat"><X size={19} /></button></div><form className="listing-form" onSubmit={submit}><label className="form-field"><span>Bildirim nedeni</span><textarea name="reason" required minLength={5} maxLength={1000} rows={4} placeholder="Sorunu kısaca anlat…" /></label><div className="dialog-actions"><button type="button" className="btn btn-quiet" onClick={onClose}>Vazgeç</button><button className="btn btn-primary">Bildirimi gönder</button></div></form></section></div>;
}

function AnnouncementsManager({ items, refresh }: { items: Announcement[]; refresh: () => void }) {
  const utils = trpc.useUtils();
  const save = trpc.admin.saveAnnouncement.useMutation({ onSuccess: async () => { await Promise.all([utils.admin.announcements.invalidate(), utils.admin.dashboard.invalidate(), utils.marketplace.announcements.invalidate()]); toast.success("Duyuru yayımlandı."); refresh(); } });
  const remove = trpc.admin.deleteAnnouncement.useMutation({ onSuccess: async () => { await Promise.all([utils.admin.announcements.invalidate(), utils.admin.dashboard.invalidate(), utils.marketplace.announcements.invalidate()]); toast.success("Duyuru kaldırıldı."); } });
  const [editing, setEditing] = useState<string | null>(null);
  const current = items.find(item => item.id === editing);
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); const data = new FormData(event.currentTarget);
    const expires = String(data.get("expiresAt") ?? "");
    save.mutate({ id: editing ?? undefined, title: String(data.get("title") ?? "").trim(), body: String(data.get("body") ?? "").trim(), tone: String(data.get("tone") ?? "info") as "info" | "success" | "warning", active: data.get("active") === "on", pinned: true, expiresAt: expires ? new Date(`${expires}T23:59:59`).toISOString() : null });
    if (editing) setEditing(null);
    event.currentTarget.reset();
  };
  return <div className="admin-announcement-grid"><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">SİTE GENELİ</span><h3>{editing ? "Duyuruyu düzenle" : "Yeni duyuru yayımla"}</h3></div><Bell size={18} /></div><p className="admin-card-note">Yayınlanan duyuru, siteye giren ziyaretçilere de aynı şekilde gösterilir.</p><form className="admin-form" onSubmit={submit}><label className="form-field"><span>Başlık</span><input name="title" required minLength={3} maxLength={160} defaultValue={current?.title ?? ""} placeholder="Örn. Yeni takas dönemi başladı" /></label><label className="form-field"><span>Duyuru metni</span><textarea name="body" required minLength={5} maxLength={2000} rows={4} defaultValue={current?.body ?? ""} placeholder="Üyelere ve ziyaretçilere göstermek istediğiniz mesaj…" /></label><div className="form-grid compact"><label className="form-field"><span>Görünüm</span><select name="tone" defaultValue={current?.tone ?? "info"}><option value="info">Bilgi</option><option value="success">Olumlu</option><option value="warning">Önemli</option></select></label><label className="form-field"><span>Son gösterim günü <small>İsteğe bağlı</small></span><input type="date" name="expiresAt" defaultValue={current?.expiresAt ? new Date(current.expiresAt).toISOString().slice(0, 10) : ""} /></label></div><label className="check-line"><input type="checkbox" name="active" defaultChecked={current?.active ?? true} /> Hemen yayımla</label><div className="dialog-actions left-actions">{editing && <button className="btn btn-quiet" type="button" onClick={() => setEditing(null)}>İptal</button>}<button className="btn btn-primary" disabled={save.isPending}><Plus size={16} />{save.isPending ? "Kaydediliyor…" : editing ? "Duyuruyu güncelle" : "Duyuruyu yayımla"}</button></div></form></section><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">YAYIN YÖNETİMİ</span><h3>Duyurular <span className="count-pill">{items.length}</span></h3></div></div><div className="announcement-list">{items.length ? items.map(item => <article className={`announcement-item ${item.active ? "" : "inactive"}`} key={item.id}><div className={`announcement-tone ${item.tone}`}><Bell size={16} /></div><div className="announcement-item-copy"><div><b>{item.title}</b><span className={`status-pill ${item.active ? "green" : "gray"}`}>{item.active ? "Yayında" : "Taslak"}</span></div><p>{item.body}</p><small>{dateLabel(item.createdAt)}{item.expiresAt && ` · ${dateLabel(item.expiresAt)} tarihine kadar`}</small></div><div className="announcement-item-actions"><button className="text-action" onClick={() => { setEditing(item.id); window.scrollTo({ top: 0, behavior: "smooth" }); }}>Düzenle</button><button className="danger-icon" onClick={() => { if (window.confirm("Bu duyuru tamamen kaldırılsın mı?")) remove.mutate({ id: item.id }); }} aria-label="Duyuruyu kaldır"><Trash2 size={15} /></button></div></article>) : <div className="empty-small"><Bell size={21} /><b>Henüz duyuru yok</b><span>İlk duyurunu ekle; yayımlandığında ana sayfada da görünür.</span></div>}</div></section></div>;
}

function AdminPanel() {
  const utils = trpc.useUtils();
  const dash = trpc.admin.dashboard.useQuery(undefined, { staleTime: 10_000 });
  const listingQuery = trpc.admin.listings.useQuery(undefined, { staleTime: 10_000 });
  const announcementQuery = trpc.admin.announcements.useQuery(undefined, { staleTime: 10_000 });
  const reportQuery = trpc.admin.reports.useQuery(undefined, { staleTime: 10_000 });
  const [tab, setTab] = useState("overview");
  const [term, setTerm] = useState("");
  const updateListing = trpc.admin.changeListing.useMutation({ onSuccess: async () => { await Promise.all([utils.admin.listings.invalidate(), utils.admin.dashboard.invalidate(), utils.marketplace.list.invalidate()]); toast.success("İlan durumu güncellendi."); } });
  const closeReport = trpc.admin.closeReport.useMutation({ onSuccess: async () => { await Promise.all([utils.admin.reports.invalidate(), utils.admin.dashboard.invalidate()]); toast.success("Bildirim kapatıldı."); } });
  const saveSettings = trpc.admin.saveSettings.useMutation({ onSuccess: async () => { await utils.admin.dashboard.invalidate(); toast.success("Platform ayarları kaydedildi."); } });
  const tabs = [{ id: "overview", label: "Genel bakış" }, { id: "listings", label: "İlanlar" }, { id: "announcements", label: "Duyurular" }, { id: "reports", label: "Bildirimler" }, { id: "settings", label: "Ayarlar" }];
  if (dash.isLoading || listingQuery.isLoading || announcementQuery.isLoading || reportQuery.isLoading) return <LoadingState label="Yönetim paneli hazırlanıyor…" />;
  if (dash.error || listingQuery.error || announcementQuery.error || reportQuery.error || !dash.data || !listingQuery.data || !announcementQuery.data || !reportQuery.data) return <div className="error-panel"><AlertTriangle size={21} /><b>Yönetim verileri yüklenemedi.</b><button className="btn btn-quiet" onClick={() => { void dash.refetch(); void listingQuery.refetch(); }}>Yeniden dene</button></div>;
  const data = dash.data;
  const visibleListings = listingQuery.data.filter(item => item.status !== "removed");
  const filtered = listingQuery.data.filter(item => [item.title, item.category, item.city, item.ownerName ?? ""].some(value => value.toLocaleLowerCase("tr-TR").includes(term.toLocaleLowerCase("tr-TR"))));
  const counts = [
    { icon: PackagePlus, label: "Toplam ilan", value: visibleListings.length, note: `${visibleListings.filter(item => item.approved && item.status === "active").length} yayında` },
    { icon: ArrowDownUp, label: "Takas teklifi", value: data.offers.length, note: `${data.offers.filter(item => item.status === "pending").length} yanıt bekliyor` },
    { icon: Bell, label: "Aktif duyuru", value: data.announcements.filter(item => item.active).length, note: "Site genelinde görünür" },
    { icon: ShieldCheck, label: "Açık bildirim", value: data.openReports.length, note: `${data.users.length} üye kaydı` },
  ];
  const saveSettingsForm = (event: FormEvent<HTMLFormElement>) => { event.preventDefault(); const form = new FormData(event.currentTarget); saveSettings.mutate({ allowNewListings: form.get("allowNewListings") === "on", requireApproval: form.get("requireApproval") === "on", rulesNote: String(form.get("rulesNote") ?? "").trim() }); };
  return <section className="admin-view">
    <header className="admin-heading"><div><span className="eyebrow admin-eyebrow"><ShieldCheck size={13} /> YÖNETİCİ ALANI</span><h1>İşler yolunda mı?</h1><p>İlanları, duyuruları ve topluluğu tek yerden yönet.</p></div><div className="admin-heading-icon"><LayoutDashboard size={23} /></div></header>
    <div className="admin-stats">{counts.map(item => <div className="admin-stat" key={item.label}><span className="admin-stat-icon"><item.icon size={18} /></span><span><small>{item.label}</small><b>{item.value}</b><em>{item.note}</em></span></div>)}</div>
    <div className="admin-tabs" role="tablist">{tabs.map(item => <button key={item.id} className={tab === item.id ? "active" : ""} onClick={() => setTab(item.id)} role="tab" aria-selected={tab === item.id}>{item.label}{item.id === "reports" && data.openReports.length > 0 && <span className="tab-dot" />}</button>)}</div>
    {tab === "overview" && <div className="admin-overview-grid"><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">SON EKLENENLER</span><h3>İlan akışı</h3></div><button className="text-action" onClick={() => setTab("listings")}>Tümünü gör <ArrowRight size={13} /></button></div><div className="recent-list">{listingQuery.data.slice(0, 5).map(item => <div className="recent-row" key={item.id}><span className="recent-thumb">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : categoryEmoji[item.category] ?? "📦"}</span><span className="recent-copy"><b>{item.title}</b><small>{item.ownerName || "Üye"} · {item.city}</small></span><span className={`status-pill ${item.status === "active" && item.approved ? "green" : "amber"}`}>{item.approved ? (statusLabel[item.status] ?? item.status) : "Onay bekliyor"}</span></div>)}</div></section><section className="admin-card"><div className="admin-card-head"><div><span className="eyebrow">TOPLULUK</span><h3>Şu an neler oluyor?</h3></div><Sparkles size={18} /></div><div className="overview-pulse"><div><span className="pulse-number">{data.users.length}</span><span>kayıtlı üye</span></div><div><span className="pulse-number">{data.offers.filter(item => item.status === "accepted" || item.status === "completed").length}</span><span>sonuçlanan takas</span></div><div><span className="pulse-number">{data.listings.filter(item => item.featured).length}</span><span>öne çıkarılan ilan</span></div></div><div className="soft-note"><Leaf size={17} /><span>Her takas, bir eşyanın yeniden değerlendirilmesi demek.</span></div></section><section className="admin-card admin-callout"><span className="callout-icon"><Bell size={19} /></span><div><b>Duyurular tüm sitede görünür</b><p>Tek bir duyuruyu admin panelinden yayımla; ana sayfadaki ortak duyuru alanı otomatik güncellensin.</p></div><button className="btn btn-primary" onClick={() => setTab("announcements")}>Duyuru yönet</button></section></div>}
    {tab === "listings" && <section className="admin-card table-card"><div className="admin-card-head"><div><span className="eyebrow">İÇERİK MODERASYONU</span><h3>İlan yönetimi <span className="count-pill">{listingQuery.data.length}</span></h3></div><label className="table-search"><Search size={15} /><input value={term} onChange={event => setTerm(event.target.value)} placeholder="İlan, üye veya şehir ara" /></label></div><div className="responsive-table"><table><thead><tr><th>Ürün</th><th>Üye / şehir</th><th>Durum</th><th>Yönetim</th></tr></thead><tbody>{filtered.map(item => <tr key={item.id}><td><div className="table-product"><span className="table-thumb">{item.imageUrl ? <img src={item.imageUrl} alt="" /> : categoryEmoji[item.category] ?? "📦"}</span><span><b>{item.title}</b><small>{item.category} · {dateLabel(item.createdAt)}</small></span></div></td><td>{item.ownerName || "Üye"}<small className="table-sub">{item.city}</small></td><td><span className={`status-pill ${item.status === "active" && item.approved ? "green" : item.status === "suspended" ? "red" : "amber"}`}>{item.approved ? (statusLabel[item.status] ?? item.status) : "Onay bekliyor"}</span>{item.featured && <span className="status-pill amber">Öne çıkan</span>}</td><td><div className="table-actions">{!item.approved && <button className="mini-action approve" onClick={() => updateListing.mutate({ id: item.id, approved: true, status: "active" })}>Onayla</button>}{item.status !== "suspended" && item.status !== "removed" ? <button className="mini-action" onClick={() => updateListing.mutate({ id: item.id, status: "suspended" })}>Askıya al</button> : item.status === "suspended" ? <button className="mini-action approve" onClick={() => updateListing.mutate({ id: item.id, status: "active" })}>Yayına al</button> : <button className="mini-action" onClick={() => updateListing.mutate({ id: item.id, status: "active" })}>Geri getir</button>}<button className="mini-action" onClick={() => updateListing.mutate({ id: item.id, featured: !item.featured })}>{item.featured ? "Vurguyu al" : "Öne çıkar"}</button>{item.status !== "removed" && <button className="danger-icon" onClick={() => { if (window.confirm("Bu ilan kaldırılmış olarak işaretlensin mi?")) updateListing.mutate({ id: item.id, status: "removed" }); }} aria-label="İlanı kaldır"><Trash2 size={14} /></button>}</div></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="empty-small">Aramanla eşleşen ilan bulunamadı.</div>}</div></section>}
    {tab === "announcements" && <AnnouncementsManager items={announcementQuery.data} refresh={() => void utils.admin.dashboard.invalidate()} />}
    {tab === "reports" && <section className="admin-card table-card"><div className="admin-card-head"><div><span className="eyebrow">TOPLULUK GÜVENLİĞİ</span><h3>İlan bildirimleri <span className="count-pill">{reportQuery.data.filter(item => item.status === "open").length}</span></h3></div></div>{reportQuery.data.length ? <div className="report-list">{reportQuery.data.map(item => <article className={`report-row ${item.status === "closed" ? "resolved" : ""}`} key={item.id}><span className="report-icon"><AlertTriangle size={17} /></span><div><b>{item.listingTitle || "Kaldırılmış ilan"}</b><p>{item.reason}</p><small>{item.reporterName || "Üye"} · {dateLabel(item.createdAt)}</small></div>{item.status === "open" ? <button className="btn btn-quiet" onClick={() => closeReport.mutate({ id: item.id })}><Check size={15} /> Kapat</button> : <span className="status-pill gray">Kapalı</span>}</article>)}</div> : <div className="empty-small"><ShieldCheck size={22} /><b>Bildirim yok</b><span>Yeni raporlar bu alanda listelenir.</span></div>}</section>}
    {tab === "settings" && <section className="admin-card settings-card"><div className="admin-card-head"><div><span className="eyebrow">PLATFORM TERCİHLERİ</span><h3>İlan ve topluluk ayarları</h3></div><SlidersHorizontal size={18} /></div><form className="admin-form" onSubmit={saveSettingsForm}><label className="setting-toggle"><span><b>Yeni ilan eklemeye izin ver</b><small>Kapalı olduğunda üyeler yeni ilan yayımlayamaz.</small></span><input type="checkbox" name="allowNewListings" defaultChecked={dash.data.settings.allowNewListings} /></label><label className="setting-toggle"><span><b>İlanları yayına almadan önce onayla</b><small>Üye ilanları admin onayına düşer; admin ilanları hemen görünür.</small></span><input type="checkbox" name="requireApproval" defaultChecked={dash.data.settings.requireApproval} /></label><label className="form-field"><span>Topluluk güvenlik notu</span><textarea name="rulesNote" rows={4} maxLength={2000} defaultValue={dash.data.settings.rulesNote ?? ""} placeholder="Takas öncesi ürünleri doğrulayın; kişisel bilgileri herkese açık paylaşmayın." /></label><div className="dialog-actions left-actions"><button className="btn btn-primary" disabled={saveSettings.isPending}>{saveSettings.isPending ? "Kaydediliyor…" : "Ayarları kaydet"}</button></div></form></section>}
  </section>;
}

export default function Home() {
  const auth = useAuthState();
  const user = auth.user;
  const admin = isAdminRole(user?.role);
  const [view, setView] = useState<View>("explore");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("Tümü");
  const [city, setCity] = useState("Tümü");
  const [sort, setSort] = useState<"newest" | "featured">("featured");
  const [activeListing, setActiveListing] = useState<Listing | null>(null);
  const [editListing, setEditListing] = useState<Listing | undefined>();
  const [offerListing, setOfferListing] = useState<Listing | null>(null);
  const [reportListing, setReportListing] = useState<Listing | null>(null);
  const [showNewListing, setShowNewListing] = useState(false);
  const utils = trpc.useUtils();
  const feed = trpc.marketplace.list.useQuery({ search, category, city, sort }, { staleTime: 10_000 });
  const cityQuery = trpc.marketplace.cities.useQuery(undefined, { staleTime: 60_000 });
  const announcementQuery = trpc.marketplace.announcements.useQuery(undefined, { staleTime: 20_000 });
  const mine = trpc.marketplace.mine.useQuery(undefined, { enabled: !!user && view === "mine" });
  const favoriteQuery = trpc.marketplace.favorites.useQuery(undefined, { enabled: !!user });
  const offersQuery = trpc.marketplace.offers.useQuery(undefined, { enabled: !!user && view === "offers" });
  const favorite = trpc.marketplace.toggleFavorite.useMutation({ onSuccess: async () => { await Promise.all([utils.marketplace.favorites.invalidate(), utils.marketplace.list.invalidate()]); toast.success("Favoriler güncellendi."); } });
  const respond = trpc.marketplace.respondOffer.useMutation({ onSuccess: async () => { await Promise.all([utils.marketplace.offers.invalidate(), utils.marketplace.mine.invalidate(), utils.marketplace.list.invalidate()]); toast.success("Teklif durumu güncellendi."); } });
  const favoriteIds = useMemo(() => new Set((favoriteQuery.data ?? []).map(item => item.id)), [favoriteQuery.data]);
  useEffect(() => { if (view === "admin" && !admin) setView("explore"); }, [admin, view]);
  const go = (next: View) => {
    if ((next === "mine" || next === "offers" || next === "favorites") && !user) { startLogin(); return; }
    if (next === "admin" && !admin) { toast.error("Yönetim alanına erişim izniniz yok."); return; }
    setView(next); window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const invalidateOffer = async () => { await Promise.all([utils.marketplace.offers.invalidate(), utils.marketplace.list.invalidate()]); };
  const openCreate = () => { if (!user) { startLogin(); return; } setShowNewListing(true); };
  const listings = feed.data ?? [];
  const currentListings = view === "mine" ? mine.data ?? [] : view === "favorites" ? favoriteQuery.data ?? [] : listings;
  const activeAnnouncements = announcementQuery.data ?? [];
  const navItems: { id: View; label: string; icon: typeof Compass }[] = [
    { id: "explore", label: "Keşfet", icon: Compass }, { id: "mine", label: "İlanlarım", icon: PackagePlus },
    { id: "offers", label: "Teklifler", icon: ArrowDownUp }, { id: "favorites", label: "Favoriler", icon: Heart },
  ];
  const pageTitle = view === "mine" ? "İlanlarım" : view === "favorites" ? "Kaydettiklerim" : "Takas ilanları";
  const intro = view === "mine" ? "Paylaştığın ilanları buradan düzenle ve takip et." : view === "favorites" ? "Gözün üzerinde olsun dediklerin burada." : "Aradığın şey, bir başkasının kullanmadığı eşya olabilir.";
  const toggleFavorite = (item: Listing) => { if (!user) { startLogin(); return; } favorite.mutate({ listingId: item.id }); };

  return <div className="app-shell">
    <aside className="sidebar"><Brand onHome={() => go("explore")} /><div className="sidebar-kicker">PAZAR YERİ</div><nav className="side-nav">{navItems.map(item => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => go(item.id)}><item.icon size={18} /><span>{item.label}</span>{item.id === "favorites" && favoriteQuery.data?.length ? <small className="nav-count">{favoriteQuery.data.length}</small> : null}</button>)}{admin && <><div className="sidebar-kicker admin-kicker">YÖNETİM</div><button className={`admin-nav ${view === "admin" ? "active" : ""}`} onClick={() => go("admin")}><ShieldCheck size={18} /><span>Admin paneli</span><ArrowUpRight size={15} className="nav-arrow" /></button></>}</nav><div className="sidebar-bottom"><div className="sidebar-note"><span className="note-mark"><Leaf size={16} /></span><b>Eşyaya ikinci bir şans.</b><p>Paylaş, değerlendir, yeniden kullan.</p></div><div className="sidebar-user">{user ? <><span className="user-avatar">{initials(user.name)}</span><span className="user-copy"><b>{user.name || "Takas üyesi"}</b><small>{admin ? "Yönetici" : "Üye hesabı"}</small></span><button className="logout-button" onClick={() => auth.logout()} title="Çıkış yap"><LogOut size={16} /></button></> : <><span className="user-avatar guest"><Compass size={16} /></span><span className="user-copy"><b>Misafir görünümü</b><small>Giriş yapıp takasa katıl</small></span><button className="login-mini" onClick={() => startLogin()}>Giriş</button></>}</div></div></aside>
    <main className="main-area">
      <header className="topbar"><div className="mobile-brand"><Brand onHome={() => go("explore")} /></div><div className="breadcrumb"><span className="breadcrumb-dot" />{view === "admin" ? "Yönetim paneli" : view === "explore" ? "Türkiye geneli takas" : view === "offers" ? "Takas hareketleri" : pageTitle}</div><label className="top-search"><Search size={17} /><input aria-label="İlanlarda ara" value={search} onChange={event => { setSearch(event.target.value); if (view !== "explore") setView("explore"); }} onKeyDown={event => { if (event.key === "Enter") { setView("explore"); document.getElementById("listing-search")?.focus(); } }} placeholder="Ne arıyorsun?" /></label><div className="top-actions">{user ? <><span className="top-user-name">{user.name?.split(" ")[0] || "Hesabım"}</span><button className="user-avatar top-avatar" onClick={() => auth.logout()} title="Çıkış yap"><LogOut size={15} /></button></> : <button className="btn btn-quiet top-login" onClick={() => startLogin()}>Giriş yap</button>}<button className="btn btn-primary top-create" onClick={openCreate}><Plus size={16} /><span>İlan ekle</span></button></div></header>
      {activeAnnouncements.length > 0 && <div className="site-announcements" aria-label="Site duyuruları">{activeAnnouncements.slice(0, 2).map(item => <article className={`site-announcement ${item.tone}`} key={item.id}><span className="announcement-symbol"><Bell size={16} /></span><span className="announcement-content"><b>{item.title}</b><span>{item.body}</span></span><span className="announcement-badge">DUYURU</span></article>)}</div>}
      {view === "admin" && admin ? <AdminPanel /> : view === "offers" ? <OffersView data={offersQuery.data as OfferEntry[] | undefined} loading={offersQuery.isLoading} onRespond={(id, status) => respond.mutate({ id, status })} /> : view === "explore" ? <>
        <section className="hero"><img className="hero-photo" src="/manus-storage/public/async-images/G7rlzXrD1tvp8wKEjfLMRQ/image-1.webp" alt="Yeniden değerlendirilebilecek gündelik eşyalar" /><div className="hero-scrim" /><div className="hero-content"><span className="hero-eyebrow"><span /> DAHA AZ ATIK, DAHA ÇOK DEĞER</span><h1>Bir eşyanın hikâyesi<br /><em>burada devam eder.</em></h1><p>Kullanmadığını paylaş; aradığın şey belki bir başkasının rafında bekliyordur.</p><div className="hero-actions"><button className="btn btn-lime" onClick={openCreate}><Plus size={16} /> İlanını paylaş</button><button className="hero-link" onClick={() => document.getElementById("discover")?.scrollIntoView({ behavior: "smooth" })}>İlanları keşfet <ArrowRight size={15} /></button></div></div><div className="hero-stamp"><ArrowDownUp size={16} /><span>Takasla<br />yenile</span></div></section>
        <section className="benefit-row"><div><span className="benefit-icon"><MapPin size={17} /></span><span><b>Türkiye'nin her yerinden</b><small>Yakınındaki takasları keşfet</small></span></div><div><span className="benefit-icon"><ArrowDownUp size={17} /></span><span><b>Para değil, karşılıklı değer</b><small>Eşyanı ihtiyacınla değiştir</small></span></div><div><span className="benefit-icon"><ShieldCheck size={17} /></span><span><b>Topluluk gözetiminde</b><small>İlanlar ve üyeler yönetilir</small></span></div></section>
        <section id="discover" className="discover-section"><div className="section-heading"><div><span className="eyebrow">YENİ BİR ŞEY BUL</span><h2>Keşfet, takas et, <em>yenile.</em></h2><p>Aradığını bul; elindekine de yeni bir sahip bulalım.</p></div><button className="text-action desktop-only" onClick={() => setSort(sort === "featured" ? "newest" : "featured")}>Sırala: {sort === "featured" ? "Önerilen" : "En yeni"} <ChevronDown size={14} /></button></div>
          <div className="search-tools"><label className="discover-search"><Search size={16} /><input id="listing-search" value={search} onChange={event => setSearch(event.target.value)} placeholder="Kitap, bisiklet, kulaklık…" /></label><label className="select-filter"><MapPin size={15} /><select aria-label="Şehre göre filtrele" value={city} onChange={event => setCity(event.target.value)}><option value="Tümü">Tüm şehirler</option>{(cityQuery.data ?? []).map(item => <option key={item} value={item}>{item}</option>)}</select><ChevronDown size={14} /></label><button className="sort-toggle mobile-sort" onClick={() => setSort(sort === "featured" ? "newest" : "featured")}><ArrowDownUp size={15} /> Sırala</button></div>
          <div className="category-rail" role="group" aria-label="Kategori filtresi">{categories.map(item => { const Icon = categoryIcon[item] ?? Compass; return <button key={item} className={category === item ? "selected" : ""} onClick={() => setCategory(item)}><Icon size={14} />{item}</button>; })}</div>
          <div className="results-line"><span><b>{listings.length}</b> ilan gösteriliyor</span>{(search || category !== "Tümü" || city !== "Tümü") && <button className="clear-filters" onClick={() => { setSearch(""); setCategory("Tümü"); setCity("Tümü"); }}>Filtreleri temizle <X size={13} /></button>}</div>
          {feed.isLoading ? <LoadingState label="İlanlar getiriliyor…" /> : feed.error ? <div className="error-panel"><CircleHelp size={20} /><span>İlanlar yüklenemedi. Bağlantını kontrol edip tekrar dene.</span><button className="btn btn-quiet" onClick={() => void feed.refetch()}>Yeniden dene</button></div> : listings.length ? <div className="listing-grid">{listings.map(item => <ListingCard key={item.id} listing={item} isSaved={favoriteIds.has(item.id)} onOpen={() => setActiveListing(item)} onFavorite={() => toggleFavorite(item)} />)}</div> : <EmptyListings filtered={Boolean(search || category !== "Tümü" || city !== "Tümü")} onCreate={openCreate} onReset={() => { setSearch(""); setCategory("Tümü"); setCity("Tümü"); }} />}
          <div className="gentle-cta"><span className="gentle-cta-icon"><Leaf size={18} /></span><span><b>Aradığını bulamadın mı?</b><small>İlanını bırak; belki aradığın takas seni bulur.</small></span><button className="text-action" onClick={openCreate}>İlan ekle <ArrowRight size={14} /></button></div>
        </section>
        <section className="how-section"><div className="section-heading"><div><span className="eyebrow">ÜÇ KÜÇÜK ADIM</span><h2>Takas etmek <em>kolay.</em></h2></div><span className="how-leaf"><Leaf size={25} /></span></div><div className="steps-grid"><div className="step-card"><span>01</span><PackagePlus size={20} /><b>İlanını oluştur</b><p>Eşyanı, durumunu ve ne aradığını paylaş.</p></div><div className="step-card"><span>02</span><ArrowDownUp size={20} /><b>Teklifleri değerlendir</b><p>İlgini çeken ilan sahibine takas teklif et.</p></div><div className="step-card"><span>03</span><Check size={20} /><b>Yeni bir döngü başlat</b><p>Üzerinde anlaşıp eşyalara yeni bir hayat verin.</p></div></div></section>
      </> : view === "mine" ? <section className="listing-page"><PageHeading title={pageTitle} subtitle={intro} action={() => setShowNewListing(true)} actionLabel="İlan ekle" icon={<Plus size={16} />} />{mine.isLoading ? <LoadingState /> : currentListings.length ? <div className="listing-grid">{currentListings.map(item => <div className="mine-card-wrap" key={item.id}><ListingCard listing={item} isSaved={favoriteIds.has(item.id)} onOpen={() => setActiveListing(item)} onFavorite={() => toggleFavorite(item)} /><button className="edit-listing" onClick={() => setEditListing(item)}>İlanı düzenle <ArrowUpRight size={14} /></button>{!item.approved && <span className="pending-note">Admin onayı bekliyor</span>}</div>)}</div> : <EmptyListings filtered={false} onCreate={() => setShowNewListing(true)} onReset={() => go("explore")} own />}</section> : view === "favorites" ? <section className="listing-page"><PageHeading title={pageTitle} subtitle={intro} action={() => go("explore")} actionLabel="İlanları keşfet" icon={<Compass size={16} />} />{favoriteQuery.isLoading ? <LoadingState /> : currentListings.length ? <div className="listing-grid">{currentListings.map(item => <ListingCard key={item.id} listing={item} isSaved onOpen={() => setActiveListing(item)} onFavorite={() => toggleFavorite(item)} />)}</div> : <EmptyListings filtered={false} onCreate={() => go("explore")} onReset={() => go("explore")} favorites />}</section> : null}
      <footer className="site-footer"><Brand onHome={() => go("explore")} /><span>İkinci el değil. Bir sonraki sahibi için hazır.</span><button onClick={() => go("explore")}>Keşfet</button><small>© {new Date().getFullYear()} Takas Noktası</small></footer>
    </main>
    <nav className="mobile-nav" aria-label="Mobil gezinme">{navItems.filter(item => item.id !== "mine" || !!user).map(item => <button key={item.id} className={view === item.id ? "active" : ""} onClick={() => go(item.id)}><item.icon size={18} /><span>{item.label}</span></button>)}{admin && <button className={view === "admin" ? "active" : ""} onClick={() => go("admin")}><ShieldCheck size={18} /><span>Admin</span></button>}{!user && <button onClick={() => startLogin()}><LogOut size={18} /><span>Giriş</span></button>}</nav>
    {showNewListing && <ListingDialog admin={admin} onClose={() => setShowNewListing(false)} onDone={() => { void utils.marketplace.list.invalidate(); void utils.marketplace.mine.invalidate(); }} />}
    {editListing && <ListingDialog initial={editListing} admin={admin} onClose={() => setEditListing(undefined)} onDone={() => { void utils.marketplace.mine.invalidate(); void utils.marketplace.list.invalidate(); }} />}
    {activeListing && <DetailDialog listing={activeListing} saved={favoriteIds.has(activeListing.id)} signedIn={!!user} admin={admin} onClose={() => setActiveListing(null)} onFavorite={() => toggleFavorite(activeListing)} onOffer={() => { setOfferListing(activeListing); setActiveListing(null); }} onEdit={() => { setEditListing(activeListing); setActiveListing(null); }} onReport={() => { setReportListing(activeListing); setActiveListing(null); }} />}
    {offerListing && <OfferDialog listing={offerListing} onClose={() => setOfferListing(null)} onDone={invalidateOffer} />}
    {reportListing && <ReportDialog listing={reportListing} onClose={() => setReportListing(null)} onDone={() => void utils.admin.reports.invalidate()} />}
  </div>;
}

function useAuthState() {
  const query = trpc.auth.me.useQuery(undefined, { retry: false, refetchOnWindowFocus: false });
  const utils = trpc.useUtils();
  const logoutMutation = trpc.auth.logout.useMutation({ onSuccess: async () => { await utils.auth.me.setData(undefined, null); try { sessionStorage.removeItem("manus-cookie"); } catch {} toast.success("Güvenli şekilde çıkış yaptın."); } });
  return { user: query.data ?? null, loading: query.isLoading, logout: () => logoutMutation.mutate() };
}

function EmptyListings({ filtered, onCreate, onReset, own = false, favorites = false }: { filtered: boolean; onCreate: () => void; onReset: () => void; own?: boolean; favorites?: boolean }) {
  return <div className="empty-state"><span className="empty-icon">{favorites ? <Heart size={22} /> : own ? <PackagePlus size={22} /> : <Search size={22} />}</span><h3>{filtered ? "Aramana uygun ilan bulamadık" : own ? "Henüz bir ilan paylaşmadın" : favorites ? "Henüz favorin yok" : "Şimdilik burada ilan yok"}</h3><p>{filtered ? "Filtreleri değiştirebilir ya da aradığını yeniden deneyebilirsin." : own ? "Elindekine yeni bir sahip bulmak için ilk ilanını oluştur." : favorites ? "Bir ilandaki kalbe dokun; daha sonra kolayca bul." : "İlk ilanı sen ekle; takas döngüsünü birlikte başlatalım."}</p><div>{filtered ? <button className="btn btn-quiet" onClick={onReset}>Filtreleri temizle</button> : <button className="btn btn-primary" onClick={onCreate}><Plus size={16} />{own ? "İlk ilanını ekle" : favorites ? "İlanları keşfet" : "İlk ilanı ekle"}</button>}</div></div>;
}

function PageHeading({ title, subtitle, action, actionLabel, icon }: { title: string; subtitle: string; action: () => void; actionLabel: string; icon: React.ReactNode }) {
  return <div className="page-heading"><div><span className="eyebrow">TAKAS NOKTASI</span><h1>{title}</h1><p>{subtitle}</p></div><button className="btn btn-primary" onClick={action}>{icon}{actionLabel}</button></div>;
}

function OffersView({ data, loading, onRespond }: { data: OfferEntry[] | undefined; loading: boolean; onRespond: (id: string, status: "accepted" | "rejected" | "cancelled" | "completed") => void }) {
  const [tab, setTab] = useState<"incoming" | "outgoing">("incoming");
  const entries = (data ?? []).filter(item => item.direction === tab);
  return <section className="listing-page"><div className="page-heading"><div><span className="eyebrow">TAKAS HAREKETLERİ</span><h1>Teklifler</h1><p>Gelen ve gönderdiğin takas tekliflerini buradan takip et.</p></div><span className="page-heading-icon"><ArrowDownUp size={22} /></span></div><div className="offer-tabs"><button className={tab === "incoming" ? "active" : ""} onClick={() => setTab("incoming")}>Gelen teklifler <span>{(data ?? []).filter(item => item.direction === "incoming" && item.status === "pending").length}</span></button><button className={tab === "outgoing" ? "active" : ""} onClick={() => setTab("outgoing")}>Gönderdiklerim</button></div>{loading ? <LoadingState label="Tekliflerin getiriliyor…" /> : entries.length ? <div className="offer-list">{entries.map(item => <article className="offer-card" key={item.id}><span className="offer-thumb">{item.listingImage ? <img src={item.listingImage} alt="" /> : "🔁"}</span><div className="offer-main"><div className="offer-meta"><span>{tab === "incoming" ? `@${item.fromName} sana teklif etti` : `@${item.toName} adlı üyeye gönderdin`}</span><span>{dateLabel(item.createdAt)}</span></div><h3>{item.listingTitle}</h3><p><b>Teklif edilen:</b> {item.offeredItem}</p>{item.note && <small>{item.note}</small>}<span className={`status-pill ${item.status === "accepted" || item.status === "completed" ? "green" : item.status === "pending" ? "amber" : "gray"}`}>{statusLabel[item.status] ?? item.status}</span></div><div className="offer-actions">{tab === "incoming" && item.status === "pending" && <><button className="btn btn-primary" onClick={() => onRespond(item.id, "accepted")}><Check size={15} /> Kabul et</button><button className="btn btn-quiet" onClick={() => onRespond(item.id, "rejected")}>Reddet</button></>}{tab === "outgoing" && item.status === "pending" && <button className="btn btn-quiet" onClick={() => onRespond(item.id, "cancelled")}>Teklifi iptal et</button>}{tab === "incoming" && item.status === "accepted" && <button className="btn btn-quiet" onClick={() => onRespond(item.id, "completed")}>Takas tamamlandı</button>}</div></article>)}</div> : <div className="empty-state"><span className="empty-icon"><ArrowDownUp size={22} /></span><h3>{tab === "incoming" ? "Gelen teklifin yok" : "Henüz teklif göndermedin"}</h3><p>Keşfet bölümünde ilgini çeken bir ilana teklif gönderebilirsin.</p></div>}</section>;
}
