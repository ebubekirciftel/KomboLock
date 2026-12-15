/* KomboLock — ayarlar.
 * startDate: 1. günün tarihi (YYYY-AA-GG, cihazın yerel takvimi). Değiştirirsen sw.js'teki sürümü de yenile (node prototype-tools/stamp.js).
 * appName: uygulama adı tek yerden. Değişirse manifest.webmanifest ve index.html'deki başlığı da elle değiştir.
 * shareUrl: paylaşım metni ve kartta görünen bağlantı. Play'e çıkınca mağaza bağlantısıyla değiştir (örn. https://play.google.com/store/apps/details?id=...).
 * privacyUrl: gizlilik politikası bağlantısı. Doluysa Ayarlar'da "Gizlilik politikası" satırı görünür (Play için zorunlu, APK'da doldur).
 * BRAND: logo, sözcük logosu ve açılış ekranı için işaretli yerler app.js ve index.html içinde "BRAND:" yorumlarıyla bulunur.
 */
self.KOD_CONFIG = {
  startDate: '2026-11-30',
  appName: 'KomboLock',
  version: '2.0.0',
  shareUrl: 'https://ebubekirciftel.github.io/KomboLock/',
  privacyUrl: ''
};
