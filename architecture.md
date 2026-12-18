# Takas Noktası — Mimari ve Tasarım

## Tasarım yönü

Kullanıcının sağladığı yeşil-beyaz arayüz referansını koruyan, “sakin yerel pazar” estetiği: güven veren koyu orman yeşili, açık fildişi zemin, yumuşak çizgiler ve az miktarda limon yeşili vurgu.

- **İlkeler:** ürünler ve ilanlar ön planda; üyelik ve yönetici yetkileri açık; form ve filtrelerde düşük sürtünme; mobilde dokunma hedefleri rahat.
- **Renk:** koyu yeşil güveni ve yeniden kullanımı, kırık beyaz ürün fotoğraflarını, limon vurgu ise yeni takas fırsatlarını anlatır. Yönetici için yalnızca panel içi kontrollü bordo uyarı rengi kullanılır.
- **Yerleşim:** geniş ekranda sabit sol gezinme, üstte arama/hesap çubuğu ve içerik alanında ürün ızgarası; telefonda üst başlık ve alt gezinme. Admin, aynı uygulama içindeki sekmeli çalışma alanıdır.
- **İmza öğeleri:** dairesel takas oku; küçük yeşil durum etiketleri; fotoğraf/emoji yedeği olan tutarlı ürün kartları.
- **Hareket:** kısa renk ve yükselme geçişleri; sayfa durumlarında ölçülü yumuşak geçiş; işlevi engelleyen sürekli animasyon yok.
- **Yazı:** mevcut sistem sans-serif yığını; büyük, sıkı başlık hiyerarşisi; ürün adı ve takas beklentisi kısa okunur bloklarda.
- **Marka:** “Kullanılmayanı değerli bir takasa dönüştüren Türkiye pazarı.” Kişilik: güvenilir, pratik, paylaşımcı.
- **Ses:** açık, gündelik ve işlem odaklı. Örnekler: “İhtiyacını bul, elindekini değerlendir.” “Bir ilan ekle; doğru takas belki burada.”
- **İşaret:** eşya ve yenilenme fikrini taşıyan iç içe döngüler/daire biçimli özel bir marka amblemi; logotip metni uygulamada gerçek metin olarak çizilir.

## Teknoloji ve yapı

- Platform: Manus WebDev `web-db-user` başlangıcı; React, TypeScript, Wouter, Express, tRPC ve Drizzle/MySQL.
- Giriş: gerçek Manus OAuth. Site rolleri `users.role` alanında tutulur; admin yetkisi backend `adminProcedure` ile kontrol edilir, istemci rolüne güvenilmez.
- Kalıcı veri: yönetilen MySQL; ilanlar, teklifler, favoriler, duyurular, raporlar ve platform ayarları ilişkisel tablolardadır. `localStorage` ortak kayıt sistemi değildir.
- Fotoğraflar: sunucuda tür/boyut doğrulaması sonrası `public/` nesne depolamasına yüklenir; DB'de kararlı anahtar/URL saklanır.
- API: `server/routers.ts` altında tRPC; iş tabloları `drizzle/schema.ts`, DB sorguları `server/db.ts` içinde.
- Tek sayfalı uygulama: `/` altında Keşfet, İlanlarım, Teklifler, Favoriler, Güvenlik ve yalnızca admin'e görünen Yönetim sekmeleri. İlan ayrıntısı/formu katman olarak açılır.

## Veri akışı ve erişim sınırları

- Her ziyaretçi aktif, onaylı ilanları ve aktif duyuruları ortak DB'den okuyabilir.
- İlan oluşturma, teklif verme, favori ekleme, raporlama ve kişisel listeler gerçek oturum ister.
- Üye yalnızca kendi ilanını düzenler; ilan sahibi yalnızca kendi ilanına gelen teklifin durumunu yanıtlar.
- Admin bütün ilan/üye/teklif/rapor özetini ve platform ayarlarını görebilir; duyuru ve ilan yönetimi backend admin korumasından geçer.
- Duyuru oluşturma/güncelleme/silme panelden yapılır. Aktif yayındaki duyuru anonim ana sayfada da aynı DB kaydından gösterilir.
- Fotoğraf içeriği asla tarayıcı içi veri URL'si olarak DB'ye yazılmaz.
