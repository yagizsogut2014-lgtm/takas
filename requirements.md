# Takas Noktası — Ürün Gereksinimleri

## Amaç

Türkiye genelindeki kullanıcıların kullanmadıkları eşyaları ilan ederek başka eşyalarla takas edebildiği; ilan, duyuru ve yönetim verisinin ortak, kalıcı ve role göre korunan bir web platformu.

## Ziyaretçi deneyimi

- Üye girişi gerektirmeden ana sayfayı, aktif yayımlanmış ilanları ve yönetici duyurularını görebilir.
- İlanları arama, kategori ve şehir gibi filtrelerle keşfedebilir, sıralayabilir, ayrıntılarını okuyabilir.
- Duyurular site genelinde görünür; pasif/süresi dolmuş duyurular ziyaretçiye yayımlanmaz.
- Arayüz mobil ve masaüstünde uyumlu çalışır.

## Üye deneyimi

- Manus hesabıyla gerçek giriş yapılır; sahte demo oturumu/üye veya istemciden rol seçimi yoktur.
- İlan oluşturabilir, fotoğraf yükleyebilir, kendi ilanlarını ve durumlarını yönetebilir.
- Başka bir ilana takas teklifi yollar; gelen/giden tekliflerini görür ve kendi ilanına gelen teklifi kabul/red edebilir.
- İlanları favorileyip kendi favori listesini açabilir; uygunsuz ilanları bildirebilir.
- Kullanıcı verileri tarayıcı deposu yerine DB'de ortak ve kalıcı tutulur.

## Yönetim

- Aynı uygulama içindeki admin paneli yalnızca backend tarafından `admin` rolü doğrulanan hesaplara görünür ve API'den de korunur.
- Admin genel bakış, ilanları arama/düzenleme/onaylama/vurgulama/askıya alma/kaldırma, raporları inceleme/kapatma, üye özetini görüntüleme ve teklif durumlarını denetleme işlerini yapabilir.
- Admin panelindeki duyuru sekmesinden başlık/metinle duyuru ekleyebilir, düzenleyebilir, aktif/pasif yapabilir ve kaldırabilir. Aktif duyuru, ortak kayıttan ziyaretçilere ve tüm oturum rollerine görünür.
- Admin, yeni bir ilanı panelden de ekleyebilir; yayımladığı içerik aynı ilan akışında görünür.
- Platform ayarları, özellikle ilanların admin onayı bekleyip beklemeyeceği, kalıcı olarak yönetilebilir.

## Teknik ve güvenlik kısıtları

- Kalıcı uygulama verisi yönetilen MySQL'de tutulur; görseller kararlı `public/` dosya depolama anahtarlarıyla saklanır.
- Giriş Manus OAuth'tur; site içi `users.role` platformun takım rolünden ayrıdır. Admin yetkisi istemci tarafından atanamaz.
- Ziyaretçi okuma işlemleri public; hesap/ilan/teklif/favori/rapor işlemleri oturum korumalı; admin işlemleri `adminProcedure` korumalıdır.
- Üye yalnızca kendi ilanını, teklif katılımcısı yalnızca kendisine ait teklif bağlamını yönetebilir.
- DB değişiklikleri eklemeli migration ile yapılır; test yazma işlemleri izole DB kullanır.

## Açıkça kapsam dışında

- Para tahsilatı veya teslimat/kargo entegrasyonu.
- Arka plan mesajlaşma, SMS/e-posta gönderimi, kimlik/ürün doğrulaması.
- Ayrı e-posta/şifre hesabı (Manus OAuth kullanılacaktır).
