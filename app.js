/* KomboLock (eski adıyla Kod Günü) — web sürümü v2.0. Tek sayfa, çerçevesiz JS. Tüm metinler Türkçe.
 * Kayıt anahtarı ('kodgunu.v1') eski oyuncuların kaydı kaybolmasın diye bilerek değiştirilmedi. */
(function () {
  'use strict';
  var C = self.KodCore, P = self.KOD_PUZZLES, CFG = self.KOD_CONFIG;
  var APP = CFG.appName || 'KomboLock';              // uygulama adı tek yerden (config.js → appName)
  var APP_UP = APP.toLocaleUpperCase('tr');
  var STORE_KEY = 'kodgunu.v1';
  var APP_VERSION = CFG.version;
  var START = C.parseISO(CFG.startDate);
  var DAYS = Math.min(P.klasik.codes.length, P.tersine.puzzles.length, P.days || 1e9); // yayınlanmış gün sayısı (arşiv)
  var AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
  var GUN = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
  var SYM_NAMES = ['daire', 'kare', 'üçgen', 'baklava', 'yıldız', 'altıgen', 'kalp', 'artı', 'beşgen', 'hilal'];
  var SYM_PATHS = [
    '<circle cx="12" cy="12" r="8.6"/>',
    '<rect x="4.6" y="4.6" width="14.8" height="14.8" rx="2.4"/>',
    '<path d="M12 3.6 21.6 20H2.4Z"/>',
    '<path d="M12 2.8 21.2 12 12 21.2 2.8 12Z"/>',
    '<path d="M12 2.4 14.16 9.03 21.13 9.03 15.49 13.13 17.64 19.77 12 15.67 6.36 19.77 8.51 13.13 2.87 9.03 9.84 9.03Z"/>',
    '<path d="M12 2.2 20.8 7.3v9.4L12 21.8 3.2 16.7V7.3Z"/>',
    '<path d="M12 20.6s-7.9-4.7-9.1-9.6C2 7.6 4.2 4.4 7.5 4.4c1.9 0 3.5 1 4.5 2.6 1-1.6 2.6-2.6 4.5-2.6 3.3 0 5.5 3.2 4.6 6.6-1.2 4.9-9.1 9.6-9.1 9.6Z"/>',
    '<path d="M9.2 3.2h5.6v6h6v5.6h-6v6H9.2v-6h-6V9.2h6Z"/>',
    '<path d="M12 2.2 21.6 9.2 17.9 20.6H6.1L2.4 9.2Z"/>',
    '<path d="M20.58 7.03A9.3 9.3 0 1 0 20.58 16.97A7.44 7.44 0 1 1 20.58 7.03Z"/>'
  ];
  var MARK_NAMES = ['yok', 'yanlış yer', 'doğru yer'];
  var REVEAL_STEP = 100;   // ms: her taş arası gecikme (4 taş ≈ 0,3 sn + 0,3 sn oturma)
  var NOTE_CYCLE = { olabilir: 'yok', yok: 'kesin', kesin: 'olabilir' };

  /* ---------- Yardımcılar ---------- */
  function $(s, r) { return (r || document).querySelector(s); }
  /* Parlak "jeton" görünümü (Kasa B ikonuyla uyumlu): alt gölge + dikey degrade + üst parlama + ince kenar. Hepsi SVG (resim yok);
   * degradeler sayfada bir kez tanımlanır (#kg0..7, #kgl, #kgr). Renk ve şekiller aynı, yalnızca hacim eklenir. */
  var TOKEN_COLORS = ['#D2EE6A', '#2F7FE8', '#F5B731', '#C9AEFA', '#E8323C', '#FF8B3D', '#FF7AC8', '#86E3F8', '#2FB57C', '#F3F7F6']; // v2.1.1: renk körlüğü için açıklık/doygunluk ayarı (daire, kare, üçgen, baklava, artı, beşgen); yıldız kırmızı, hilal beyaz aynı // v200a2: daire fıstık, yıldız kırmızı, beşgen yeşil, hilal beyaz
  function mixHex(h, t, to) { var n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; function m(c) { return Math.round(c + (to - c) * t); } return '#' + [m(r), m(g), m(b)].map(function (v) { return ('0' + v.toString(16)).slice(-2); }).join(''); }
  function tokenDefs() {
    var d = TOKEN_COLORS.map(function (c, i) { return '<linearGradient id="kg' + i + '" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="' + mixHex(c, .34, 255) + '"/><stop offset=".48" stop-color="' + c + '"/><stop offset="1" stop-color="' + mixHex(c, .3, 0) + '"/></linearGradient>'; }).join('');
    d += '<radialGradient id="kgl" cx=".34" cy=".22" r=".64"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset=".5" stop-color="#fff" stop-opacity=".1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient>' +
      '<linearGradient id="kgr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".6"/><stop offset=".5" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></linearGradient>';
    return '<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false"><defs>' + d + '</defs></svg>';
  }
  function sym(i) {
    i = vs(i);
    var P = SYM_PATHS[i];
    return '<svg class="sym s' + i + '" viewBox="0 0 24 24" aria-hidden="true"><g class="sh" transform="translate(0 1)" fill="#000" fill-opacity=".34">' + P + '</g><g fill="url(#kg' + i + ') ' + TOKEN_COLORS[i] + '" fill-rule="evenodd">' + P +
      '</g><g fill="url(#kgl)">' + P + '</g><g fill="none" stroke="url(#kgr)" stroke-width=".8">' + P + '</g></svg>';
  }
  if (document.body) document.body.insertAdjacentHTML('afterbegin', tokenDefs());
  /* v200a5 KURAL: her modda klavyenin son iki tuşu (sağ alt ikili) beyaz hilal, sonra kırmızı yıldız.
   * Bulmaca numaraları değişmez; yalnızca çizim/ad değişir. Her mod için: map = bulmaca numarası → gösterilen sembol, order = tuşların gösterim sırası (bulmaca numaralarıyla).
   * Yeni mod eklenince buraya bir satır eklenir; kural kendiliğinden uygulanır. */
  var SYM_VIEW = {
    klasik:  { map: {}, order: [0, 1, 2, 3, 8, 5, 6, 7, 9, 4] },
    tersine: { map: {}, order: [0, 1, 2, 3, 8, 5, 6, 7, 9, 4] },
    mini:    { map: { 5: 9 }, order: [0, 1, 2, 3, 6, 5, 4] },   // Mini 5 (altıgen) → hilal
    usta:    { map: { 7: 9 }, order: [0, 1, 2, 3, 5, 6, 7, 4] },   // Usta 7 (artı) → hilal
    klasikLegacy:  { map: { 7: 9 }, order: [0, 1, 2, 3, 5, 6, 7, 4] }, // eski kural 8 sembol
    tersineLegacy: { map: { 5: 9 }, order: [0, 1, 2, 3, 5, 4] },    // eski kural 6 sembol
    miniLegacy:    { map: { 3: 9 }, order: [0, 1, 2, 3, 4] }            // eski kural Mini: 3 (baklava) → hilal; sıra daire, kare, üçgen, hilal, yıldız
  };
  var VIEW = null; // o an çizilen ekranın mod görünümü
  function viewKey(ctx, spec) { return ctx.mode + (spec && spec.legacy ? 'Legacy' : ''); }
  function setView(ctx, spec) { VIEW = ctx ? (SYM_VIEW[viewKey(ctx, spec)] || null) : null; }
  function vs(i) { return VIEW && VIEW.map[i] != null ? VIEW.map[i] : i; }
  function tile(symIdx, mark, extra) {
    var cls = 'tile';
    if (symIdx != null) cls += ' filled';
    if (mark != null) cls += ' m' + mark;
    if (extra) cls += ' ' + extra;
    var label = symIdx != null ? SYM_NAMES[vs(symIdx)] + (mark != null ? ', ' + MARK_NAMES[mark] : '') : 'boş';
    return '<div class="' + cls + '" role="img" aria-label="' + label + '">' + (symIdx != null ? sym(symIdx) : '') + '</div>';
  }
  var ICON = {
    back: '<svg viewBox="0 0 18 18" fill="none"><path d="M11.2 3.5 5.7 9l5.5 5.5" stroke="#F3F7F6" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    help: '<svg viewBox="0 0 18 18" fill="none"><path d="M6.6 6.6a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.5" stroke="#F3F7F6" stroke-width="1.8" stroke-linecap="round"/><circle cx="9" cy="13.8" r="1.05" fill="#F3F7F6"/></svg>',
    gear: '<svg class="menu-ico" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M5 7h14M7 12h10M5 17h14" stroke="#F3F7F6" stroke-width="2.25" stroke-linecap="round"/></svg>',
    flame: '<svg width="20" height="22" viewBox="0 0 20 22" fill="none"><path d="M10.2 1.4c.3 3.2-1.5 4.9-1.5 4.9 2.6-.2 4.6-1.9 5.4-3.3 2.8 2.6 4.4 5.4 4.4 8.6 0 4.8-3.6 8.4-8.4 8.4S1.7 16.4 1.7 11.6c0-3.4 1.7-6.2 3.6-8 0 0 1.7 2.6 2.5 3.4C8.2 4.6 9.2 2.8 10.2 1.4Z" fill="#FF8B3D"/></svg>',
    clock: '<svg width="20" height="20" viewBox="0 0 20 20" fill="none"><circle cx="10" cy="10" r="7.6" stroke="#2EE9C2" stroke-width="1.8"/><path d="M10 5.8V10l2.8 1.8" stroke="#2EE9C2" stroke-width="1.8" stroke-linecap="round"/></svg>',
    grid: '<svg viewBox="0 0 24 24" fill="none"><rect x="3" y="3" width="7.5" height="7.5" rx="2" fill="#2EE9C2"/><rect x="13.5" y="3" width="7.5" height="7.5" rx="2" fill="#FFC44D"/><rect x="3" y="13.5" width="7.5" height="7.5" rx="2" fill="rgba(243,247,246,.3)"/><rect x="13.5" y="13.5" width="7.5" height="7.5" rx="2" fill="#2EE9C2"/></svg>',
    rev: '<svg viewBox="0 0 24 24" fill="none"><path d="M4 8h13l-3.5-3.5M20 16H7l3.5 3.5" stroke="#2EE9C2" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    check: '<svg width="34" height="34" viewBox="0 0 30 30" fill="none"><path d="M7 15.2 12.4 20.6 23 9.4" stroke="#04221B" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    alert: '<svg width="32" height="32" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9" stroke="#FFC44D" stroke-width="1.8"/><path d="M12 7.2v6" stroke="#FFC44D" stroke-width="1.9" stroke-linecap="round"/><circle cx="12" cy="16.5" r="1.1" fill="#FFC44D"/></svg>',
    pencil: '<svg width="17" height="17" viewBox="0 0 20 20" fill="none"><path d="M3.5 16.5 4.3 13 13.6 3.7a1.7 1.7 0 0 1 2.4 0l.3.3a1.7 1.7 0 0 1 0 2.4L7 15.7l-3.5.8Z" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>',
    share: '<svg width="16" height="18" viewBox="0 0 16 18" fill="none"><path d="M8 11V1.8M4.5 5 8 1.5 11.5 5" stroke="#F3F7F6" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 7.5H3.2a1.4 1.4 0 0 0-1.4 1.4v6.4a1.4 1.4 0 0 0 1.4 1.4h9.6a1.4 1.4 0 0 0 1.4-1.4V8.9a1.4 1.4 0 0 0-1.4-1.4H11" stroke="#F3F7F6" stroke-width="1.7" stroke-linecap="round"/></svg>',
    dots: '<svg width="6" height="18" viewBox="0 0 6 18"><circle cx="3" cy="3" r="1.8" fill="#F3F7F6"/><circle cx="3" cy="9" r="1.8" fill="#F3F7F6"/><circle cx="3" cy="15" r="1.8" fill="#F3F7F6"/></svg>',
    plusbox: '<svg width="18" height="18" viewBox="0 0 18 18" fill="none"><rect x="1.5" y="1.5" width="15" height="15" rx="3.5" stroke="#F3F7F6" stroke-width="1.6"/><path d="M9 5.5v7M5.5 9h7" stroke="#F3F7F6" stroke-width="1.6" stroke-linecap="round"/></svg>'
  };
  /* BRAND: uygulama simgesi (CSS .logo → icons/icon-192.png) ve sözcük logosu (CSS .wordmark → icons/wordmark.svg).
   * Görseller brand/kasa-v2/ içinden üretildi; değiştirmek için yalnızca bu dosyaları yenile. Paylaşım kartı da aynı simge + aşağıdaki yolları çizer. */
  var LOGO = '<span class="logo" role="img" aria-label="' + APP + ' simgesi"></span>';
  var WM_PATHS = [['#F3F7F6','M108.9 0.0 45.87 -80.96 106.81 -155.32H149.49L80.85 -74.58V-88.55L151.8 0.0ZM14.85 0.0V-155.32H49.5V0.0Z M211.85375 2.42Q195.24375 2.42 181.98875 -4.95Q168.73375000000001 -12.32 161.03375 -25.080000000000002Q153.33375 -37.84 153.33375 -53.68Q153.33375 -69.52 160.97875 -82.06Q168.62375 -94.6 181.87875000000003 -101.97Q195.13375000000002 -109.34 211.74375 -109.34Q228.46375 -109.34 241.66375 -102.025Q254.86375 -94.71 262.56375 -82.115Q270.26375 -69.52 270.26375 -53.68Q270.26375 -37.84 262.61875 -25.080000000000002Q254.97375 -12.32 241.77375 -4.95Q228.57375000000002 2.42 211.85375 2.42ZM211.74375 -28.16Q219.00375000000003 -28.16 224.50375000000003 -31.35Q230.00375000000003 -34.54 233.02875 -40.315Q236.05375 -46.09 236.05375 -53.57Q236.05375 -61.05 232.91875 -66.715Q229.78375 -72.38 224.39375 -75.57Q219.00375000000003 -78.76 211.74375 -78.76Q204.70375 -78.76 199.20375 -75.515Q193.70375 -72.27 190.62375 -66.60499999999999Q187.54375 -60.94 187.54375 -53.46Q187.54375 -46.09 190.62375 -40.315Q193.70375 -34.54 199.20375 -31.35Q204.70375 -28.16 211.74375 -28.16Z M271.258125 0.0V-106.92H304.91812500000003V0.0ZM339.678125 0.0V-62.48Q339.678125 -70.51 334.72812500000003 -75.02000000000001Q329.77812500000005 -79.53 322.40812500000004 -79.53Q317.348125 -79.53 313.388125 -77.495Q309.428125 -75.46 307.173125 -71.66499999999999Q304.91812500000003 -67.87 304.91812500000003 -62.48L291.828125 -68.2Q291.828125 -80.85 297.383125 -89.97999999999999Q302.938125 -99.11 312.39812500000005 -104.11500000000001Q321.85812500000003 -109.12 333.738125 -109.12Q344.848125 -109.12 353.813125 -104.06Q362.77812500000005 -99.0 368.058125 -89.925Q373.338125 -80.85 373.338125 -68.31V0.0ZM408.098125 0.0V-62.48Q408.098125 -70.51 403.148125 -75.02000000000001Q398.198125 -79.53 390.828125 -79.53Q385.878125 -79.53 381.86312499999997 -77.495Q377.848125 -75.46 375.593125 -71.66499999999999Q373.338125 -67.87 373.338125 -62.48L353.868125 -65.01Q354.41812500000003 -78.65 360.41312500000004 -88.495Q366.40812500000004 -98.34 376.47312500000004 -103.73Q386.53812500000004 -109.12 399.078125 -109.12Q411.28812500000004 -109.12 420.91312500000004 -103.95Q430.53812500000004 -98.78 436.14812500000005 -89.21000000000001Q441.758125 -79.64 441.758125 -66.22V0.0Z M518.320625 2.2Q507.43062499999996 2.2 498.410625 -2.255Q489.390625 -6.71 483.725625 -14.355Q478.06062499999996 -22.0 477.18062499999996 -31.46V-76.56Q478.06062499999996 -86.02 483.780625 -93.39Q489.500625 -100.76 498.520625 -104.94Q507.540625 -109.12 518.320625 -109.12Q533.500625 -109.12 545.270625 -101.86Q557.040625 -94.6 563.7506249999999 -82.005Q570.4606249999999 -69.41 570.4606249999999 -53.35Q570.4606249999999 -37.4 563.7506249999999 -24.86Q557.040625 -12.32 545.270625 -5.0600000000000005Q533.500625 2.2 518.320625 2.2ZM456.720625 0.0V-159.72H490.380625V-80.63L484.770625 -54.78L489.830625 -28.71V0.0ZM512.380625 -28.16Q519.420625 -28.16 524.810625 -31.405Q530.200625 -34.65 533.280625 -40.370000000000005Q536.360625 -46.09 536.360625 -53.46Q536.360625 -60.83 533.280625 -66.55Q530.200625 -72.27 524.755625 -75.515Q519.310625 -78.76 512.270625 -78.76Q505.230625 -78.76 499.785625 -75.515Q494.340625 -72.27 491.370625 -66.60499999999999Q488.400625 -60.94 488.400625 -53.46Q488.400625 -45.98 491.42562499999997 -40.26Q494.450625 -34.54 499.895625 -31.35Q505.340625 -28.16 512.380625 -28.16Z M632.506875 2.42Q615.896875 2.42 602.641875 -4.95Q589.386875 -12.32 581.6868750000001 -25.080000000000002Q573.986875 -37.84 573.986875 -53.68Q573.986875 -69.52 581.631875 -82.06Q589.276875 -94.6 602.531875 -101.97Q615.786875 -109.34 632.396875 -109.34Q649.116875 -109.34 662.316875 -102.025Q675.516875 -94.71 683.2168750000001 -82.115Q690.916875 -69.52 690.916875 -53.68Q690.916875 -37.84 683.271875 -25.080000000000002Q675.626875 -12.32 662.4268750000001 -4.95Q649.2268750000001 2.42 632.506875 2.42ZM632.396875 -28.16Q639.656875 -28.16 645.156875 -31.35Q650.656875 -34.54 653.681875 -40.315Q656.7068750000001 -46.09 656.7068750000001 -53.57Q656.7068750000001 -61.05 653.5718750000001 -66.715Q650.436875 -72.38 645.046875 -75.57Q639.656875 -78.76 632.396875 -78.76Q625.3568750000001 -78.76 619.8568750000001 -75.515Q614.3568750000001 -72.27 611.276875 -66.60499999999999Q608.196875 -60.94 608.196875 -53.46Q608.196875 -46.09 611.276875 -40.315Q614.3568750000001 -34.54 619.8568750000001 -31.35Q625.3568750000001 -28.16 632.396875 -28.16Z'],['#2EE9C2','M710.715625 0.0V-155.32H745.365625V0.0ZM737.335625 0.0V-30.25H814.225625V0.0Z M876.0475 2.42Q859.4375 2.42 846.1825 -4.95Q832.9275 -12.32 825.2275 -25.080000000000002Q817.5275 -37.84 817.5275 -53.68Q817.5275 -69.52 825.1725 -82.06Q832.8175 -94.6 846.0725 -101.97Q859.3275 -109.34 875.9375 -109.34Q892.6575 -109.34 905.8575000000001 -102.025Q919.0575 -94.71 926.7574999999999 -82.115Q934.4575 -69.52 934.4575 -53.68Q934.4575 -37.84 926.8125 -25.080000000000002Q919.1675 -12.32 905.9675 -4.95Q892.7675 2.42 876.0475 2.42ZM875.9375 -28.16Q883.1975 -28.16 888.6975 -31.35Q894.1975 -34.54 897.2225 -40.315Q900.2475 -46.09 900.2475 -53.57Q900.2475 -61.05 897.1125 -66.715Q893.9775 -72.38 888.5875 -75.57Q883.1975 -78.76 875.9375 -78.76Q868.8975 -78.76 863.3975 -75.515Q857.8975 -72.27 854.8175 -66.60499999999999Q851.7375 -60.94 851.7375 -53.46Q851.7375 -46.09 854.8175 -40.315Q857.8975 -34.54 863.3975 -31.35Q868.8975 -28.16 875.9375 -28.16Z M994.6206250000001 2.42Q978.0106250000001 2.42 964.6456250000001 -4.84Q951.2806250000001 -12.1 943.580625 -24.805Q935.8806250000001 -37.51 935.8806250000001 -53.35Q935.8806250000001 -69.41 943.6356250000001 -82.06Q951.3906250000001 -94.71 964.8106250000001 -102.025Q978.2306250000001 -109.34 994.9506250000001 -109.34Q1007.4906250000001 -109.34 1017.9406250000001 -104.995Q1028.390625 -100.65 1036.530625 -92.18L1015.080625 -70.62Q1011.340625 -74.69 1006.335625 -76.725Q1001.330625 -78.76 994.9506250000001 -78.76Q987.8006250000001 -78.76 982.1906250000001 -75.57Q976.580625 -72.38 973.335625 -66.77Q970.090625 -61.160000000000004 970.090625 -53.57Q970.090625 -46.09 973.335625 -40.370000000000005Q976.580625 -34.65 982.245625 -31.405Q987.9106250000001 -28.16 994.9506250000001 -28.16Q1001.6606250000001 -28.16 1006.7756250000001 -30.415Q1011.8906250000001 -32.67 1015.6306250000001 -36.96L1037.080625 -15.4Q1028.610625 -6.6 1018.105625 -2.09Q1007.600625 2.42 994.6206250000001 2.42Z M1113.865625 0.0 1076.465625 -55.44 1113.6456249999999 -106.92H1151.265625L1106.385625 -48.95L1107.485625 -62.92L1153.465625 0.0ZM1045.445625 0.0V-159.72H1079.105625V0.0Z']];
  var WM = { x: 14.85, y: -159.72, w: 1138.62, h: 162.14 }; // sözcük logosunun kutusu
  /** Gün numarası plakası: koyu fırçalı metal hap, ince kabartma, uçlarda perçinler, nane "#5" (Kasa B ikonuyla aynı dil). Yalnızca CSS; toplam gün sayısı hiçbir yerde gösterilmez. */
  function plateHTML(n) { return '<span class="plate" role="img" aria-label="Gün ' + n + '"><i class="rv"></i><b>#' + n + '</b><i class="rv"></i></span>'; }
  function homeDayTag(n) {
    return '<span class="day-tag" aria-label="' + n + '. gün"><span class="day-tag-k">Gün</span><span class="day-tag-n">' + n + '</span></span>';
  }
  var FLAME_PATH = 'M12 1.6c.9 4.4-2.4 7-2.7 10.2 2.3-1.7 4.6-3.8 5.8-6.4 3.3 3.1 5.6 6.8 5.6 10.9 0 5.2-3.9 9.3-8.7 9.3S3.3 21.5 3.3 16.3c0-4.4 2.3-8 5.2-10.7 0 0 1.4 2.9 2.3 4.8.3-3.1.7-6.2 1.2-8.8Z';
  var FLAME_CORE = 'M12 13.2c.4 1.6-.8 2.8-.8 4.3 1-.8 2.1-1.8 2.5-3 1.5 1.5 2.5 3.3 2.5 5.2 0 2.7-1.9 4.6-4.2 4.6s-4.2-1.9-4.2-4.6c0-2.1 1.1-3.8 2.6-5.2 0 0 .6 1.1 1 1.9.1-1.5.3-2.6.6-3.2Z';
  function svgFlameB(cold) {
    var fill = cold ? '#D5DDDE' : '#FFF6D0';
    return '<svg class="flame-b" viewBox="0 0 24 28" aria-hidden="true"><path d="' + FLAME_PATH + '" fill="' + fill + '"/><path d="' + FLAME_CORE + '" fill="' + (cold ? '#4B5659' : '#FF8B3D') + '" opacity=".85"/></svg>';
  }
  function weekStripHTML(play) {
    var today = todayNum();
    var dow = new Date(today * 86400000).getUTCDay();
    var monday = today - ((dow + 6) % 7);
    var short = ['Pz', 'Pt', 'Sa', 'Ça', 'Pe', 'Cu', 'Ct'];
    var cells = [], i, n, iso, d, cls, title;
    for (i = 0; i < 7; i++) {
      n = monday + i;
      iso = C.isoFromDayNumber(n);
      d = new Date(n * 86400000);
      cls = 'wd';
      if (n > today) { cls += ' is-future'; title = 'Yakında'; }
      else if (dayWon(iso)) { cls += ' is-won'; title = 'Çözüldü'; }
      else if (dayFinished(iso)) { cls += ' is-lost'; title = 'Çözülemedi'; }
      else if (dayPlayed(iso)) { cls += ' is-mid'; title = 'Yarım'; }
      else if (n === today) { cls += ' is-today'; title = 'Bugün'; }
      else if (n < START) { cls += ' is-void'; title = 'Yok'; }
      else { cls += ' is-miss'; title = 'Oynanmadı'; }
      if (n === today && cls.indexOf('is-today') < 0) cls += ' is-today';
      cells.push('<div class="' + cls + '" title="' + title + '"><i></i><span>' + short[d.getUTCDay()] + '</span></div>');
    }
    var cap = play ? (play + ' günlük seri') : 'Seri yok';
    return '<div class="week-wrap" role="img" aria-label="Bu hafta. ' + cap + '"><div class="week-head"><span>Bu hafta</span><span class="wh-st' + (play ? '' : ' is-zero') + '">' + cap + '</span></div><div class="week">' + cells.join('') + '</div></div>';
  }
  function homeStatsHTML(st) {
    var play = st.play, cold = play === 0, left = msToMidnight(), soon = left < 3600000 ? ' is-soon' : '';
    var flame = '<span class="si si-token">' + svgFlameB(cold) + '</span>';
    var clock = '<span class="si si-token">' + ICON.clock.replace(/#2EE9C2/g, '#04221B') + '</span>';
    return '<div class="stats"><button class="stat' + (cold ? ' is-cold' : '') + '" data-a="stats" style="text-align:left;color:inherit" aria-label="İstatistikler. Oynama serisi: ' + play + ' gün">' + flame + '<div><b id="streak">' + play + '</b><span>gün seri ›</span></div></button>' +
      '<div class="stat stat-count' + soon + '">' + clock + '<div><span class="countdown-pill"><b class="countdown">' + fmtCountdown(left) + '</b></span><span>yeni kodlara</span></div></div></div>';
  }
  function shareApp() {
    var url = shareURL() || SITE_URL;
    var text = APP + ' — her gün yeni bir gizli kod.\nSen de dene:' + (url ? ' ' + url : '');
    var mobileShare = !!(navigator.share && (IS_IOS || IS_ANDROID));
    if (mobileShare) {
      var payload = { title: APP, text: text };
      if (url) payload.url = url;
      navigator.share(payload).then(function () { toast('Paylaşıldı'); }, function (e) {
        if (e && e.name === 'AbortError') return;
        fallbackCopy(text);
      });
      return;
    }
    fallbackCopy(text);
  }
  function fitHomeScroll() {
    var sc = document.querySelector('.screen .scroll');
    if (!sc) return;
    sc.classList.remove('no-overflow');
    sc.style.overflowY = '';
    void sc.offsetHeight;
    if (sc.scrollHeight <= sc.clientHeight + 1) {
      sc.classList.add('no-overflow');
      sc.style.overflowY = 'hidden';
      sc.scrollTop = 0;
    } else {
      sc.style.overflowY = 'auto';
    }
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
  }
  var aboutOpen = false, aboutOpening = false;
  /* Yakında listesi değişince bu sayıyı artır; oyuncu ipucunu bir kez daha görür. */
  var YAKINDA_REV = 2; // v2.2.0: Yakında listesi güncellendi
  function yakindaUnseen() { return (S.lastSeenYakinda || 0) !== YAKINDA_REV; }
  function markYakindaSeen() {
    if ((S.lastSeenYakinda || 0) === YAKINDA_REV) return;
    S.lastSeenYakinda = YAKINDA_REV;
    save();
    var logo = document.querySelector('.logo-btn');
    if (!logo) return;
    logo.classList.remove('has-yakinda-hint');
    var extra = logo.querySelectorAll('.logo-hint-sweep, .logo-hint-dot');
    for (var i = 0; i < extra.length; i++) extra[i].remove();
  }
  function aboutSheetHTML() {
    return '<div class="modal-bg" id="about-sheet" data-a="closeAboutBg"><div class="modal about-sheet" role="dialog" aria-modal="true" aria-labelledby="about-title">' +
      '<div class="about-mark" role="img" aria-label="' + APP + ' simgesi"></div>' +
      '<h3 class="h" id="about-title">' + APP + '</h3>' +
      '<p class="about-ver">sürüm ' + APP_VERSION + '</p>' +
      '<div class="about-kicker">Yakında</div>' +
      '<ul class="about-list">' +
      '<li>Yeni günlük modlar<small>Zamanlı ve Uzun Kod sırada</small></li>' +
      '<li>Pratik modu<small>Günlük kodlar bitince istediğin kadar oyna</small></li>' +
      '</ul>' +
      '<button class="share-app" data-a="shareApp" type="button">' + ICON.share.replace(/#F3F7F6/g, '#2EE9C2') + ' Oyunu arkadaşına gönder</button>' +
      '<p class="about-privacy">Kayıt yalnızca bu cihazda tutulur. Hesap, reklam ve takip yoktur.</p>' +
      '<button class="btn secondary mt12" data-a="closeAbout" type="button">Kapat</button>' +
      '</div></div>';
  }
  function openAbout() {
    if (aboutOpen || aboutOpening) return;
    aboutOpening = true;
    markYakindaSeen();
    var logo = document.querySelector('.logo-btn');
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show() {
      if (aboutOpen) { aboutOpening = false; return; }
      closeModal();
      aboutOpen = true;
      aboutOpening = false;
      var wrap = document.createElement('div');
      wrap.innerHTML = aboutSheetHTML();
      document.body.appendChild(wrap.firstChild);
      try { history.pushState({ about: 1 }, ''); } catch (e) { /* yoksay */ }
    }
    if (logo && !reduce) {
      logo.classList.add('is-pop');
      setTimeout(function () { logo.classList.remove('is-pop'); show(); }, 280);
    } else show();
  }
  function closeAbout(fromPop) {
    var el = document.getElementById('about-sheet');
    if (el) el.remove();
    if (!aboutOpen) return;
    aboutOpen = false;
    if (!fromPop) {
      try {
        if (history.state && history.state.about) history.back();
      } catch (e) { /* yoksay */ }
    }
  }
  function wordmarkHTML(h) { return APP === 'KomboLock' ? '<span class="wordmark" role="img" aria-label="' + APP + '" style="height:' + h + 'px"></span>' : '<b>' + APP + '</b>'; }

  /* ---------- Tarih ---------- */
  /* Saat güvenliği: cihaz saati (a) çevrimiçiyken sunucu saatiyle doğrulanır, (b) hiçbir zaman en son görülen günden geriye gitmez.
   * Böylece saati ileri almak (sunucu doğrular) ya da geri almak (en son gün korunur) oyunu/seriyi bozmaz. Gece yarısı yerel saate göre döner. */
  var clockOffset = 0;            // ms: yalnızca cihaz saati sunucudan 2 dakikadan fazla saparsa uygulanır
  function rawNow() { return new Date(Date.now() + clockOffset); }
  function now() { return rawNow(); }
  function deviceDay() { return C.localDayNumber(rawNow()); }
  function todayNum() { var n = deviceDay(); return S && S.maxDay && n < S.maxDay ? S.maxDay : n; }
  function clockSuspect() { return clockOffset !== 0 || (S.maxDay && deviceDay() < S.maxDay); }
  function todayISO() { return C.isoFromDayNumber(todayNum()); }
  function dayIndex(num) { return num - START; } // 0 = 1. gün
  function fmtDate(num) { var d = new Date(num * 86400000); return d.getUTCDate() + ' ' + AY[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); }
  function fmtShort(num) { var d = new Date(num * 86400000); return String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0'); }
  function weekday(num) { return GUN[new Date(num * 86400000).getUTCDay()]; }
  function msToMidnight() { var d = new Date(todayNum() * 86400000), m = new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); return Math.max(0, m - rawNow()); }
  function fmtCountdown(ms) { var s = Math.max(0, Math.floor(ms / 1000)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return [h, m, x].map(function (v) { return String(v).padStart(2, '0'); }).join(':'); }

  /* ---------- Kayıt ---------- */
  var memoryStore = null, storageOK = true;
  function freshState() {
    return { v: 1, created: todayISO(), addedAck: false, standalone: false, tutorial: null, tutorialScore: null,
      mini: null, days: {}, opened: {}, shares: 0, sharedGames: {}, hc: false, theme: 'normal', sound: true, haptics: true, maxDay: 0, seenNoteHint: false, seenPlayHint: false, lastSeenYakinda: 0 };
  }
  function parseState(raw) {
    try { var s = raw ? JSON.parse(raw) : null; return s && s.v === 1 ? s : null; } catch (e) { return null; }
  }
  function load() {
    try {
      var s = parseState(localStorage.getItem(STORE_KEY));
      if (s) return Object.assign(freshState(), s);
    } catch (e) { storageOK = false; }
    return freshState();
  }
  /* Aynı anda birden fazla açık örnek olabilir (ör. Brave sekmesi + ana ekran uygulaması; ikisi aynı kaydı paylaşır).
   * Her örnek kaydı açılışta bir kez okuduğu için, arkada kalan eski bir örnek yazınca diğerinin oyunlarını silerdi.
   * Bu yüzden yazmadan önce kayıttakini birleştiririz: hiçbir oyun, ilerleme ya da gün kaybolmaz. */
  function progress(rec) {
    if (!rec) return -1;
    return (rec.status && rec.status !== 'playing' ? 1000 : 0) + ((rec.guesses && rec.guesses.length) || (rec.tries && rec.tries.length) || 0);
  }
  function mergeFrom(o) {
    if (!o || o.v !== 1) return false;
    var changed = false;
    Object.keys(o.days || {}).forEach(function (iso) {
      var od = o.days[iso] || {};
      Object.keys(od).forEach(function (mode) {
        var mine = S.days[iso] && S.days[iso][mode];
        if (progress(od[mode]) > progress(mine)) { if (!S.days[iso]) S.days[iso] = {}; S.days[iso][mode] = od[mode]; changed = true; }
      });
    });
    if (progress(o.mini) > progress(S.mini)) { S.mini = o.mini; changed = true; }
    if (!S.tutorial && o.tutorial) { S.tutorial = o.tutorial; S.tutorialScore = o.tutorialScore; changed = true; }
    Object.keys(o.opened || {}).forEach(function (iso) { if (!S.opened[iso]) { S.opened[iso] = true; changed = true; } });
    S.sharedGames = S.sharedGames || {};
    Object.keys(o.sharedGames || {}).forEach(function (k) { if (!S.sharedGames[k]) { S.sharedGames[k] = o.sharedGames[k]; changed = true; } });
    if ((o.shares || 0) > (S.shares || 0)) { S.shares = o.shares; changed = true; }
    ['addedAck', 'standalone', 'seenNoteHint', 'seenPlayHint'].forEach(function (k) { if (o[k] && !S[k]) { S[k] = true; changed = true; } });
    if ((o.lastSeenYakinda || 0) > (S.lastSeenYakinda || 0)) { S.lastSeenYakinda = o.lastSeenYakinda; changed = true; }
    if (o.created && (!S.created || o.created < S.created)) S.created = o.created;
    return changed;
  }
  function save() {
    try {
      mergeFrom(parseState(localStorage.getItem(STORE_KEY)));
      localStorage.setItem(STORE_KEY, JSON.stringify(S));
    }
    catch (e) { storageOK = false; memoryStore = JSON.stringify(S); }
    nativeBackupWrite();
  }
  var S = load();
  /* v2.0 geçişi: v1.3.x'te başlanmış (en az bir tahmin/deneme yapılmış ya da bitmiş) oyunlar 'eski kural' (lg=1) olarak işaretlenir;
   * bu oyunlar eski bulmaca ve eski kurallarla devam eder/gösterilir. Hiç tahmin yapılmamış boş kayıtlar silinir, yeni kuralla açılır. */
  var EPOCH_ISO = P.epoch || '2026-12-15';
  function migrateV2() {
    if (S.rv2) return;
    Object.keys(S.days || {}).forEach(function (iso) {
      var d = S.days[iso] || {};
      ['klasik', 'tersine'].forEach(function (m) {
        var r = d[m]; if (!r || r.lg) return;
        if (played(r) || (r.status && r.status !== 'playing')) r.lg = 1; else delete d[m];
      });
    });
    if (S.mini && !S.mini.lg) { if (played(S.mini) || (S.mini.status && S.mini.status !== 'playing')) S.mini.lg = 1; else S.mini = null; }
    S.rv2 = 1;
  }
  migrateV2();
  save();
  if (typeof S.sound !== 'boolean') S.sound = true;
  if (typeof S.haptics !== 'boolean') S.haptics = true;

  /* ---------- Ses ve titreşim ---------- */
  /* KomboLock'un imza sesi: "kilit açılıyor" fikri. Doğru = kısa bir tık + yukarı çıkan iki yumuşak nota (Mi5 → Si5, tam beşli);
   * yanlış = yumuşak, alçak, aşağı kayan "dum" (tiz değil, kulağı yormaz); zafer = tık-tık-tık + dört notalı yükselen arpej + parıltı.
   * Hepsi WebAudio ile üretilir (dosya yok), en fazla ~1 sn, ana ses kısık. */
  var Sfx = (function () {
    var ctx = null, unlocked = false, last = 0;
    var N = { E4: 329.63, G4: 392, B4: 493.88, D5: 587.33, E5: 659.25, Gs5: 830.61, B5: 987.77, E6: 1318.5, D3: 146.83, Fs3: 185, A3: 220, G3: 196 };
    function env(g, t0, a, d, peak) { g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(peak, t0 + a); g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + d); }
    /** Yumuşak "çan-pluck": sinüs + hafif üçgen üst ton, kısa atak, üstel sönüm */
    function pluck(c, out, t0, f, dur, vol, slideTo) {
      var o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), g2 = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sine'; o2.type = 'triangle'; o.frequency.setValueAtTime(f, t0); o2.frequency.setValueAtTime(f * 2, t0);
      if (slideTo) { o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur); o2.frequency.exponentialRampToValueAtTime(slideTo * 2, t0 + dur); }
      lp.type = 'lowpass'; lp.frequency.value = 3200;
      env(g, t0, 0.008, dur, vol); g2.gain.value = 0.22; o.connect(g); o2.connect(g2); g2.connect(g); g.connect(lp); lp.connect(out);
      o.start(t0); o2.start(t0); o.stop(t0 + dur + 0.05); o2.stop(t0 + dur + 0.05);
    }
    /** Kilit "tık"ı: çok kısa bant geçiren gürültü */
    function tick(c, out, t0, vol, f) {
      var len = Math.floor(c.sampleRate * 0.03), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0), seed = 7;
      for (var i = 0; i < len; i++) { seed = (seed * 16807) % 2147483647; d[i] = ((seed / 2147483647) * 2 - 1) * Math.pow(1 - i / len, 3); }
      var s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; bp.type = 'bandpass'; bp.frequency.value = f || 2400; bp.Q.value = 2.5; g.gain.value = vol;
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t0);
    }
    var SOUNDS = {
      // doğru (tek doğru hamle / doğru yer): tık + Mi5 → Si5
      ok: function (c, o, t) { tick(c, o, t, 0.32); pluck(c, o, t + 0.02, N.E5, 0.22, 0.34); pluck(c, o, t + 0.115, N.B5, 0.34, 0.30); },
      // yanlış: alçak, yumuşak, aşağı kayan iki "dum"
      bad: function (c, o, t) { pluck(c, o, t, N.A3, 0.2, 0.42, N.G3 * 0.96); pluck(c, o, t + 0.14, N.Fs3, 0.3, 0.4, N.D3); },
      // geçersiz giriş: çok kısa, alçak tık
      nope: function (c, o, t) { pluck(c, o, t, N.G3, 0.1, 0.3, N.D3 * 1.1); },
      // ara tahmin: yumuşak tek nota; ne kadar çok doğru yer, o kadar tiz (0..3)
      step: function (c, o, t, k) { tick(c, o, t, 0.18, 1800); pluck(c, o, t + 0.01, [N.G4, N.B4, N.D5, N.E5][Math.min(3, k || 0)], 0.18, 0.26); },
      // kilit dişlisi oturdu: kısa tık; doğru yer biraz tiz nota, yanlış yer sönük, yok neredeyse sessiz (m = 2/1/0)
      tick: function (c, o, t, m) {
        if (m === 2) { tick(c, o, t, 0.26, 2600); pluck(c, o, t + 0.01, N.B5, 0.12, 0.14); }
        else if (m === 1) { tick(c, o, t, 0.2, 1900); pluck(c, o, t + 0.01, N.D5, 0.1, 0.08); }
        else tick(c, o, t, 0.12, 1200);
      },
      // zafer: üç tık, Mi-Sol#-Si-Mi yükselen arpej, parıltı
      win: function (c, o, t) {
        tick(c, o, t, 0.25, 2000); tick(c, o, t + 0.07, 0.25, 2400); tick(c, o, t + 0.14, 0.3, 2900);
        [N.E5, N.Gs5, N.B5, N.E6].forEach(function (f, i) { pluck(c, o, t + 0.24 + i * 0.1, f, i === 3 ? 0.55 : 0.28, 0.3); });
        pluck(c, o, t + 0.24 + 3 * 0.1, N.E6 * 2, 0.35, 0.07);
      },
      // kayıp: "bad"den biraz uzun, sakin
      lose: function (c, o, t) { pluck(c, o, t, N.A3, 0.24, 0.4, N.G3 * 0.95); pluck(c, o, t + 0.17, N.Fs3, 0.3, 0.38, N.D3 * 1.02); pluck(c, o, t + 0.36, N.D3, 0.45, 0.34, N.D3 * 0.9); }
    };
    function mk(c) { var g = c.createGain(); g.gain.value = 0.8; g.connect(c.destination); return g; }
    function ensure() {
      if (ctx) return ctx;
      var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
      try { ctx = new AC(); } catch (e) { ctx = null; }
      return ctx;
    }
    /** İlk kullanıcı dokunuşunda sesi aç (iOS/Android otomatik çalma kuralı) */
    function unlock() {
      var c = ensure(); if (!c) return;
      if (c.state === 'suspended' && c.resume) c.resume();
      if (!unlocked) { // sessiz bir tampon çal: iOS'u uyandırır
        try { var b = c.createBuffer(1, 1, 22050), s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(0); unlocked = true; } catch (e) { /* yoksay */ }
      }
    }
    function play(name, arg) {
      if (!S.sound) return;
      (self.__sfxLog = self.__sfxLog || []).push(name);
      var c = ensure(); if (!c || !SOUNDS[name]) return;
      if (c.state === 'suspended' && c.resume) c.resume();
      var nowMs = Date.now(); if (nowMs - last < 40 && name === 'nope') return; last = nowMs;
      try { SOUNDS[name](c, mk(c), c.currentTime + 0.01, arg); } catch (e) { /* ses hatası oyunu bozmasın */ }
    }
    /** Test/önizleme: sesi çevrimdışı işle, örnekleri döndür */
    function render(name, arg) {
      var OAC = window.OfflineAudioContext || window.webkitOfflineAudioContext; if (!OAC) return Promise.resolve(null);
      var c = new OAC(1, 44100 * 1.4, 44100);
      SOUNDS[name](c, mk(c), 0.01, arg);
      return c.startRendering().then(function (buf) { return { rate: buf.sampleRate, data: Array.prototype.slice.call(buf.getChannelData(0)) }; });
    }
    return { unlock: unlock, play: play, render: render, names: Object.keys(SOUNDS) };
  })();
  var HAPTIC = { tick: [8], ok: [18, 40, 28], bad: [70, 50, 70], nope: [40], step: [12], win: [20, 40, 20, 40, 20, 40, 70], lose: [80, 60, 80, 60, 120] };
  function buzz(name) {
    if (!S.haptics) return;
    (self.__hapticLog = self.__hapticLog || []).push(name);
    if (!navigator.vibrate) return;
    try { navigator.vibrate(HAPTIC[name] || 20); } catch (e) { /* yoksay */ }
  }
  /** Ses + titreşim birlikte */
  function fx(name, arg) { Sfx.play(name, arg); buzz(name); }
  /** Klasik tahmin sonucu: taşlar tek tek "oturur" (CSS --d gecikmesiyle aynı ritim), her taşta kısa tık; sonda asıl ses (adım/zafer/kayıp).
   * Hareketi azalt ayarında hepsi anında. Girişi engellemez: yeni tahmin hemen yazılabilir. */
  var revealToken = 0;
  function reduceMotion() { try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; } }
  function revealFx(marks, name, arg) {
    var token = ++revealToken;
    if (reduceMotion()) { fx(name, arg); return; }
    marks.forEach(function (m, i) {
      setTimeout(function () { if (token !== revealToken) return; Sfx.play('tick', m); if (m === 2) buzz('tick'); }, 40 + i * REVEAL_STEP + 110);
    });
    setTimeout(function () { if (token !== revealToken) return; fx(name, arg); }, 40 + marks.length * REVEAL_STEP + 150);
  }


  /* ---------- Ortam ---------- */
  var ua = navigator.userAgent || '';
  var IS_IOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var IS_ANDROID = /Android/i.test(ua);
  /* Capacitor (Play APK) içinde mi? Orada "ana ekrana ekle" adımı, service worker ve web paylaşım yolları geçerli değil.
   * Test için ?native=1 ile de açılabilir. */
  var CAPJS = self.Capacitor;
  var IS_NATIVE = !!(CAPJS && ((CAPJS.isNativePlatform && CAPJS.isNativePlatform()) || (CAPJS.getPlatform && CAPJS.getPlatform() !== 'web'))) || /[?&]native=1(&|$)/.test(location.search);
  function plug(n) { var C2 = self.Capacitor; return (C2 && C2.Plugins && C2.Plugins[n]) || null; }
  var bakTimer;
  /** APK: kaydı Android'in kalıcı tercihlerine de yansıt (WebView verisi silinirse geri yüklenir). Eklenti yoksa sessizce atlar. */
  function nativeBackupWrite() {
    var P = IS_NATIVE && plug('Preferences'); if (!P) return;
    clearTimeout(bakTimer);
    bakTimer = setTimeout(function () { try { P.set({ key: STORE_KEY, value: JSON.stringify(S) }); } catch (e) { /* yoksay */ } }, 400);
  }
  function nativeRestore() {
    var P = IS_NATIVE && plug('Preferences'); if (!P) return Promise.resolve();
    try { if (localStorage.getItem(STORE_KEY)) return Promise.resolve(); } catch (e) { /* yoksay */ }
    var get = Promise.resolve(P.get({ key: STORE_KEY })).then(function (r) { var o = r && r.value ? parseState(r.value) : null; if (o) { mergeFrom(o); save(); } });
    return Promise.race([get, new Promise(function (res) { setTimeout(res, 900); })]).catch(function () { /* yoksay */ });
  }
  function isStandalone() {
    return IS_NATIVE || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; if (route.name === 'gate' || route.name === 'install') render(); });
  window.addEventListener('appinstalled', function () { S.addedAck = true; save(); });

  /* ---------- Oyun verisi ---------- */
  function dayRec(iso) { if (!S.days[iso]) S.days[iso] = {}; return S.days[iso]; }
  function isLegacy(ctx) { if (ctx.mode === 'mini') return !!ctx.legacy; var r = gameRec(ctx); return !!(r && r.lg); }
  function klasikSpec(idx) { return { slots: P.klasik.slots, symbols: P.klasik.symbols, maxGuesses: P.klasik.maxGuesses, secret: P.klasik.codes[idx] }; }
  function miniSpec(ctx) {
    if (ctx && isLegacy(ctx)) return { slots: P.legacy.mini.slots, symbols: P.legacy.mini.symbols, maxGuesses: P.legacy.mini.maxGuesses, secret: P.legacy.mini.secret, legacy: true };
    var idx = ctx && ctx.idx != null ? ctx.idx : dayIndex(todayNum());
    return { slots: P.mini.slots, symbols: P.mini.symbols, maxGuesses: P.mini.maxGuesses, secret: P.mini.codes[Math.max(0, Math.min(DAYS - 1, idx))] };
  }
  function ustaSpec(idx) { return { slots: P.usta.slots, symbols: P.usta.symbols, maxGuesses: P.usta.maxGuesses, secret: P.usta.codes[idx] }; }
  function tersineSpec(idx) { var t = P.tersine.puzzles[idx]; return { slots: P.tersine.slots, symbols: P.tersine.symbols, maxTries: P.tersine.maxTries, clues: t.clues, solution: t.solution }; }
  function legacyKlasikSpec(idx) { var L = P.legacy.klasik; return { slots: L.slots, symbols: L.symbols, maxGuesses: L.maxGuesses, secret: L.codes[idx], legacy: true }; }
  function legacyTersineSpec(idx) { var L = P.legacy.tersine, t = L.puzzles[idx]; return { slots: L.slots, symbols: L.symbols, maxTries: L.maxTries, clues: t.clues, solution: t.solution, legacy: true }; }
  var allCodesCache = {};
  function allCodes(slots, symbols) { var k = slots + 'x' + symbols; return allCodesCache[k] || (allCodesCache[k] = C.allCodes(slots, symbols)); }
  function remainingAfter(spec, guesses) {
    var clues = guesses.map(function (g) { return { guess: g, marks: C.feedback(spec.secret, g) }; });
    return C.consistent(allCodes(spec.slots, spec.symbols), clues).length;
  }

  /* ---------- v2.2.0: Tersine denetim yardımcıları ---------- */
  var tersineInfoCache = {};
  function codeId(c) { var v = 0; for (var i = 0; i < c.length; i++) v = v * 10 + c[i]; return v; }
  /** Tersine bulmacasının adayları, ayırıcı sayısı ve bir garantili 1. hamle ayırıcısı (önbellekli). */
  function tersineInfo(ctx, spec) {
    var k = (spec.legacy ? 'L' : 'N') + ctx.idx;
    if (tersineInfoCache[k]) return tersineInfoCache[k];
    var cands = C.consistent(allCodes(spec.slots, spec.symbols), spec.clues), n = cands.length;
    var info = { candidates: cands, count: n, splitters: 0, splitter: null, density: 0 };
    if (n >= 2) {
      var all = allCodes(spec.slots, spec.symbols), inC = {}, first = null, firstOut = null, cnt = 0;
      cands.forEach(function (c) { inC[codeId(c)] = 1; });
      for (var g = 0; g < all.length; g++) {
        var seen = {}, ok = true;
        for (var j = 0; j < n; j++) { var fk = C.fbKey(C.feedback(cands[j], all[g])); if (seen[fk]) { ok = false; break; } seen[fk] = 1; }
        if (!ok) continue;
        cnt++;
        if (first == null) first = all[g];
        if (firstOut == null && !inC[codeId(all[g])]) firstOut = all[g];
      }
      info.splitters = cnt; info.density = cnt / all.length;
      info.splitter = firstOut || first;
    }
    info.badgeEligible = n >= 2 && info.splitters > 0 && info.density < 0.02;
    return (tersineInfoCache[k] = info);
  }
  function isSplitterGuess(cands, guess) {
    if (cands.length < 2) return false;
    var seen = {};
    for (var j = 0; j < cands.length; j++) { var fk = C.fbKey(C.feedback(cands[j], guess)); if (seen[fk]) return false; seen[fk] = 1; }
    return true;
  }
  function tersineBadge(ctx, spec, rec) {
    if (ctx.mode !== 'tersine' || spec.legacy || !rec || !rec.tries || !rec.tries.length) return false;
    var info = tersineInfo(ctx, spec);
    return info.badgeEligible && isSplitterGuess(info.candidates, rec.tries[0].code);
  }
  function miniTiles(code) { return '<span class="mini-tiles">' + code.map(function (x) { return tile(x, null); }).join('') + '</span>'; }
  function fmtN(n) { return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); }

  /* ---------- v2.2.0: Klasik hamle analizi ---------- */
  var KLASIK_OPEN = { code: [0, 1, 2, 3], worst: 1296, expected: 526 }; // tüm uzayda hesaplanmış 1. hamle optimumu
  function fbId(secret, guess) { var m = C.feedback(secret, guess); return m[0] * 27 + m[1] * 9 + m[2] * 3 + m[3]; }
  /** Hızlı tarama: adaylar + küçük sonda kümesi içinden, kalan adayları en iyi bölen hamle. */
  function fastBestGuess(cands, played) {
    var probes = [[0, 1, 2, 3], [4, 5, 6, 7], [8, 9, 0, 1], [2, 3, 4, 5], [6, 7, 8, 9], [9, 8, 7, 6], [5, 4, 3, 2], [1, 0, 9, 8], [0, 0, 1, 1], [2, 2, 3, 3], [4, 4, 5, 5], [6, 6, 7, 7], [8, 8, 9, 9]];
    var pool = [], seen = {};
    cands.concat(probes).forEach(function (g) { var id = codeId(g); if (!seen[id] && played.indexOf(id) < 0) { seen[id] = 1; pool.push(g); } });
    var scoreSet = cands;
    if (pool.length * cands.length > 600000) {
      scoreSet = []; var step = cands.length / 600; for (var q = 0; q < 600; q++) scoreSet.push(cands[Math.floor(q * step)]);
    }
    var best = null, cnt = new Int32Array(81);
    for (var p = 0; p < pool.length; p++) {
      cnt.fill(0); var g = pool[p];
      for (var c = 0; c < scoreSet.length; c++) cnt[fbId(scoreSet[c], g)]++;
      var worst = 0, sq = 0; for (var k = 0; k < 81; k++) { if (cnt[k] > worst) worst = cnt[k]; sq += cnt[k] * cnt[k]; }
      var inC = cands.indexOf(g) >= 0 ? 0 : 1;
      if (!best || worst < best.worst || (worst === best.worst && (sq < best.sq || (sq === best.sq && inC < best.inC)))) best = { code: g, worst: worst, sq: sq, inC: inC };
    }
    return best;
  }
  function klasikAnalysisHTML(spec, rec) {
    var all = allCodes(spec.slots, spec.symbols), rows = '', cur = all, played = [];
    for (var i = 0; i < rec.guesses.length; i++) {
      var g = rec.guesses[i], before = cur.length;
      var mk = C.fbKey(C.feedback(spec.secret, g));
      var wonHere = mk === '2222';
      var after = wonHere ? 1 : cur.filter(function (c) { return C.fbKey(C.feedback(c, g)) === mk; }).length;
      var ref;
      if (i === 0) {
        var om = C.fbKey(C.feedback(spec.secret, KLASIK_OPEN.code));
        var oAfter = all.filter(function (c) { return C.fbKey(C.feedback(c, KLASIK_OPEN.code)) === om; }).length;
        ref = '<div class="ha-ref"><span class="ha-tag">1. hamle optimumu</span>' + miniTiles(KLASIK_OPEN.code) +
          '<span>bu kodda ' + fmtN(oAfter) + ' bırakırdı · en kötü durumda ' + fmtN(KLASIK_OPEN.worst) + ', ortalama ' + fmtN(KLASIK_OPEN.expected) + ' kalır</span>' +
          (after <= oAfter ? '<span class="ha-good">Optimum düzeyde ✓</span>' : '') + '</div>';
      } else if (before <= 1) {
        ref = '<div class="ha-ref"><span>Kod zaten tek seçenekti.</span></div>';
      } else {
        var b = fastBestGuess(cur, played);
        var bm = C.fbKey(C.feedback(spec.secret, b.code));
        var bAfter = cur.filter(function (c) { return C.fbKey(C.feedback(c, b.code)) === bm; }).length;
        ref = '<div class="ha-ref"><span class="ha-tag alt">Güçlü alternatif (hızlı tarama)</span>' + miniTiles(b.code) +
          '<span>bu kodda ' + fmtN(bAfter) + ' bırakırdı</span>' + (after <= bAfter ? '<span class="ha-good">Bu kadar iyi ✓</span>' : '') + '</div>';
      }
      rows += '<div class="ha-row"><div class="ha-top"><span class="ha-n">' + (i + 1) + '.</span>' + miniTiles(g) +
        '<span class="ha-rem">' + fmtN(before) + ' → <b>' + fmtN(after) + '</b></span></div>' + ref + '</div>';
      played.push(codeId(g));
      cur = cur.filter(function (c) { return C.fbKey(C.feedback(c, g)) === mk; });
    }
    return '<details class="ha mt16" id="hamleAnalizi"><summary>Hamle Analizi<span class="ha-sub">kalan olasılık: önce → sonra</span></summary><div class="ha-body">' + rows +
      '<p class="ha-note">Başlangıçta ' + fmtN(all.length) + ' olası kod vardı. 1. hamle tüm açılışlar arasından hesaplanmış optimumla karşılaştırılır. Sonraki hamlelerde karşılaştırma, kalan adaylar ve küçük bir deneme kümesi üzerinde yapılan hızlı taramadır; mutlak en iyi hamle değildir.</p></div></details>';
  }
  /** Bir oyunun kaydı (yoksa oluşturur). ctx: {mode, iso, idx} */
  function gameRec(ctx, create) {
    if (ctx.mode === 'mini' && ctx.legacy) { if (!S.mini && create) S.mini = { guesses: [], status: 'playing', notes: {}, lg: 1 }; return S.mini; }
    var d = S.days[ctx.iso];
    if ((!d || !d[ctx.mode]) && !create) return null;
    d = dayRec(ctx.iso);
    if (!d[ctx.mode]) d[ctx.mode] = ctx.mode === 'tersine' ? { tries: [], status: 'playing', notes: {}, rv: 2 } : { guesses: [], status: 'playing', notes: {}, rv: 2 };
    return d[ctx.mode];
  }
  function specFor(ctx) {
    var lg = isLegacy(ctx);
    if (ctx.mode === 'mini') return miniSpec(ctx);
    if (ctx.mode === 'usta') return ustaSpec(ctx.idx);
    if (ctx.mode === 'klasik') return lg ? legacyKlasikSpec(ctx.idx) : klasikSpec(ctx.idx);
    return lg ? legacyTersineSpec(ctx.idx) : tersineSpec(ctx.idx);
  }
  function todayCtx(mode) { var n = todayNum(); var c = { mode: mode, iso: C.isoFromDayNumber(n), idx: dayIndex(n) }; if (mode === 'mini' && legacyMiniOpen()) c.legacy = true; return c; };
  /** Eski kuralla başlanmış Mini hâlâ yarım ise o oynanır; bitmiş eski Mini yerinde kalır, yenisi günlük olur. */
  function legacyMiniOpen() { return !!(S.mini && S.mini.lg && S.mini.status === 'playing'); }

  function syncDay() { var n = deviceDay(); if (n > (S.maxDay || 0)) { S.maxDay = n; save(); } }
  /** Sunucu saatiyle karşılaştır (aynı sitenin HEAD yanıtındaki Date başlığı). Çevrimdışıysa sessizce vazgeçer. */
  function probeClock() {
    if (!/^https?:$/.test(location.protocol) || !window.fetch) return Promise.resolve();
    var ac = window.AbortController ? new AbortController() : null, to = setTimeout(function () { if (ac) ac.abort(); }, 5000), t0 = Date.now();
    return fetch(location.pathname + '?probe=' + t0, { method: 'HEAD', cache: 'no-store', signal: ac ? ac.signal : undefined }).then(function (res) {
      clearTimeout(to);
      var h = res.headers.get('date'), srv = h ? Date.parse(h) : NaN; if (isNaN(srv)) return;
      var t1 = Date.now(), diff = (srv + 500) - (t0 + t1) / 2;   // Date başlığı saniye çözünürlüklü
      clockOffset = Math.abs(diff) > 120000 ? diff : 0;
      S.maxDay = deviceDay();   // sunucu doğrulaması en son görülen günü de düzeltir (geri de gidebilir)
      save();
    }).catch(function () { clearTimeout(to); });
  }

  /* ---------- Seri ve rapor ---------- */
  function played(rec) { return rec && ((rec.guesses && rec.guesses.length) || (rec.tries && rec.tries.length)); }
  /** Gün bitti: Klasik ya da Tersine’den en az biri kazandı veya kaybetti (ısınma/Mini sayılmaz). */
  function dayFinished(iso) {
    var d = S.days[iso]; if (!d) return false;
    return (d.klasik && d.klasik.status !== 'playing') || (d.tersine && d.tersine.status !== 'playing') || (d.usta && d.usta.status !== 'playing');
  }
  /** Gün çözüldü: Klasik ya da Tersine’den en az biri kazanıldı. */
  function dayWon(iso) {
    var d = S.days[iso]; if (!d) return false;
    return (d.klasik && d.klasik.status === 'won') || (d.tersine && d.tersine.status === 'won') || (d.usta && d.usta.status === 'won');
  }
  /** Gün oynandı: o gün en az bir tahmin/deneme var (yarım oyun dahil). */
  function dayPlayed(iso) {
    var d = S.days[iso]; if (!d) return false;
    return played(d.klasik) || played(d.tersine) || played(d.usta);
  }
  function hasResultHistory() {
    return Object.keys(S.days || {}).some(function (iso) {
      var d = S.days[iso] || {};
      return (d.klasik && (d.klasik.status === 'won' || d.klasik.status === 'lost')) ||
             (d.tersine && (d.tersine.status === 'won' || d.tersine.status === 'lost')) ||
             (d.usta && (d.usta.status === 'won' || d.usta.status === 'lost'));
    });
  }
  function countBack(from, pred) {
    var n = from, c = 0;
    while (pred(C.isoFromDayNumber(n))) { c++; n--; }
    return c;
  }
  function maxRun(pred) {
    var best = 0, run = 0, prev = null;
    Object.keys(S.days).filter(pred).sort().forEach(function (iso) {
      var n = C.parseISO(iso);
      run = prev !== null && n === prev + 1 ? run + 1 : 1;
      prev = n;
      if (run > best) best = run;
    });
    return best;
  }
  /** Oynama serisi: bitirdiğin ardışık günler (kazanıp kaybetmek fark etmez); atlanan günde 0 olur. */
  function playStreak() {
    var n = todayNum();
    if (!dayFinished(C.isoFromDayNumber(n))) n--;
    return countBack(n, dayFinished);
  }
  /** Kazanma serisi: yalnızca çözdüğün ardışık günler; kayıp veya atlanan günde 0 olur. */
  function winStreak() {
    var n = todayNum(), iso = C.isoFromDayNumber(n);
    if (dayFinished(iso)) { if (!dayWon(iso)) return 0; }
    else { n--; if (!dayWon(C.isoFromDayNumber(n))) return 0; }
    return countBack(n, dayWon);
  }
  function playedDaysCount() { return Object.keys(S.days || {}).filter(dayPlayed).length; }
  /**
   * Üç ölçü: oynama serisi, kazanma serisi, toplam oynanan.
   * Günlük kayıtta kazanma/kaybetme varsa tarihçeden yeniden hesaplanır (eski kayıtlarda da doğru olur).
   * Tarihçe yoksa saklı değerler (varsa) olduğu gibi bırakılır.
   */
  /** Tek modun kendi serisi (Usta): o modu bitirdiği ardışık günler. */
  function modeStreak(mode) {
    var fin = function (iso) { var d = S.days[iso]; return !!(d && d[mode] && d[mode].status !== 'playing'); };
    var won = function (iso) { var d = S.days[iso]; return !!(d && d[mode] && d[mode].status === 'won'); };
    var n = todayNum(), iso = C.isoFromDayNumber(n), play, win;
    play = countBack(fin(iso) ? n : n - 1, fin);
    if (fin(iso)) win = won(iso) ? countBack(n, won) : 0;
    else win = won(C.isoFromDayNumber(n - 1)) ? countBack(n - 1, won) : 0;
    return { play: play, win: win, maxPlay: Math.max(maxRun(fin), play), maxWin: Math.max(maxRun(won), win) };
  }
  function streaks() {
    if (hasResultHistory()) {
      var play = playStreak(), win = winStreak();
      return { play: play, maxPlay: Math.max(maxRun(dayFinished), play), win: win, maxWin: Math.max(maxRun(dayWon), win), played: playedDaysCount() };
    }
    return {
      play: S.playStreak || 0,
      maxPlay: Math.max(S.maxPlayStreak || 0, S.playStreak || 0),
      win: S.winStreak || 0,
      maxWin: Math.max(S.maxWinStreak || 0, S.winStreak || 0),
      played: S.playedDays || playedDaysCount()
    };
  }
  function streak() { return streaks().play; }
  function buildReport() {
    var isos = Object.keys(S.days).sort();
    var playedDays = [], details = [], k = { n: 0, w: 0, half: 0 }, t = { n: 0, w: 0, half: 0 };
    isos.forEach(function (iso) {
      var d = S.days[iso], num = C.parseISO(iso), parts = [];
      if (played(d.klasik)) {
        k.n++; if (d.klasik.status === 'won') k.w++; if (d.klasik.status === 'playing') k.half++;
        parts.push('Klasik ' + (d.klasik.status === 'won' ? '✓' + d.klasik.guesses.length : d.klasik.status === 'lost' ? '✗' + (d.klasik.remaining != null ? ' (' + d.klasik.remaining + ' olasılık)' : '') : 'yarım'));
      }
      if (played(d.tersine)) {
        t.n++; if (d.tersine.status === 'won') t.w++; if (d.tersine.status === 'playing') t.half++;
        parts.push('Tersine ' + (d.tersine.status === 'won' ? '✓' + d.tersine.tries.length : d.tersine.status === 'lost' ? '✗' : 'yarım'));
      }
      if (parts.length) { playedDays.push(dayIndex(num) + 1); details.push('G' + (dayIndex(num) + 1) + ' ' + fmtShort(num) + ': ' + parts.join(' · ')); }
    });
    var openedDays = Object.keys(S.opened).sort().map(function (iso) { return dayIndex(C.parseISO(iso)) + 1; });
    var mini = S.mini;
    var miniLine = !played(mini) ? '0' : '1 (' + (mini.status === 'won' ? 'tamamlandı, ' + mini.guesses.length + ' tahminde çözüldü' : mini.status === 'lost' ? 'tamamlandı, çözülemedi' : 'yarım') + ')';
    var shareGames = Object.keys(S.sharedGames || {}).length, st = streaks();
    var lines = [
      APP_UP + ' rapor',
      'Oynanan günler: ' + (playedDays.length ? playedDays.join(', ') : '-'),
      'Açılan günler: ' + (openedDays.length ? openedDays.join(', ') : '-'),
      'Paylaşım: ' + S.shares + (S.shares ? ' (' + shareGames + ' farklı oyun)' : ''),
      'Mini: ' + miniLine,
      'Klasik: ' + k.n + ' oyun (' + k.w + ' çözüldü' + (k.half ? ', ' + k.half + ' yarım' : '') + ')',
      'Tersine: ' + t.n + ' oyun (' + t.w + ' çözüldü' + (t.half ? ', ' + t.half + ' yarım' : '') + ')',
      'Oynanan gün: ' + st.played,
      'Oynama serisi: ' + st.play + ' gün (en uzun ' + st.maxPlay + ')',
      'Kazanma serisi: ' + st.win + ' gün (en uzun ' + st.maxWin + ')',
      'Öğretici: ' + (S.tutorial === 'done' ? 'tamamlandı' + (S.tutorialScore ? ' (' + S.tutorialScore + ' doğru)' : '') : S.tutorial === 'skipped' ? 'atlandı' : 'yok'),
      'Ana ekrandan açıldı: ' + (S.standalone ? 'evet' : 'hayır'),
      'Ses/titreşim: ' + (S.sound ? 'açık' : 'kapalı') + ' / ' + (S.haptics ? 'açık' : 'kapalı'),
      'Cihaz: ' + (IS_IOS ? 'iOS' : IS_ANDROID ? 'Android' : 'diğer'),
      'Ayrıntı:'
    ].concat(details.length ? details : ['-']).concat(['Başlangıç: ' + CFG.startDate + ' · sürüm ' + APP_VERSION]);
    return lines.join('\n');
  }

  /* ---------- Paylaşım ---------- */
  function shareURL() {
    if (CFG.shareUrl) return CFG.shareUrl;   // APK'da mağaza bağlantısı (config.js → shareUrl)
    var u = location.origin + location.pathname.replace(/index\.html$/, '');
    return /^https?:/.test(u) && !IS_NATIVE ? u : '';
  }
  function sq(mark) {
    if (S.hc) return mark === 2 ? '🟧' : mark === 1 ? '🟦' : '⬛';
    return mark === 2 ? '🟩' : mark === 1 ? '🟨' : '⬛';
  }
  function buildShare(ctx) {
    var rec = gameRec(ctx), spec = specFor(ctx), head, lines = [];
    var n = ctx.idx + 1;
    if (ctx.mode === 'mini') head = ctx.legacy ? APP + ' • Mini (ilk oyun)' : APP + ' #' + n + ' • Mini';
    else head = APP + ' #' + n + ' • ' + MODE_NAME[ctx.mode];
    lines.push(head);
    if (ctx.mode === 'tersine') {
      lines.push(rec.status === 'won' ? 'Çözüldü ' + rec.tries.length + '. denemede' : 'Çözülemedi');
      if (!spec.legacy && tersineBadge(ctx, spec, rec)) lines.push('Garantili hamle ✓');
      if (spec.legacy) lines.push(rec.tries.map(function (tr) { return sameCode(tr.code, spec.solution) ? (S.hc ? '🟧' : '🟩') : '🟥'; }).join(''));
      else rec.tries.forEach(function (tr) { lines.push(C.feedback(spec.solution, tr.code).map(sq).join('')); });
    } else if (ctx.mode === 'usta') {
      lines.push(rec.status === 'won' ? 'Çözüldü ' + rec.guesses.length + ' tahminde' : 'Çözülemedi • son hamlede ' + rec.remaining + ' olasılık kalmıştı');
      rec.guesses.forEach(function (g) { var c = countFB(spec.secret, g); lines.push('●'.repeat(c.exact) + '◐'.repeat(c.near) + '  (' + c.exact + ' doğru yerde, ' + c.near + ' yanlış yerde)'); });
    } else {
      lines.push(rec.status === 'won' ? 'Çözüldü ' + rec.guesses.length + ' tahminde' : 'Çözülemedi • son hamlede ' + rec.remaining + ' olasılık kalmıştı');
      rec.guesses.forEach(function (g) { lines.push(C.feedback(spec.secret, g).map(sq).join('')); });
    }
    var url = shareURL();
    lines.push('Sen de çöz:' + (url ? ' ' + url : ''));
    return lines.join('\n');
  }
  function copyText(text) {
    function legacy() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select(); ta.setSelectionRange(0, text.length);
        var ok = document.execCommand('copy'); document.body.removeChild(ta); return ok;
      } catch (e) { return false; }
    }
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacy(); });
    }
    return Promise.resolve(legacy());
  }
  function countShare(key) { S.shares++; S.sharedGames[key] = (S.sharedGames[key] || 0) + 1; save(); }
  function canShareFiles(file) { try { return !!(navigator.share && navigator.canShare && navigator.canShare({ files: [file] })); } catch (e) { return false; } }
  /** Paylaş: kart görseli + metin (navigator.share files) → yalnız metin → panoya kopyala */
  function doShare(ctx, viaCopyOnly) {
    var text = buildShare(ctx), key = ctx.mode + ':' + (ctx.iso || 'mini');
    var mobileShare = !!(navigator.share && (IS_IOS || IS_ANDROID));
    if (viaCopyOnly || !(mobileShare || (navigator.share && navigator.canShare))) { fallbackCopy(text, key); return; }
    function done() { countShare(key); toast('Paylaşıldı'); render(); }
    if (IS_NATIVE && plug('Share') && plug('Filesystem')) { nativeShareCard(ctx, text).then(done, function (e) { if (e && /cancel/i.test(String(e.message || e))) return; fallbackCopy(text, key); }); return; }
    function textOnly() {
      if (!mobileShare) { fallbackCopy(text, key); return; }
      navigator.share({ text: text }).then(done, function (e) { if (e && e.name === 'AbortError') return; fallbackCopy(text, key); });
    }
    cardBlob(ctx).then(function (blob) {
      var file = null; try { file = blob ? fileFor(blob, ctx) : null; } catch (e) { file = null; }
      if (file && canShareFiles(file)) {
        navigator.share({ files: [file], text: text }).then(done, function (e) { if (e && e.name === 'AbortError') return; textOnly(); });
      } else textOnly();
    }, textOnly);
  }
  /** APK: kart görselini önbelleğe yaz, Android paylaşım menüsünü aç (WebView'da blob indirme ve Web Share çalışmaz).
   * Gereken eklentiler: @capacitor/share + @capacitor/filesystem (kurulu değilse çağrılmaz, metin kopyalama devreye girer). */
  function nativeShareCard(ctx, text) {
    return cardBlob(ctx).then(function (blob) {
      if (!blob) throw new Error('kart yok');
      return new Promise(function (res, rej) { var fr = new FileReader(); fr.onload = function () { res(String(fr.result).split(',')[1]); }; fr.onerror = rej; fr.readAsDataURL(blob); });
    }).then(function (b64) {
      return plug('Filesystem').writeFile({ path: 'kombolock-paylasim.png', data: b64, directory: 'CACHE' });
    }).then(function (r) {
      var o = { title: APP, dialogTitle: 'Sonucunu paylaş', files: [r.uri] }; if (text) o.text = text;
      return plug('Share').share(o);
    });
  }
  /** Görsel olarak kaydet: PNG indir (iPhone'da paylaşım menüsünden "Görüntüyü Kaydet") */
  function saveCard(ctx) {
    if (IS_NATIVE && plug('Share') && plug('Filesystem')) { nativeShareCard(ctx, '').catch(function (e) { if (!(e && /cancel/i.test(String(e.message || e)))) toast('Görsel oluşturulamadı'); }); return; }
    cardBlob(ctx).then(function (blob) {
      if (!blob) { toast('Görsel oluşturulamadı'); return; }
      var file = fileFor(blob, ctx);
      if (IS_IOS && canShareFiles(file)) { navigator.share({ files: [file] }).catch(function () { /* vazgeçti */ }); return; }
      var url = URL.createObjectURL(blob), a = document.createElement('a');
      a.href = url; a.download = file.name; a.style.display = 'none'; document.body.appendChild(a); a.click(); document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      toast(IS_ANDROID ? 'Görsel kaydedildi (İndirilenler klasörü)' : 'Görsel kaydedildi');
    });
  }
  function fallbackCopy(text, key) {
    copyText(text).then(function (ok) {
      if (ok) { if (key) countShare(key); toast(key ? 'Kopyalandı — WhatsApp’a yapıştırabilirsin' : 'Kopyalandı'); render(); }
      else showTextModal(key ? 'Paylaşım metni' : 'Rapor', text, key);
    });
  }
  function showTextModal(title, text, key) {
    closeModal();
    var bg = document.createElement('div'); bg.className = 'modal-bg'; bg.id = 'modal';
    bg.innerHTML = '<div class="modal" role="dialog" aria-label="' + title + '"><h3 class="h">' + title + '</h3><p class="small muted" style="margin-bottom:10px">Otomatik kopyalanamadı. Metni basılı tutup “Tümünü seç” ve “Kopyala” de.</p><textarea readonly></textarea><button class="btn secondary mt12" data-a="closeModal">Kapat</button></div>';
    bg.querySelector('textarea').value = text;
    document.body.appendChild(bg);
    if (key) countShare(key);
  }
  function closeModal() { var m = $('#modal'); if (m) m.remove(); }

  /* ---------- Sonuç kartı (görsel) ---------- */
  var SITE_URL = CFG.shareUrl || 'https://ebubekirciftel.github.io/KomboLock/';
  var CARD_SHOW_SYMBOLS = false; // true: karoların içinde semboller de görünür (oyunu bilmeyene ipucu verir, bu yüzden kapalı)
  var CARD_W = 1080, CARD_H = 1350;
  var SYM_COLORS = TOKEN_COLORS; var SYM_COLORS_OLD = ['#FF6B7A', '#4BA3FF', '#FFC44D', '#B794F6', '#3DDC97', '#FF8B3D', '#FF7AC8', '#5ED3F3'];
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  var SYM_CANVAS = [
    'M12 3.4a8.6 8.6 0 1 1 0 17.2a8.6 8.6 0 1 1 0-17.2Z', 'M7 4.6h10a2.4 2.4 0 0 1 2.4 2.4v10a2.4 2.4 0 0 1-2.4 2.4H7a2.4 2.4 0 0 1-2.4-2.4V7A2.4 2.4 0 0 1 7 4.6Z'
  ].concat(SYM_PATHS.slice(2, 8).map(function (p) { return p.replace(/^<path d="/, '').replace(/"\/>$/, ''); }));
  SYM_CANVAS.push(SYM_PATHS[8].replace(/^<path d="/, '').replace(/"\/>$/, ''), SYM_PATHS[9].replace(/^<path d="/, '').replace(/"\/>$/, ''));
  function drawSym(g, i, cx, cy, size, color) {
    var p = new Path2D(SYM_CANVAS[i]); g.save(); g.translate(cx - size / 2, cy - size / 2); g.scale(size / 24, size / 24); g.fillStyle = color; g.fill(p, 'evenodd'); g.restore();
  }
  /** Parlak jeton rozeti (uygulamadaki köşe rozetleriyle aynı dil): renk + şekil birlikte. kind: 2 ✓ nane · 1 ↔ kehribar · 0 ✕ gri · 'bad' ✕ kırmızı */
  /* v2.1.1: paylaşım kartı aktif temanın renkleriyle çizilir (Normal · Gece · Siyah; Telefonla aynı → o anki tema) */
  var CP = null;
  function cardPalette() {
    var t = themeNow();
    if (t === 'night') return { bg: '#1A1214', card: '#2A1F21', accent: '#E8A060', a: '232,160,96', text: '#EADCCB', t: '234,220,203', ok: '#6FCDB0', mid: '#E6CB5C', m: '230,203,92',
      k2: ['#A6E3CF', '#6FCDB0', '#4FAE92', '#0E2A20'], k1: ['#F2DD8E', '#E6CB5C', '#C2A73B', '#3A2C00'], k0: ['#6E5F5F', '#584A4B', '#463A3B', '#EADCCB'] };
    return { bg: t === 'siyah' ? '#000000' : '#070B0C', card: t === 'siyah' ? '#0E1313' : '#121A1C', accent: '#2EE9C2', a: '46,233,194', text: '#F3F7F6', t: '243,247,246', ok: '#2EE9C2', mid: '#FFC44D', m: '255,196,77',
      k2: ['#8BF8E1', '#2EE9C2', '#11B696', '#04221B'], k1: ['#FFE39A', '#FFC44D', '#DD9410', '#3A2600'], k0: ['#6B787B', '#4B5659', '#2C3538', '#F3F7F6'] };
  }
  function drawBadge(g, cx, cy, r, kind) {
    var hc = S.hc, P = {
      2: hc ? ['#FFC77A', '#FF9F1C', '#D27A00', '#04221B'] : CP.k2,
      1: hc ? ['#9AD2FF', '#3FA7FF', '#1D78CC', '#06223A'] : CP.k1,
      0: CP.k0,
      bad: ['#FF9AA5', '#FF6B7A', '#D14457', '#3A0A12']
    }[kind];
    g.save();
    g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = r * .35; g.shadowOffsetY = r * .14;
    var gr = g.createLinearGradient(0, cy - r, 0, cy + r); gr.addColorStop(0, P[0]); gr.addColorStop(.52, P[1]); gr.addColorStop(1, P[2]);
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); g.shadowColor = 'transparent';
    var hl = g.createRadialGradient(cx - r * .32, cy - r * .5, 0, cx - r * .32, cy - r * .5, r * 1.05); hl.addColorStop(0, 'rgba(255,255,255,' + (kind === 0 ? '.35' : '.7') + ')'); hl.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = hl; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
    g.lineWidth = r * .06; g.strokeStyle = 'rgba(0,0,0,.22)'; g.beginPath(); g.arc(cx, cy, r - r * .03, 0, 7); g.stroke();
    g.strokeStyle = P[3]; g.lineCap = 'round'; g.lineJoin = 'round'; g.lineWidth = r * .15; g.beginPath();
    var k = r / 10;   // glif 20x20 kutuda tasarlandı (CSS rozetle aynı çizgiler)
    function pt(a, b) { return [cx + (a - 10) * k * 1.24, cy + (b - 10) * k * 1.24]; }
    function M(a, b) { var q = pt(a, b); g.moveTo(q[0], q[1]); } function Ln(a, b) { var q = pt(a, b); g.lineTo(q[0], q[1]); }
    if (kind === 2) { M(5.2, 10.4); Ln(8.4, 13.6); Ln(14.8, 6.8); }
    else if (kind === 1) { M(4.5, 7.5); Ln(15.5, 7.5); M(12.5, 4.5); Ln(15.5, 7.5); Ln(12.5, 10.5); M(15.5, 13); Ln(4.5, 13); M(7.5, 10); Ln(4.5, 13); Ln(7.5, 16); }
    else { M(6, 6); Ln(14, 14); M(14, 6); Ln(6, 14); }
    g.stroke(); g.restore();
  }
  /** Karo (sonuç kartı, sembolsüz = bilgi sızdırmaz): 2 doğru yer = ince nane halka + parıltı · 1 yanlış yer = kesik kehribar çerçeve · 0 yok = soluk.
   * Ortada uygulamadakiyle aynı parlak rozet (renk + ✓ ↔ ✕ şekli). */
  function drawMarkTile(g, x, y, s, mark, sy) {
    var hc = S.hc, ok = hc ? '#FF9F1C' : CP.ok, mid = hc ? '#3FA7FF' : CP.mid, cx = x + s / 2, cy = y + s / 2;
    g.save();
    if (mark === 2) {
      g.shadowColor = hc ? 'rgba(255,159,28,.5)' : 'rgba(' + CP.a + ',.5)'; g.shadowBlur = s * .14;
      rr(g, x, y, s, s, s * .24); g.fillStyle = hc ? 'rgba(255,159,28,.2)' : 'rgba(' + CP.a + ',.16)'; g.fill(); g.shadowColor = 'transparent';
      g.lineWidth = s * .03; g.strokeStyle = ok; rr(g, x + s * .02, y + s * .02, s * .96, s * .96, s * .22); g.stroke();
    } else if (mark === 1) {
      rr(g, x, y, s, s, s * .24); g.fillStyle = hc ? 'rgba(63,167,255,.2)' : 'rgba(' + CP.m + ',.16)'; g.fill();
      g.lineWidth = s * .045; g.strokeStyle = mid; g.setLineDash([s * .17, s * .1]); g.lineCap = 'round'; rr(g, x + s * .03, y + s * .03, s * .94, s * .94, s * .22); g.stroke(); g.setLineDash([]);
    } else if (mark === 0) {
      rr(g, x, y, s, s, s * .24); g.fillStyle = 'rgba(' + CP.t + ',.03)'; g.fill();
      g.lineWidth = s * .025; g.strokeStyle = 'rgba(' + CP.t + ',.2)'; rr(g, x + 2, y + 2, s - 4, s - 4, s * .22); g.stroke();
    } else if (mark === 'bad') { // Tersine: yanlış deneme
      rr(g, x, y, s, s, s * .24); g.fillStyle = 'rgba(255,107,122,.16)'; g.fill(); g.lineWidth = s * .04; g.strokeStyle = '#FF6B7A'; rr(g, x + 3, y + 3, s - 6, s - 6, s * .22); g.stroke();
    } else { // boş
      g.lineWidth = s * .03; g.strokeStyle = 'rgba(' + CP.t + ',.14)'; g.setLineDash([s * .1, s * .09]); rr(g, x + 2, y + 2, s - 4, s - 4, s * .22); g.stroke();
    }
    g.restore();
    if (CARD_SHOW_SYMBOLS && sy != null) { g.save(); drawSym(g, vs(sy), cx, cy, s * .52, mark === 0 ? 'rgba(255,255,255,.35)' : SYM_COLORS[vs(sy)]); g.restore(); }
    if (mark === 2 || mark === 1 || mark === 0 || mark === 'bad') drawBadge(g, cx, cy, s * .27, mark);
  }
  /** Gün plakası (kart): fırçalı metal hap + perçinler + nane numara. CSS .plate ile aynı görünüm. */
  function drawPlate(g, x, y, h, text, H) {
    g.save(); g.font = '700 ' + Math.round(h * .5) + 'px ' + H; var tw = g.measureText(text).width, rv = h * .34, w = Math.round(tw + rv * 2 + h * .62);
    g.shadowColor = 'rgba(0,0,0,.5)'; g.shadowBlur = h * .2; g.shadowOffsetY = h * .07;
    var gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#3A4548'); gr.addColorStop(.5, '#222B2E'); gr.addColorStop(1, '#141A1C');
    rr(g, x, y, w, h, h / 2); g.fillStyle = gr; g.fill(); g.shadowColor = 'transparent';
    g.save(); rr(g, x, y, w, h, h / 2); g.clip(); g.strokeStyle = 'rgba(255,255,255,.035)'; g.lineWidth = 1;
    for (var yy = y + 3; yy < y + h; yy += 4) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); } g.restore();
    g.lineWidth = 2; g.strokeStyle = 'rgba(255,255,255,.18)'; rr(g, x + 1, y + 1, w - 2, h - 2, h / 2 - 1); g.stroke();
    g.strokeStyle = 'rgba(0,0,0,.5)'; rr(g, x, y + 1, w, h - 1, h / 2); g.stroke();
    [x + h * .27, x + w - h * .27].forEach(function (cx) { var cy = y + h / 2, r = h * .075, rg = g.createRadialGradient(cx - r * .3, cy - r * .3, 0, cx, cy, r * 1.3); rg.addColorStop(0, '#9AA8AB'); rg.addColorStop(1, '#3D494C'); g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill(); });
    g.fillStyle = CP.ok; g.shadowColor = 'rgba(' + CP.a + ',.45)'; g.shadowBlur = h * .18; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(text, x + w / 2, y + h * .68);
    g.restore(); return w;
  }
  function drawWordmark(g, x, y, h) {
    var k = h / WM.h; g.save(); g.translate(x - WM.x * k, y - WM.y * k); g.scale(k, k);
    WM_PATHS.forEach(function (pp) { g.fillStyle = pp[0]; g.fill(new Path2D(pp[1])); });
    g.restore();
  }
  var cardLogo = null, cardLogoTried = false;
  function loadCardLogo() {
    if (cardLogo || cardLogoTried) return Promise.resolve();
    cardLogoTried = true;
    return new Promise(function (res) {
      try {
        var t = document.createElement('span'); t.className = 'logo'; t.style.display = 'none'; document.body.appendChild(t);
        var m = /url\(["']?([^"')]+)["']?\)/.exec(getComputedStyle(t).backgroundImage || ''); document.body.removeChild(t);
        if (!m) return res();
        var im = new Image(); im.onload = function () { cardLogo = im; res(); }; im.onerror = function () { res(); }; im.src = m[1];
        setTimeout(res, 1500);
      } catch (e) { res(); }
    });
  }
  function cardData(ctx) {
    var rec = gameRec(ctx), spec = specFor(ctx), won = rec.status === 'won', n = ctx.idx + 1;
    var d = { won: won, mode: ctx.mode };
    d.modeLabel = ctx.mode === 'mini' ? 'MİNİ · ISINMA' : MODE_NAME[ctx.mode].toLocaleUpperCase('tr'); d.legacy = !!spec.legacy;
    d.num = (ctx.mode === 'mini' && ctx.legacy) ? 0 : n;
    d.date = ctx.iso ? fmtDate(C.parseISO(ctx.iso)) : '';
    if (ctx.mode === 'tersine') {
      d.title = won ? 'Buldum!' : 'Bu sefer olmadı';
      d.sub = won ? rec.tries.length + '. denemede' : spec.maxTries + ' deneme bitti';
      if (spec.legacy) d.rows = rec.tries.map(function (tr) { return new Array(spec.slots).fill(sameCode(tr.code, spec.solution) ? 2 : 'bad'); });
      else d.rows = rec.tries.map(function (tr) { return C.feedback(spec.solution, tr.code); });
      d.totalRows = spec.maxTries;
    } else {
      if (ctx.mode === 'usta') d.counts = rec.guesses.map(function (g) { return countFB(spec.secret, g); });
      d.title = won ? 'Çözdüm!' : 'Bu sefer olmadı';
      d.sub = won ? rec.guesses.length + ' tahminde' : 'Son hamlede ' + rec.remaining + ' olasılık kalmıştı';
      d.rows = rec.guesses.map(function (g) { return C.feedback(spec.secret, g); });
      d.symRows = rec.guesses;
      d.totalRows = spec.maxGuesses;
    }
    d.slots = spec.slots;
    return d;
  }
  /** Kartı canvas'a çizer (1080×1350). */
  function drawCard(ctx) {
    setView(ctx, specFor(ctx)); // v200a5: kart, sonuç ekranı dışında üretilse de mod görünümünü kullansın
    var d = cardData(ctx), cv = document.createElement('canvas'); cv.width = CARD_W; cv.height = CARD_H; var g = cv.getContext('2d');
    CP = cardPalette(); var accent = CP.accent, H = 'Outfit, -apple-system, "Segoe UI", Roboto, sans-serif';
    g.fillStyle = CP.bg; g.fillRect(0, 0, CARD_W, CARD_H); // v2.1.0: parıltı sadeleşti
    var gl = g.createRadialGradient(CARD_W / 2, -80, 40, CARD_W / 2, -80, 900); gl.addColorStop(0, 'rgba(' + CP.a + ',.07)'); gl.addColorStop(1, 'rgba(' + CP.a + ',0)'); g.fillStyle = gl; g.fillRect(0, 0, CARD_W, CARD_H);
    var gl2 = g.createRadialGradient(CARD_W / 2, CARD_H + 100, 40, CARD_W / 2, CARD_H + 100, 800); gl2.addColorStop(0, d.won ? 'rgba(' + CP.a + ',.05)' : 'rgba(255,107,122,.05)'); gl2.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gl2; g.fillRect(0, 0, CARD_W, CARD_H);
    // çerçeve
    g.lineWidth = 3; g.strokeStyle = 'rgba(' + CP.t + ',.1)'; rr(g, 30, 30, CARD_W - 60, CARD_H - 60, 56); g.stroke();
    // BRAND: logo + sözcük logosu (simge CSS .logo'dan yüklenir; sözcük logosu WM_PATHS ile çizilir)
    g.save(); rr(g, 86, 60, 124, 124, 30); g.clip();
    if (cardLogo) g.drawImage(cardLogo, 86, 60, 124, 124); else { g.fillStyle = CP.card; g.fillRect(86, 60, 124, 124); }
    g.restore(); g.lineWidth = 2; g.strokeStyle = 'rgba(' + CP.t + ',.14)'; rr(g, 86, 60, 124, 124, 30); g.stroke();
    g.textBaseline = 'alphabetic'; g.textAlign = 'left';
    if (APP === 'KomboLock') drawWordmark(g, 238, 78, 66);
    if (d.num) drawPlate(g, 238 + (APP === 'KomboLock' ? 66 / WM.h * WM.w : 0) + 28, 74, 74, '#' + d.num, H);
    else { g.fillStyle = CP.text; g.font = '700 74px ' + H; g.fillText(APP, 238, 140); }
    g.fillStyle = 'rgba(' + CP.t + ',.6)'; g.font = '500 32px ' + H; g.fillText('Günlük kod kırma', 240, 178);
    // mod etiketi + tarih
    g.textAlign = 'center'; g.font = '700 38px ' + H; var tw = g.measureText(d.modeLabel).width + 70;
    rr(g, CARD_W / 2 - tw / 2, 240, tw, 72, 36); g.fillStyle = 'rgba(' + CP.a + ',.14)'; g.fill(); g.lineWidth = 2; g.strokeStyle = 'rgba(' + CP.a + ',.4)'; g.stroke();
    g.fillStyle = accent; g.fillText(d.modeLabel, CARD_W / 2, 290);
    if (d.date) { g.fillStyle = 'rgba(' + CP.t + ',.5)'; g.font = '500 32px ' + H; g.fillText(d.date, CARD_W / 2, 350); }
    // başlık + skor
    g.fillStyle = d.won ? accent : CP.text; g.font = '700 100px ' + H; g.fillText(d.title, CARD_W / 2, 462);
    g.fillStyle = d.won ? CP.text : 'rgba(' + CP.t + ',.6)'; g.font = '600 52px ' + H; g.fillText(d.sub, CARD_W / 2, 528);
    // tahmin ızgarası (ortalı; dolu satırlar)
    var rows = d.rows.length, shown = d.mode === 'tersine' && d.legacy ? d.totalRows : rows, AV = 610;
    var ts = Math.min(136, Math.floor(AV / (shown + (shown - 1) * .14))), gap = Math.round(ts * .14), gw = d.slots * ts + (d.slots - 1) * gap;
    var gh = shown * ts + (shown - 1) * gap, top = 590 + Math.max(0, (AV - gh) / 2);
    for (var r = 0; r < shown; r++) for (var c = 0; c < d.slots; c++) {
      var x = (CARD_W - gw) / 2 + c * (ts + gap), y = top + r * (ts + gap);
      drawMarkTile(g, x, y, ts, d.counts ? (r < rows ? null : 'empty') : (r < rows ? d.rows[r][c] : 'empty'), d.symRows && r < rows ? d.symRows[r][c] : null);
    }
    if (d.counts) {
      g.textAlign = 'left'; g.textBaseline = 'middle';
      for (var q = 0; q < rows; q++) {
        var yy = top + q * (ts + gap) + ts / 2, xx = (CARD_W + gw) / 2 + gap * 2;
        g.fillStyle = S.hc ? '#FF9F1C' : CP.ok; g.font = '700 ' + Math.round(ts * .5) + 'px ' + H; g.fillText(String(d.counts[q].exact), xx, yy);
        g.fillStyle = S.hc ? '#3FA7FF' : CP.mid; g.fillText('· ' + d.counts[q].near, xx + ts * .45, yy);
      }
      g.textBaseline = 'alphabetic';
    }
    // alt bilgi
    g.textAlign = 'center'; g.fillStyle = 'rgba(' + CP.t + ',.6)'; g.font = '500 36px ' + H; g.fillText('Sen de çöz', CARD_W / 2, 1245);
    g.fillStyle = accent; g.font = '700 38px ' + H; g.fillText(SITE_URL.replace(/^https?:\/\//, '').replace(/\/$/, ''), CARD_W / 2, 1292);
    return cv;
  }
  var cardCache = { key: '', blob: null, promise: null };
  function cardKey(ctx) { var rec = gameRec(ctx); return [ctx.mode, ctx.iso || 'mini', rec && rec.status, rec && ((rec.guesses || rec.tries || []).length), S.hc ? 1 : 0, themeNow()].join('|'); }
  function cardReady() { // yazı tipi yüklenmeden çizme
    var f = Promise.resolve(); try { f = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('700 40px Outfit'), new Promise(function (r) { setTimeout(r, 1200); })]) : Promise.resolve(); } catch (e) { /* yoksay */ }
    return Promise.all([f, loadCardLogo()]);
  }
  function cardBlob(ctx) {
    var key = cardKey(ctx);
    if (cardCache.key === key && cardCache.promise) return cardCache.promise;
    cardCache.key = key; cardCache.blob = null;
    cardCache.promise = cardReady().then(function () {
      var cv = drawCard(ctx);
      return new Promise(function (res) { cv.toBlob(function (b) { cardCache.blob = b; res(b); }, 'image/png'); });
    });
    return cardCache.promise;
  }
  function fileFor(blob, ctx) { return new File([blob], 'kombolock-' + (ctx.mode === 'mini' ? 'mini' : ctx.mode + '-' + (ctx.idx + 1)) + '.png', { type: 'image/png' }); }
  /** Önizlemeyi sonuç ekranına koy ve paylaşımı hazırla (blob önceden hazır olsun: paylaş düğmesi anında çalışsın) */
  function mountCardPreview(ctx) {
    var box = $('#cardPreview'); if (!box) return;
    cardReady().then(function () {
      var b2 = $('#cardPreview'); if (!b2 || route.name !== 'result') return;
      var cv = drawCard(ctx); cv.className = 'card-cv'; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Sonuç kartı'); b2.innerHTML = ''; b2.appendChild(cv);
    });
    cardBlob(ctx);
  }

  /* ---------- Bildirim ---------- */
  var toastTimer;
  function toast(msg, ms) {
    var t = $('#toast');
    if (!t) { t = document.createElement('div'); t.id = 'toast'; t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
    t.textContent = msg; t.style.display = 'block';
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.style.display = 'none'; }, ms || 2200);
  }

  /* ---------- Yönlendirme ---------- */
  var FIRST_RUN_GATE = true; // true: yeni kullanıcı önce "ana ekrana ekle" yönergesini görür (kaydın kaybolmaması için); false: doğrudan öğretici
  var route = { name: 'home' };
  var ui = { current: [], noteMode: false, reveal: -1, msg: '', msgType: '', tut: 0, tutPick: [], tutChecked: false, tutScore: 0, tutSeen: {}, tutFocus: -1, tutPhase: 0, tutGreenTries: 0, tutMsg: '', platform: IS_ANDROID ? 'android' : 'ios', badClues: [] };
  /* Geri düğmesi: alt ekranlar (oyun, sonuç, yardım, ayarlar, istatistik...) tarayıcı geçmişine bir kez eklenir; geri tuşu ana sayfaya döner,
   * ana sayfada geri tuşu uygulamadan çıkar. Capacitor'da App eklentisinin backButton olayında window.KomboLockBack() çağır (true dönerse uygulama içi geri yapıldı). */
  var histIgnore = 0;
  function isSub(name, r) { return { game: 1, result: 1, help: 1, settings: 1, install: 1, stats: 1 }[name] || (name === 'tutorial' && r && r.replay); }
  function histSync(wasSub, nowSub, pop) {
    if (pop || !window.history || !history.pushState) return;
    try {
      if (nowSub && !wasSub) history.pushState({ sub: 1 }, '');
      else if (nowSub && wasSub) history.replaceState({ sub: 1 }, '');
      else if (!nowSub && wasSub) { histIgnore++; history.back(); }
    } catch (e) { /* yoksay */ }
  }
  function go(name, extra) {
    revealToken++;
    var wasSub = isSub(route.name, route), pop = extra && extra.__pop; if (extra) { extra = Object.assign({}, extra); delete extra.__pop; }
    route = Object.assign({ name: name }, extra || {}); ui.current = []; ui.noteMode = false;
    if (name === 'game' && route.ctx) {
      var drec = gameRec(route.ctx);
      if (drec && drec.status === 'playing' && Array.isArray(drec.draft)) {
        var dsl = specFor(route.ctx).slots, dsy = specFor(route.ctx).symbols;
        ui.current = drec.draft.slice(0, dsl).map(function (x) { return (typeof x === 'number' && x >= 0 && x < dsy) ? x : null; });
      }
    } ui.reveal = -1; ui.msg = ''; ui.badClues = [];
    histSync(wasSub, isSub(name, route), pop);
    render(); var sc = $('.scroll'); if (sc) sc.scrollTop = 0;
  }
  window.addEventListener('popstate', function () {
    if (histIgnore > 0) { histIgnore--; return; }
    if (isSub(route.name, route)) go('home', { __pop: true });
  });
  window.KomboLockBack = function () { if (isSub(route.name, route)) { go('home'); return true; } return false; };
  function startRoute() {
    try { if (history.state && history.state.sub) history.replaceState({ sub: 0 }, ''); } catch (e) { /* yoksay */ }
    if (isStandalone()) { S.standalone = true; S.addedAck = true; }
    syncDay(); S.opened[todayISO()] = true; save();
    if (FIRST_RUN_GATE && !IS_NATIVE && !S.addedAck) return go('gate');
    if (!S.tutorial) { resetTut(); return go('tutorial'); }
    if (legacyMiniOpen()) return go('game', { ctx: todayCtx('mini') }); // eski kuralla yarım kalan Mini
    try {
      var rs = JSON.parse(sessionStorage.getItem(RESUME_KEY) || 'null');
      if (rs && rs.name === 'game' && rs.ctx && rs.ctx.mode && (rs.ctx.mode === 'mini' || (rs.ctx.iso === todayISO() && inTable(rs.ctx.idx)))) {
        var rr2 = gameRec(rs.ctx);
        return go('game', { ctx: rs.ctx });
      }
    } catch (e) { /* yoksay */ }
    go('home');
  }
  /** Öğretici bitince (ya da atlanınca): doğrudan bugünün Klasik bulmacası; bugün bulmaca yoksa ana sayfa. */
  function afterTutorial() {
    var ctx = todayCtx('klasik');
    if (inTable(ctx.idx)) go('game', { ctx: ctx }); else go('home');
  }

  /* ---------- Ekranlar ---------- */
  function topbar(title, opts) {
    opts = opts || {};
    var left = opts.back ? '<button class="icon-btn" data-a="' + opts.back + '" aria-label="Geri">' + ICON.back + '</button>' : '<span class="spacer40"></span>';
    var right = opts.right || '<span class="spacer40"></span>';
    return '<div class="topbar">' + left + '<h1>' + title + '</h1>' + right + '</div>';
  }

  function installSteps(short) {
    var ios = ui.platform === 'ios';
    if (short) { // v2.1.0: ilk açılışta kısa yönerge (ayrıntılısı Ayarlar → Ana ekrana ekleme yönergesi)
      var tb = '<div class="tabs" role="tablist"><button class="' + (ios ? 'on' : '') + '" data-a="plat" data-v="ios" role="tab" aria-selected="' + ios + '">iPhone (iOS)</button><button class="' + (!ios ? 'on' : '') + '" data-a="plat" data-v="android" role="tab" aria-selected="' + !ios + '">Android</button></div>';
      if (ios) return tb + '<ol class="steps">' +
        '<li><span><b>Safari</b>’de aç. (WhatsApp’tan geldiysen “Safari’de aç”.)</span></li>' +
        '<li><span><b>Paylaş</b> <span class="ico-inline">' + ICON.share + '</span> → <b>Ana Ekrana Ekle</b> → <b>Ekle</b>.</span></li>' +
        '<li><span>Hep ana ekrandaki <b>' + APP + '</b> simgesinden oyna.</span></li></ol>';
      return tb + (deferredInstall ? '<button class="btn mt8" data-a="installNow" style="margin-bottom:12px">Oyunu yükle</button>' : '') + '<ol class="steps">' +
        '<li><span><b>Chrome</b>’da aç. (WhatsApp’tan geldiysen “Chrome’da aç”.)</span></li>' +
        '<li><span><b>⋮</b> menü → <b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>.</span></li>' +
        '<li><span>Hep ana ekrandaki <b>' + APP + '</b> simgesinden oyna.</span></li></ol>';
    }
    var html = '<div class="tabs" role="tablist"><button class="' + (ios ? 'on' : '') + '" data-a="plat" data-v="ios" role="tab" aria-selected="' + ios + '">iPhone (iOS)</button><button class="' + (!ios ? 'on' : '') + '" data-a="plat" data-v="android" role="tab" aria-selected="' + !ios + '">Android</button></div>';
    if (ios) {
      html += '<ol class="steps">' +
        '<li><span>Bu bağlantıyı <b>Safari</b>’de aç. (WhatsApp içinden açıldıysa sağ alttaki pusulaya ya da “Safari’de aç”a dokun.)</span></li>' +
        '<li><span>Alttaki <b>Paylaş</b> düğmesine dokun <span class="ico-inline">' + ICON.share + '</span></span></li>' +
        '<li><span>Listeyi aşağı kaydır, <b>Ana Ekrana Ekle</b>’yi seç <span class="ico-inline">' + ICON.plusbox + '</span></span></li>' +
        '<li><span>Sağ üstte <b>Ekle</b>’ye dokun.</span></li>' +
        '<li><span>Ana ekrandaki <b>' + APP + '</b> simgesinden aç ve hep oradan oyna.</span></li></ol>' +
        '<div class="warnbox"><b>Neden şart?</b> Safari, ana ekrana eklenmemiş sitelerin kaydını birkaç gün kullanılmazsa silebilir. Seri ve raporun kaybolmasın diye oyunu ana ekrandan açmalısın. Safari’de oynadıkların ana ekrandaki uygulamaya taşınmaz.</div>';
    } else {
      html += (deferredInstall ? '<button class="btn mt8" data-a="installNow">Oyunu yükle</button><p class="small muted center mt8" style="margin-bottom:12px">Düğme çalışmazsa aşağıdaki adımları izle.</p>' : '') +
        '<ol class="steps">' +
        '<li><span>Bu bağlantıyı <b>Chrome</b>’da aç. (WhatsApp içinden açıldıysa sağ üstteki <span class="ico-inline">' + ICON.dots + '</span> menüden “Chrome’da aç”.)</span></li>' +
        '<li><span>Sağ üstteki <b>⋮</b> menüye dokun.</span></li>' +
        '<li><span><b>Ana ekrana ekle</b> ya da <b>Uygulamayı yükle</b>’yi seç.</span></li>' +
        '<li><span>Açılan pencerede <b>Yükle</b> / <b>Ekle</b>’ye dokun.</span></li>' +
        '<li><span>Ana ekrandaki <b>' + APP + '</b> simgesinden aç ve hep oradan oyna.</span></li></ol>' +
        '<div class="warnbox"><b>Neden şart?</b> Seri ve raporun telefonda saklanır. Ana ekrandan açınca kayıt güvende kalır ve oyun internetsiz de çalışır.</div>';
    }
    return html;
  }

  function screenGate() {
    return '<div class="screen">' + topbar('Hoş geldin') + '<div class="scroll tut">' +
      '<div class="center" style="margin:6px 0 14px">' + LOGO.replace('class="logo"', 'class="logo" style="width:56px;height:56px;margin:0 auto"') + '</div>' +
      '<h2 class="center">Önce ana ekrana ekle</h2>' +
      '<p class="center">' + 'Serin kaybolmasın diye oyunu <b style="color:var(--text)">ana ekrandan</b> aç. Bir dakikanı alır.</p>' +
      installSteps(true) +
      '<p class="small dim center mt12">Bilgisayardaysan da alttaki düğmeyle devam edebilirsin.</p>' +
      '</div><div class="dock"><button class="btn" data-a="ackAdded">Ekledim, devam et</button></div></div>';
  }

  function screenInstall() {
    return '<div class="screen">' + topbar('Ana ekrana ekle', { back: 'back' }) + '<div class="scroll tut">' +
      (isStandalone() ? '<div class="explain" style="margin-top:0"><b>Tamam:</b> ' + APP + ' şu an ana ekrandan açık. Bir şey yapmana gerek yok.</div>' : '') +
      installSteps() + '</div></div>';
  }

  /* Öğretici: 3 kısa adım. 1) dokunarak öğren  2) sen işaretle  3) tekrarlı semboller (rehberli) */
  var TUT = [
    { secret: [4, 0, 2], guess: [4, 1, 0] },   // 1. adım: yıldız yeşil, kare soluk, daire sarı
    { secret: [3, 1, 5], guess: [1, 0, 5] },   // 2. adım: sarı, soluk, yeşil
    { secret: [4, 2, 0], guess: [2, 2, 4] }    // 3. adım: soluk, yeşil, sarı (iki üçgen, kodda tek)
  ];
  function tutMarks(i) { return C.feedback(TUT[i].secret, TUT[i].guess); }
  function cap(s) { return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1); }
  /** Bir tahmin sembolünün neden o renk olduğu (kısa, bozuk ek yok: "Yıldız · ..."). */
  function tutWhy(st, k) {
    var t = TUT[st], m = tutMarks(st)[k], nm = '<b>' + cap(SYM_NAMES[t.guess[k]]) + '</b> · ';
    if (m === 2) return nm + 'tam yerinde → <b>yeşil</b>';
    if (m === 1) return nm + 'kodda var ama başka sırada → <b>sarı</b>';
    if (st === 2 && k === 0) return nm + 'kodda tek üçgen vardı, o da doğru yerdeki üçgene gitti → <b>soluk</b>';
    return nm + 'kodda yok → <b>soluk</b>';
  }
  function stockChips(st, spent) {
    // Gizli koddaki semboller "stok" olarak: harcananlar üstü çizili
    var t = TUT[st];
    return '<div class="stock"><span class="stock-l">Kodda:</span>' + t.secret.map(function (s, i) {
      var gone = spent.indexOf(s) >= 0;
      return '<span class="chip' + (gone ? ' gone' : '') + '">' + sym(s) + '<i>' + (gone ? 'harcandı' : '×1') + '</i></span>';
    }).join('') + '</div>';
  }
  function resetTut() { ui.tut = 0; ui.tutPick = []; ui.tutChecked = false; ui.tutScore = 0; ui.tutSeen = {}; ui.tutFocus = -1; ui.tutPhase = 0; ui.tutGreenTries = 0; ui.tutMsg = ''; }
  function tutLegend() {
    return '<div class="legend" style="padding-top:12px"><span><i class="l2"></i>yeşil: doğru yer</span><span><i class="l1"></i>sarı: yanlış yer</span><span><i class="l0"></i>soluk: yok</span></div>';
  }
  function screenTutorial() {
    var st = ui.tut, body = '', t = TUT[st], marks = tutMarks(st), checked = ui.tutChecked, phase = ui.tutPhase;
    var dots = '<div class="steps-dots">' + [0, 1, 2].map(function (i) { return '<i class="' + (i <= st ? 'on' : '') + '"></i>'; }).join('') + '</div>';
    var kick = '<div class="kicker">Nasıl oynanır · ' + (st + 1) + '/3</div>';
    var secretRow = function (hl) {
      return '<div class="demo-label">Gizli kod (örnek)</div><div class="mark-pick">' + t.secret.map(function (s, i) { return tile(s, null, hl === i ? 'hl' : (hl === 'gone' + i ? 'spent' : '')); }).join('') + '</div>';
    };
    if (st === 0) {
      var f = ui.tutFocus, seen = Object.keys(ui.tutSeen).length, hl = -1;
      if (f >= 0) { if (marks[f] === 2) hl = f; else if (marks[f] === 1) hl = t.secret.indexOf(t.guess[f]); }
      body = kick + '<h2 class="mt8">Gizli kodu bul</h2>' +
        '<p>Her gün gizli bir kod var: <b style="color:var(--text)">4 sembol</b>, <b style="color:var(--text)">6 tahmin hakkı</b>. Sen tahmin yazarsın, oyun <b style="color:var(--text)">her sembolü</b> renkle işaretler. Aşağıdaki tahminin her sembolüne dokun:</p>' +
        '<div class="demo" style="--tile:54px">' + secretRow(hl) +
        '<div class="demo-label mt8">Tahmin · dokun</div><div class="mark-pick">' + t.guess.map(function (s, i) {
          return '<div><button data-a="tutLearn" data-i="' + i + '" aria-label="' + (i + 1) + '. sembol, nedenini göster">' + tile(s, marks[i], f === i ? 'foc' : '') + '</button><div class="pickcap" style="color:' + (ui.tutSeen[i] ? 'var(--accent)' : '') + '">' + (ui.tutSeen[i] ? '✓ gördün' : 'dokun') + '</div></div>';
        }).join('') + '</div></div>' + tutLegend() +
        '<div class="explain tut-why" aria-live="polite"><div>' + (f >= 0 ? tutWhy(0, f) : 'Bir sembole dokun, neden o renk olduğunu gör.') + '</div></div>';
    } else if (st === 1) {
      body = kick + '<h2 class="mt8">Şimdi sen işaretle</h2>' +
        '<p>Gizli kodu bu sefer görüyorsun. Tahmindeki her sembole dokun, rengini seç: yeşil → sarı → soluk (dokundukça döner).</p>' +
        '<div class="demo" style="--tile:54px">' + secretRow(-1) + '<div class="demo-label mt8">Tahmin · dokunarak seç</div>' + pickRow(st, checked) + '</div>' + tutLegend();
      if (checked) body += tutLines(st);
    } else {
      var spent = phase >= 1 ? [2] : [];
      body = kick + '<h2 class="mt8">Aynı sembol iki kez</h2>';
      if (phase === 0) {
        body += '<p>Kodda <b style="color:var(--text)">tek</b> üçgen var ama tahminde <b style="color:var(--text)">iki</b>. Kural: <b style="color:var(--text)">önce doğru yerdekiler sayılır.</b> Hangi sembol tam yerinde? Ona dokun.</p>' +
          '<div class="demo" style="--tile:54px">' + secretRow(-1) + stockChips(2, []) + '<div class="demo-label mt8">Tahmin · yeşil olanı bul</div><div class="mark-pick">' +
          t.guess.map(function (s, i) { return '<div><button data-a="tutGreen" data-i="' + i + '" aria-label="' + (i + 1) + '. sembol">' + tile(s, null) + '</button><div class="pickcap">dokun</div></div>'; }).join('') + '</div></div>' +
          (ui.tutMsg ? '<div class="explain" style="border-color:var(--danger);color:var(--text)">' + ui.tutMsg + '</div>' : '');
      } else {
        body += '<p>Doğru! Üçgen yerinde → <b style="color:var(--text)">yeşil</b> oldu ve kodun tek üçgenini <b style="color:var(--text)">harcadı</b>. Şimdi kalan ikisini soldan sağa işaretle: kodda o sembolden <b style="color:var(--text)">kopya kaldıysa sarı</b>, kalmadıysa <b style="color:var(--text)">soluk</b>.</p>' +
          '<div class="demo" style="--tile:54px">' + secretRow(checked ? -1 : 'gone1') + stockChips(2, spent) + '<div class="demo-label mt8">Tahmin · kalanları işaretle</div>' + pickRow(st, checked) + '</div>';
        if (checked) body += tutLines(st) +
          '<div class="explain"><b>Not aracı:</b> Oyunda <b>✎ Not</b>’a dokunup sembole bastıkça durumu döner: <b>olabilir → yok ✕ → kesin ✓</b>. Elediklerini işaretlemek işini kolaylaştırır.</div>';
      }
    }
    var btn, nPick = ui.tutPick.filter(function (x, i) { return x != null && !(st === 2 && i === 1); }).length, need = st === 1 ? 3 : 2;
    if (st === 0) btn = seen >= 3 ? '<button class="btn" data-a="tutNext">İleri</button>' : '<button class="btn" data-a="tutNext" disabled>Dokun ve öğren (' + seen + '/3)</button>';
    else if (st === 2 && phase === 0) btn = '<button class="btn" data-a="tutNext" disabled>Önce yeşil olanı bul</button>';
    else if (!checked) btn = '<button class="btn" data-a="tutCheck" ' + (nPick === need ? '' : 'disabled') + '>Kontrol et</button>';
    else btn = '<button class="btn" data-a="tutNext">' + (st === 2 ? (route.replay ? 'Bitir' : 'Oynamaya başla') : 'İleri') + '</button>';
    var skip = route.replay ? '' : (st < 2 ? '<button class="linkbtn" data-a="tutSkip">Öğreticiyi atla</button>' : '');
    return '<div class="screen">' + topbar('Nasıl oynanır', route.replay ? { back: 'home' } : {}) + '<div class="scroll tut">' + dots + body + '</div>' +
      '<div class="dock">' + btn + '<div class="center">' + skip + '</div></div></div>';
  }
  function pickRow(st, checked) {
    var t = TUT[st], marks = tutMarks(st);
    return '<div class="mark-pick">' + t.guess.map(function (s, i) {
      var pick = ui.tutPick[i], locked = checked || (st === 2 && i === 1);
      var shown = checked ? marks[i] : pick;
      var cap2 = checked ? (pick === marks[i] ? '✓ doğru' : '✗ ' + MARK_NAMES[marks[i]]) : (pick == null ? 'seç' : MARK_NAMES[pick]);
      var good = checked && pick === marks[i];
      return '<div><button data-a="tutPick" data-i="' + i + '" ' + (locked ? 'disabled' : '') + ' aria-label="' + (i + 1) + '. sembolün işaretini değiştir">' + tile(s, shown == null ? null : shown) + '</button><div class="pickcap" style="color:' + (checked ? (good ? 'var(--accent)' : 'var(--danger)') : '') + '">' + cap2 + '</div></div>';
    }).join('') + '</div>';
  }
  function tutLines(st) {
    return '<div class="explain tut-why">' + [0, 1, 2].map(function (k) { return '<div>' + tutWhy(st, k) + '</div>'; }).join('') + '</div>';
  }

  function keysHTML(spec, rec, disabled) {
    var cols = spec.symbols >= 9 ? 5 : spec.symbols === 8 ? 4 : spec.symbols;
    var html = '<div class="keys c' + cols + (ui.noteMode ? ' notemode' : '') + '" style="grid-template-columns:repeat(' + cols + ',1fr)">';
    var order = VIEW && VIEW.order && VIEW.order.length === spec.symbols ? VIEW.order : null;
    if (!order) { order = []; for (var j = 0; j < spec.symbols; j++) order.push(j); }
    for (var oi = 0; oi < order.length; oi++) {
      var i = order[oi];
      var n = (rec.notes && rec.notes[i]) || 'olabilir';
      var badge = n === 'kesin' ? '<span class="badge kesin">✓</span>' : n === 'yok' ? '<span class="badge yok">✕</span>' : '';
      html += '<button class="key k' + vs(i) + ' n-' + n + '" data-a="key" data-i="' + i + '" ' + (disabled ? 'disabled' : '') + ' aria-label="' + SYM_NAMES[vs(i)] + (n !== 'olabilir' ? ' (not: ' + n + ')' : '') + '">' + sym(i) + badge + '</button>';
    }
    return html + '</div>';
  }
  function dockHTML(spec, rec, finished, submitLabel) {
    if (finished) return '<div class="dock"><button class="btn" data-a="toResult">Sonucu gör</button></div>';
    var full = ui.current.filter(function (x) { return x != null; }).length === spec.slots;
    var ustaNote = route.ctx && route.ctx.mode === 'usta';
    var nb = ui.noteMode ? '<div class="notebar"><span><b>Not modu:</b> sembole dokun → ' + (ustaNote ? 'elendi ✕ → kesin var ✓ → normal' : 'yok ✕ → kesin ✓ → olabilir') + '</span>' +
      (ustaNote ? '<button type="button" class="note-clear" data-a="noteClear">Temizle</button>' : '') + '</div>' : '';
    return '<div class="dock">' + nb + keysHTML(spec, rec, false) +
      '<div class="actions"><button class="btn secondary note-btn' + (ui.noteMode ? ' on' : '') + '" data-a="noteMode" aria-pressed="' + ui.noteMode + '">' + ICON.pencil + (route.ctx && route.ctx.mode === 'usta' ? ' Not modu' : ' Not') + '</button>' +
      '<button class="btn secondary" data-a="del" ' + (ui.current.some(function (x) { return x != null; }) ? '' : 'disabled') + '>Sil</button>' +
      '<button class="btn" data-a="submit" ' + (full ? '' : 'disabled') + '>' + submitLabel + '</button></div></div>';
  }
  function inputRow(spec) {
    var firstEmpty = ui.current.indexOf(null); if (firstEmpty < 0 && ui.current.length < spec.slots) firstEmpty = ui.current.length;
    var out = '';
    for (var i = 0; i < spec.slots; i++) {
      var v = ui.current[i];
      out += '<button data-a="slot" data-i="' + i + '" aria-label="' + (i + 1) + '. yuva">' + tile(v == null ? null : v, null, v == null ? (i === firstEmpty ? 'next' : '') : 'pop') + '</button>';
    }
    return out;
  }

  var MODE_NAME = { klasik: 'Klasik', tersine: 'Tersine', usta: 'Usta', mini: 'Mini' };
  /** Sayi geri bildirimi (Usta): kac sembol dogru yerde, kac sembol dogru ama yanlis yerde. */
  function countFB(secret, guess) { var m = C.feedback(secret, guess), a = 0, b = 0; m.forEach(function (x) { if (x === 2) a++; else if (x === 1) b++; }); return { exact: a, near: b }; }
  function countHTML(secret, guess) {
    var c = countFB(secret, guess);
    return '<span class="cnt" role="img" aria-label="' + c.exact + ' doğru yerde, ' + c.near + ' yanlış yerde"><span class="cnt-i c2"><i></i><b>' + c.exact + '</b></span><span class="cnt-i c1"><i></i><b>' + c.near + '</b></span></span>';
  }
  function screenGame() {
    var ctx = route.ctx, spec = specFor(ctx), rec = gameRec(ctx, true);
    while (ui.current.length < spec.slots) ui.current.push(null);
    var finished = rec.status !== 'playing';
    if (ctx.mode === 'tersine') return screenTersine(ctx, spec, rec, finished);
    var usta = ctx.mode === 'usta';
    var title = ctx.mode === 'mini' ? (ctx.legacy ? 'Mini · eski kural' : 'Mini ' + plateHTML(ctx.idx + 1)) : MODE_NAME[ctx.mode] + ' ' + plateHTML(ctx.idx + 1);
    var left = spec.maxGuesses - rec.guesses.length;
    var right = '<div class="pill" aria-live="polite">Kalan: ' + left + '</div>';
    var rows = '';
    for (var r = 0; r < spec.maxGuesses; r++) {
      rows += '<div class="brow' + (usta ? ' urow' : '') + '" role="group" aria-label="' + (r + 1) + '. tahmin">';
      if (r < rec.guesses.length) {
        var g = rec.guesses[r], m = C.feedback(spec.secret, g);
        for (var i = 0; i < spec.slots; i++) rows += tile(g[i], usta ? null : m[i], (r === ui.reveal ? 'reveal" style="--d:' + (0.04 + i * REVEAL_STEP / 1000) + 's' : '') + (usta ? ' plain' : ''));
        if (usta) rows += countHTML(spec.secret, g);
      } else if (r === rec.guesses.length && !finished) { rows += inputRow(spec); if (usta) rows += '<span class="cnt empty"></span>'; }
      else { for (var j = 0; j < spec.slots; j++) rows += tile(null); if (usta) rows += '<span class="cnt empty"></span>'; }
      rows += '</div>';
    }
    var hint = '';
    if (ctx.mode === 'mini' && !S.seenNoteHint && !finished && rec.guesses.length >= 1) {
      hint = '<div class="hint"><span><b>İpucu:</b> ✎ Not’a dokun, sonra elediğin sembole bas: ✕ olarak işaretlenir. Bir daha basınca ✓ (kesin) olur.</span><button data-a="hideHint">Tamam</button></div>';
    }
    if (ctx.mode === 'klasik' && !S.seenPlayHint && !finished && rec.guesses.length === 0) {
      hint = '<div class="hint play"><span>Sembollere dokunarak 4 yuvayı doldur, sonra <b>Tahmin et</b>’e bas.</span><button data-a="hidePlayHint">Tamam</button></div>';
    }
    var legend = usta
      ? '<div class="legend ulegend"><span><i class="ci c2"></i>sayı = doğru yerde</span><span><i class="ci c1"></i>sayı = doğru sembol, yanlış yerde</span></div>'
      : '<div class="legend"><span><i class="l2"></i>doğru yer</span><span><i class="l1"></i>yanlış yer</span><span><i class="l0"></i>yok</span></div>';
    var note = usta && !finished && rec.guesses.length === 0 ? '<div class="clue-head" style="margin-top:6px">Usta: işaretler hangi sembolün doğru olduğunu söylemez, sadece kaç tane olduğunu söyler.</div>' : '';
    return '<div class="screen">' + topbar(title, { back: 'home', right: right }) +
      '<div class="game-body">' + legend +
      '<div class="board-wrap" id="bw" data-rows="' + spec.maxGuesses + '" data-slots="' + spec.slots + '"><div class="board' + (usta ? ' uboard' : '') + '" id="board">' + rows + '</div>' + note +
      '<div class="msg ' + ui.msgType + '" aria-live="polite">' + ui.msg + '</div></div>' + hint +
      dockHTML(spec, rec, finished, 'Tahmin et') + '</div></div>';
  }

  function screenTersine(ctx, spec, rec, finished) {
    if (spec.legacy) return screenTersineLegacy(ctx, spec, rec, finished);
    var left = spec.maxTries - rec.tries.length;
    var right = '<div class="pill" aria-live="polite">Kalan: ' + left + '</div>';
    var clues = '';
    spec.clues.forEach(function (c, ci) {
      clues += '<div class="brow trow"><span class="rn">' + (ci + 1) + '</span>';
      for (var i = 0; i < spec.slots; i++) clues += tile(c.guess[i], c.marks[i]);
      clues += '<span class="rn r"></span></div>';
    });
    var tries = '';
    rec.tries.forEach(function (tr, ti) {
      var ok = sameCode(tr.code, spec.solution), m = C.feedback(spec.solution, tr.code);
      tries += '<div class="brow trow" role="group" aria-label="' + (ti + 1) + '. deneme"><span class="rn">' + (ti + 1) + '.</span>';
      for (var i = 0; i < spec.slots; i++) tries += tile(tr.code[i], m[i]);
      tries += '<span class="rn r ' + (ok ? 'status-ok' : 'status-bad') + '">' + (ok ? '✓' : '✗') + '</span></div>';
    });
    for (var e = rec.tries.length; e < spec.maxTries; e++) {
      tries += '<div class="brow trow"><span class="rn">' + (e + 1) + '.</span>';
      if (e === rec.tries.length && !finished) tries += inputRow(spec);
      else for (var q = 0; q < spec.slots; q++) tries += tile(null);
      tries += '<span class="rn r"></span></div>';
    }
    return '<div class="screen">' + topbar('Tersine ' + plateHTML(ctx.idx + 1), { back: 'home', right: right }) +
      '<div class="game-body"><div class="legend"><span><i class="l2"></i>doğru yer</span><span><i class="l1"></i>yanlış yer</span><span><i class="l0"></i>yok</span></div>' +
      '<div class="board-wrap" id="bw" data-rows="' + (spec.clues.length + spec.maxTries) + '" data-extra="44" data-slots="' + spec.slots + '"><div class="clue-head">Bu ' + spec.clues.length + ' ipucuna uyan kodu bul. <b>' + spec.maxTries + ' deneme</b> hakkın var, yanlış denemen Klasik gibi işaretlenir. Zor günlerde 1. hakkını adayları elemek için kullanabilirsin.</div>' +
      '<div class="board tboard" id="board"><div class="tlabel">İpuçları</div>' + clues + '<div class="tlabel">Denemelerin</div>' + tries + '</div>' +
      '<div class="msg ' + ui.msgType + '" aria-live="polite">' + ui.msg + '</div></div>' +
      dockHTML(spec, rec, finished, 'Dene') + '</div></div>';
  }
  function screenTersineLegacy(ctx, spec, rec, finished) {
    var left = spec.maxTries - rec.tries.length;
    var right = '<div class="pill" aria-live="polite">Kalan: ' + left + '</div>';
    var clues = '';
    spec.clues.forEach(function (c, ci) {
      clues += '<div class="brow' + (ui.badClues.indexOf(ci) >= 0 ? ' bad' : '') + '"><span class="rn">' + (ci + 1) + '</span>';
      for (var i = 0; i < spec.slots; i++) clues += tile(c.guess[i], c.marks[i]);
      clues += '<span class="rn r"></span></div>';
    });
    var tries = '';
    if (rec.tries.length) {
      tries = '<div class="tries">' + rec.tries.map(function (tr, ti) {
        var ok = sameCode(tr.code, spec.solution);
        return '<div class="try"><span>' + (ti + 1) + '.</span>' + tr.code.map(function (s) { return tile(s, null); }).join('') + '<span class="' + (ok ? 'status-ok' : 'status-bad') + '">' + (ok ? '✓ doğru' : '✗ ipucu ' + (tr.bad || []).map(function (b) { return b + 1; }).join(', ')) + '</span></div>';
      }).join('') + '</div>';
    }
    var input = finished ? '' : '<div class="divider"></div><div class="clue-head">Kodu yaz</div><div class="brow input-row"><span class="rn"></span>' + inputRow(spec) + '<span class="rn r"></span></div>';
    return '<div class="screen">' + topbar('Tersine ' + plateHTML(ctx.idx + 1), { back: 'home', right: right }) +
      '<div class="game-body"><div class="legend"><span><i class="l2"></i>doğru yer</span><span><i class="l1"></i>yanlış yer</span><span><i class="l0"></i>yok</span></div>' +
      '<div class="board-wrap" id="bw" data-rows="' + (finished ? 4 : 5) + '" data-extra="' + (finished ? 40 : 76) + '" data-slots="' + spec.slots + '"><div class="clue-head">Bu 4 tahminin işaretlerine uyan <b>tek</b> kodu bul.</div><div class="board" id="board">' + clues + input + '</div>' + tries +
      '<div class="msg ' + ui.msgType + '" aria-live="polite">' + ui.msg + '</div></div>' +
      dockHTML(spec, rec, finished, 'Dene') + '</div></div>';
  }
  function clueList(bad) {
    var nums = bad.map(function (b) { return b + 1 + '.'; });
    if (nums.length <= 1) return nums.join('');
    return nums.slice(0, -1).join(', ') + ' ve ' + nums[nums.length - 1];
  }
  function sameCode(a, b) { return a.length === b.length && a.every(function (x, i) { return x === b[i]; }); }

  function screenResult() {
    var ctx = route.ctx, spec = specFor(ctx), rec = gameRec(ctx);
    var won = rec.status === 'won';
    var secret = ctx.mode === 'tersine' ? spec.solution : spec.secret;
    var title, sub;
    if (ctx.mode === 'tersine') {
      title = won ? 'Buldun!' : 'Bu sefer olmadı';
      sub = won ? rec.tries.length + '. denemede doğru kodu buldun.' : spec.maxTries + ' deneme bitti. Doğru kod:';
    } else {
      title = won ? 'Çözdün!' : 'Bu sefer olmadı';
      sub = won ? rec.guesses.length + ' tahminde çözdün.' : 'Hakların bitti. Gizli kod:';
    }
    var html = '<div class="result-icon' + (won ? '' : ' bad') + '">' + (won ? ICON.check : ICON.alert) + '</div>' +
      '<div class="result-title h">' + title + '</div><div class="result-sub">' + sub + '</div>' +
      '<div class="code-reveal">' + secret.map(function (s) { return tile(s, null); }).join('') + '</div>' +
      '<div class="code-label">' + (ctx.mode === 'mini' ? 'Mini kodu' : 'Günün kodu') + '</div>';
    if (ctx.mode === 'tersine' && !spec.legacy) {
      var tinfo = tersineInfo(ctx, spec);
      if (tersineBadge(ctx, spec, rec)) html += '<div class="gbadge" id="garantiliRozet">Garantili hamle ✓</div>';
      if (!won && tinfo.count >= 2 && tinfo.splitter) {
        html += '<div class="explain gmove" id="garantiliHamle"><b>Garantili hamle:</b> ' + miniTiles(tinfo.splitter) +
          '<span>1. hakta bu hamle 2. hakta çözümü garantilerdi. Bu gün ipuçlarına uyan ' + tinfo.count + ' kod vardı.</span></div>';
      }
    }
    if (ctx.mode === 'klasik' && !spec.legacy && rec.guesses.length) html += klasikAnalysisHTML(spec, rec);
    if (!won && ctx.mode !== 'tersine') {
      html += '<div class="explain center" id="remaining"><b>Son hamlede ' + rec.remaining + ' olasılık kalmıştı.</b>' + (rec.remaining === 1 ? ' Kod artık tek seçenekti; bir hak daha olsa bulurdun.' : '') + '</div>';
    }
    if (ctx.mode === 'mini') {
      html += '<div class="explain"><b>Isınma bitti.</b> Günün oyunları seni bekliyor: <b>Klasik</b> (10 sembol, 6 hak), <b>Tersine</b> (ipuçları, 2 deneme) ve <b>Usta</b> (sayılı ipucu, 8 hak). Hepsi her gün yenilenir.</div>' +
        '<button class="btn mt16" data-a="home">Günün oyunlarına geç</button>' +
        '<div id="cardPreview" class="card-prev mt16"></div>' +
        '<button class="btn mt12" data-a="share">' + ICON.share.replace(/#F3F7F6/g, '#04221B') + ' Paylaş</button>' +
        '<div class="row2 mt12"><button class="btn secondary sm" data-a="saveCard">' + (IS_NATIVE ? 'Görseli paylaş / kaydet' : 'Görsel olarak kaydet') + '</button><button class="btn secondary sm" data-a="viewBoard">Tahtayı gör</button></div>';
    } else {
      var order = ['klasik', 'tersine', 'usta'], oi = order.indexOf(ctx.mode), other = null, orec = null;
      for (var oj = 1; oj < order.length && ctx.mode !== 'mini'; oj++) { var cand = order[(oi + oj) % order.length]; var cr = gameRec(todayCtx(cand)); if (!cr || cr.status === 'playing') { other = cand; orec = cr; break; } }
      var otherOpen = !!other && ctx.iso === todayISO() && inTable(ctx.idx);
      html += '<button class="btn mt16" data-a="share">' + ICON.share.replace(/#F3F7F6/g, '#04221B') + ' Paylaş</button>' +
        (otherOpen ? '<button class="btn secondary mt12" data-a="play" data-v="' + other + '">Sırada: ' + MODE_NAME[other] + ' →</button>' : '') +
        '<p class="center small dim mt12">Yeni kodlara kalan: <span class="countdown">' + fmtCountdown(msToMidnight()) + '</span></p>' +
        '<div id="cardPreview" class="card-prev mt16"></div>' +
        '<div class="row2 mt12"><button class="btn secondary sm" data-a="saveCard">' + (IS_NATIVE ? 'Görseli paylaş / kaydet' : 'Görsel olarak kaydet') + '</button><button class="btn secondary sm" data-a="copyShare">Metni kopyala</button></div>' +
        '<div class="row2 mt12"><button class="btn secondary sm" data-a="viewBoard">Tahtayı gör</button><button class="btn secondary sm" data-a="stats">İstatistikler</button></div>' +
        '<button class="btn ghost mt12" data-a="home">Ana sayfa</button>';
    }
    var t = ctx.mode === 'mini' ? 'Mini sonucu' : MODE_NAME[ctx.mode] + ' ' + plateHTML(ctx.idx + 1);
    return '<div class="screen">' + topbar(t, { back: 'home' }) + '<div class="scroll">' + html + '</div></div>';
  }
  function inTable(idx) { return idx >= 0 && idx < DAYS; }

  function modeRow(mode, idx) {
    var ctx = todayCtx(mode), rec = gameRec(ctx), st, btn, spec = specFor(ctx);
    var name = MODE_NAME[mode];
    var lg = !!spec.legacy;
    var desc = mode === 'klasik' ? (lg ? 'Eski kural · 8 sembol, 6 hak' : '10 sembolden 4’lü kodu 6 hakta bul')
      : mode === 'usta' ? 'Sayılı ipucu: kaç doğru yerde, kaç yanlış yerde · 8 hak'
      : (lg ? 'Eski kural · 4 ipucuna uyan tek kodu bul' : 'İpuçlarına uyan kodu bul · 2 deneme');
    var tries = mode === 'tersine';
    var used = rec ? ((tries ? rec.tries : rec.guesses) || []).length : 0;
    var max = tries ? spec.maxTries : spec.maxGuesses;
    if (!rec || !played(rec)) { st = desc; btn = '<span class="go">Oyna</span>'; }
    else if (rec.status === 'playing') {
      st = 'Devam ediyor · ' + used + '/' + max + (tries ? ' deneme' : ' tahmin') + (lg ? ' · eski kural' : '');
      btn = '<span class="go">Devam</span>';
    } else if (rec.status === 'won') {
      st = '<span class="status-ok">Çözüldü · ' + (tries ? used + '. denemede' : used + ' tahminde') + '</span>';
      btn = '<span class="go done">Sonuç</span>';
    } else { st = '<span class="status-bad">Çözülemedi</span>'; btn = '<span class="go done">Sonuç</span>'; }
    var ico = mode === 'klasik' ? ICON.grid : mode === 'usta' ? ICON.dots : ICON.rev;
    return '<button class="mode" style="width:100%;text-align:left" data-a="play" data-v="' + mode + '"><span class="mi">' + ico + '</span><span class="mt"><b>' + name + '</b><span>' + st + '</span></span>' + btn + '</button>';
  }
  function screenHome() {
    var n = todayNum(), idx = dayIndex(n);
    var sub = inTable(idx) ? homeDayTag(idx + 1) : '';
    var hint = yakindaUnseen();
    var homeLogo = '<button type="button" class="logo logo-btn' + (hint ? ' has-yakinda-hint' : '') + '" data-a="about" aria-label="' + APP + ' hakkında">' +
      (hint ? '<span class="logo-hint-sweep" aria-hidden="true"></span><span class="logo-hint-dot" aria-hidden="true"></span>' : '') +
      '</button>';
    var head = '<div class="home-head">' + homeLogo + '<div class="t">' + wordmarkHTML(22) + (sub ? '<span>' + sub + '</span>' : '') + '</div>' +
      '<button class="icon-btn" data-a="help" aria-label="Nasıl oynanır">' + ICON.help + '</button>' +
      '<button class="icon-btn" data-a="settings" aria-label="Ayarlar">' + ICON.gear + '</button></div>';
    var day;
    if (idx < 0) {
      day = '<div class="card daycard daycard-plus"><div class="kicker">Yakında</div><div class="date">' + fmtDate(START) + '</div><p class="muted small">Günlük oyunlar bu tarihte başlıyor. O gün Klasik ve Tersine burada olacak.</p></div>';
    } else if (idx >= DAYS) {
      day = '<div class="card daycard ended"><div class="kicker">Hepsi bitti</div><div class="date">Hepsini oynadın!</div><p class="muted small">Şu an yayınlanmış tüm kodları bitirdin. Yeni kodlar için uygulamayı güncelle' + (IS_NATIVE ? ' (Google Play).' : ': kapatıp ana ekran simgesinden yeniden aç.') + '</p></div>';
    } else {
      day = '<div class="card daycard daycard-plus"><div class="kicker">Günün oyunları</div><div class="date">' + fmtDate(n) + '</div><div class="small muted" style="margin-bottom:14px">' + weekday(n) + '</div>' +
        modeRow('klasik', idx) + '<div class="divider" style="margin:12px 0"></div>' + modeRow('tersine', idx) + '<div class="divider" style="margin:12px 0"></div>' + modeRow('usta', idx) + '</div>';
    }
    var st = streaks();
    var stats = homeStatsHTML(st);
    var bottom = '<div class="home-fill"></div><div class="home-bottom">' + weekStripHTML(st.play) +
      '<button class="share-app" type="button" data-a="shareApp">' + ICON.share.replace(/#F3F7F6/g, '#2EE9C2') + ' Arkadaşına gönder</button></div>';
    var warn = (!IS_NATIVE && !S.standalone && !isStandalone()) ? '<button class="explain" style="width:100%;text-align:left;margin-top:12px" data-a="install"><b>Ana ekrandan açmıyorsun.</b> Kaydın kaybolmasın diye oyunu ana ekrandaki simgeden aç. Nasıl? →</button>' : '';
    var mrec = gameRec(todayCtx('mini'));
    var mst = !mrec || !played(mrec) ? 'Isınma · her gün yeni' : mrec.status === 'playing' ? 'Devam ediyor · ' + mrec.guesses.length + ' tahmin' : mrec.status === 'won' ? 'Bugün çözüldü · tekrar oyna' : 'Bugün çözülemedi · tekrar bak';
    var warmup = '<button class="minibtn" type="button" data-a="playMini"><span class="mb-t">Mini · tekrar oyna</span><span class="mb-s">' + mst + '</span><span class="mb-go">›</span></button>';
    var clk = clockSuspect() ? '<div class="warnbox"><b>Telefonunun saati yanlış görünüyor.</b> Oyun doğru güne göre çalışıyor; bugünün kodları ve serin bundan etkilenmez.</div>' : '';
    var store = storageOK ? '' : '<div class="warnbox">Bu tarayıcı kayıt tutmaya izin vermiyor (gizli sekme olabilir). Oyunlar kapatınca silinir.</div>';
    return '<div class="screen">' + head + '<div class="scroll home-scroll">' + store + clk + day + stats + warn +
      warmup + bottom +
      '</div></div>';
  }

  function screenHelp() {
    return '<div class="screen">' + topbar('Nasıl oynanır', { back: 'home' }) + '<div class="scroll tut">' +
      '<h2>Günde üç oyun + Mini</h2>' +
      '<p><b style="color:var(--text)">Klasik:</b> 10 sembolden oluşan 4’lü gizli kodu 6 tahminde bul. Semboller tekrar edebilir.</p>' +
      '<div class="leg-list">' +
      '<div class="li">' + tile(4, 2) + '<div><b>Yeşil:</b> doğru yerde.</div></div>' +
      '<div class="li">' + tile(0, 1) + '<div><b>Sarı:</b> kodda var, başka yerde.</div></div>' +
      '<div class="li">' + tile(1, 0) + '<div><b>Soluk:</b> kodda yok ya da o kadar tane yok.</div></div></div>' +
      '<div class="explain"><b>Renk körü dostu:</b> Her işaretin köşesinde şekil de var: <b>✓</b> doğru yer, <b>↔</b> yanlış yer, <b>✕</b> yok. Ayarlar’dan yüksek kontrast renklerini de açabilirsin.</div>' +
      '<div class="explain"><b>Tekrarlı semboller:</b> Önce doğru yerdekiler sayılır. Sonra soldan sağa, kodda kalan kopya sayısı kadar sembol sarı olur; fazlası soluk kalır.</div>' +
      '<p class="mt16"><b style="color:var(--text)">Tersine:</b> Oyun sana hazır ipuçları ve işaretlerini verir (10 sembol, 4’lü kod). Kolay ve orta günlerde ipuçlarına uyan <b style="color:var(--text)">tek</b> kod vardır; zor günlerde uyan birkaç kod kalabilir. Zor günlerde 1. hakkını adayları elemek için kullanabilirsin. Doğru kodu <b style="color:var(--text)">2 denemede</b> bul. Yanlış denemen Klasik gibi işaretlenir: her sembolün köşesinde doğru yer, yanlış yer ya da yok işareti çıkar. Bu işaretlere bakarak kalan denemeni seç.</p>' +
      '<p class="mt16"><b style="color:var(--text)">Usta:</b> 8 sembolden oluşan 4’lü gizli kodu 8 tahminde bul. Semboller tekrar edebilir. Usta’da işaretler sembollerin üstünde değil, satırın sağında <b style="color:var(--text)">iki sayı</b> olarak verilir: <b style="color:var(--text)">ilk sayı</b> kaç sembolün doğru yerde olduğunu, <b style="color:var(--text)">ikinci sayı</b> kaç sembolün kodda olup yanlış yerde olduğunu söyler. Hangi sembolün doğru olduğunu söylemez; bunu tahminlerini karşılaştırarak sen bulursun.</p>' +
      '<p class="mt16"><b style="color:var(--text)">Mini:</b> Isınma oyunu. 7 sembolden oluşan 3’lü kodu 5 tahminde bul. Her gün yeni bir Mini kodu gelir; ana sayfadaki <b style="color:var(--text)">Mini · tekrar oyna</b> düğmesi her zaman görünür.</p>' +
      '<p class="mt16"><b style="color:var(--text)">✎ Not aracı:</b> Not’a dokun, sonra sembollere bas: olabilir → yok ✕ → kesin ✓. Sadece senin için bir hatırlatmadır.</p>' +
      '<p class="mt16"><b style="color:var(--text)">İlk tahmin için ipucu:</b> 4 farklı sembolle başla. Hangi sembollerin kodda olduğunu en hızlı böyle öğrenirsin.</p>' +
      '<p class="mt16"><b style="color:var(--text)">Kaybedersen:</b> Kod hemen gösterilir ve son hamlede kaç olasılık kaldığı yazılır.</p>' +
      '<p class="mt16"><b style="color:var(--text)">Seriler:</b> <b style="color:var(--text)">Oynama serisi</b>, Klasik, Tersine ya da Usta’dan en az birini bitirdiğin ardışık günlerdir (kazansan da kaybetsen de artar; bir gün atlarsan sıfırlanır). <b style="color:var(--text)">Kazanma serisi</b> yalnızca çözdüğün günlerde artar; kaybedersen veya bir gün atlarsan sıfırlanır. Ana sayfadaki alev, oynama serisidir.</p>' +
      '<button class="btn secondary mt20" data-a="replayTut">Öğreticiyi tekrar izle</button>' +
      '</div></div>';
  }


  /* ---------- İstatistikler (kayıttan türetilir; yeni veri saklamaz) ---------- */
  function statsData() {
    var k = { n: 0, w: 0, dist: [0, 0, 0, 0, 0, 0], x: 0 }, t = { n: 0, w: 0, dist: [0, 0, 0], x: 0 }, u = { n: 0, w: 0, dist: [0, 0, 0, 0, 0, 0, 0, 0], x: 0 }, mn = { n: 0, w: 0 };
    Object.keys(S.days).sort().forEach(function (iso) {
      var d = S.days[iso];
      if (d.klasik && d.klasik.status !== 'playing') {
        k.n++; if (d.klasik.status === 'won') { k.w++; var gi = Math.min(6, d.klasik.guesses.length) - 1; if (gi >= 0) k.dist[gi]++; } else k.x++;
      }
      if (d.tersine && d.tersine.status !== 'playing') {
        t.n++; if (d.tersine.status === 'won') { t.w++; var ti = Math.min(3, d.tersine.tries.length) - 1; if (ti >= 0) t.dist[ti]++; } else t.x++;
      }
      if (d.usta && d.usta.status !== 'playing') {
        u.n++; if (d.usta.status === 'won') { u.w++; var ui2 = Math.min(8, d.usta.guesses.length) - 1; if (ui2 >= 0) u.dist[ui2]++; } else u.x++;
      }
      if (d.mini && d.mini.status !== 'playing') { mn.n++; if (d.mini.status === 'won') mn.w++; }
    });
    var tot = k.n + t.n + u.n, won = k.w + t.w + u.w, st = streaks();
    return { k: k, t: t, u: u, mn: mn, ust: modeStreak('usta'), tot: tot, pct: tot ? Math.round(100 * won / tot) : 0, st: st };
  }
  function bars(dist, x, labels) {
    var max = Math.max.apply(null, dist.concat([x, 1]));
    var rows = dist.map(function (v, i) { return barRow(labels[i], v, max, false); });
    rows.push(barRow('✕', x, max, true));
    return '<div class="bars">' + rows.join('') + '</div>';
  }
  function barRow(label, v, max, bad) {
    return '<div class="bar-row"><span class="bl">' + label + '</span><span class="bt"><i class="' + (bad ? 'bad' : '') + '" style="width:' + (v ? Math.max(6, Math.round(100 * v / max)) : 0) + '%"></i></span><span class="bv">' + v + '</span></div>';
  }
  function screenStats() {
    var d = statsData(), body;
    if (!d.st.played && !d.tot) {
      body = '<div class="explain center" style="margin-top:8px"><b>Henüz oynadığın gün yok.</b><br>İlk Klasik, Tersine ya da Usta oyununu bitirdiğinde istatistiklerin burada görünür.</div>';
    } else {
      body = '<div class="statgrid">' +
        '<div><b id="statPlayed">' + d.st.played + '</b><span>toplam oynanan</span></div><div><b id="statPct">%' + d.pct + '</b><span>çözme oranı</span></div></div>' +
        '<h3 class="h sect">Oynama serisi</h3>' +
        '<div class="statgrid"><div><b id="playStreak">' + d.st.play + '</b><span>şimdiki</span></div><div><b id="maxPlayStreak">' + d.st.maxPlay + '</b><span>en uzun</span></div></div>' +
        '<h3 class="h sect">Kazanma serisi</h3>' +
        '<div class="statgrid"><div><b id="winStreak">' + d.st.win + '</b><span>şimdiki</span></div><div><b id="maxWinStreak">' + d.st.maxWin + '</b><span>en uzun</span></div></div>' +
        '<h3 class="h sect">Klasik · kaç tahminde çözdün</h3>' + (d.k.n ? bars(d.k.dist, d.k.x, ['1', '2', '3', '4', '5', '6']) : '<p class="small dim">Henüz Klasik bitirmedin.</p>') +
        '<h3 class="h sect">Tersine · kaçıncı denemede buldun</h3>' + (d.t.n ? bars(d.t.dist, d.t.x, ['1', '2', '3']) : '<p class="small dim">Henüz Tersine bitirmedin.</p>') +
        '<h3 class="h sect">Usta · kaç tahminde çözdün</h3>' + (d.u.n ? bars(d.u.dist, d.u.x, ['1', '2', '3', '4', '5', '6', '7', '8']) : '<p class="small dim">Henüz Usta bitirmedin.</p>') +
        '<h3 class="h sect">Usta serisi</h3>' +
        '<div class="statgrid"><div><b id="ustaPlay">' + d.ust.play + '</b><span>oynama serisi</span></div><div><b id="ustaWin">' + d.ust.win + '</b><span>kazanma serisi</span></div><div><b id="ustaMaxPlay">' + d.ust.maxPlay + '</b><span>en uzun oynama</span></div><div><b id="ustaMaxWin">' + d.ust.maxWin + '</b><span>en uzun kazanma</span></div></div>' +
        '<p class="small dim center mt8">Mini (günlük ısınma): ' + d.mn.n + ' oyun, ' + d.mn.w + ' çözüldü. Genel toplama ve seriye dahil değildir.</p>' +
        '<p class="small dim center mt16">Mini ısınma oyunu genel toplama ve seriye dahil değildir.</p>' + ' Oynama serisi kazansa da kaybetse de artar; kazanma serisi yalnızca çözdüğün günlerde artar. Bir gün atlarsan ikisi de sıfırlanır. Toplam oynanan sıfırlanmaz.</p>';
    }
    return '<div class="screen">' + topbar('İstatistikler', { back: 'home' }) + '<div class="scroll">' + body + '</div></div>';
  }

  function screenSettings() {
    return '<div class="screen">' + topbar('Ayarlar', { back: 'home' }) + '<div class="scroll">' +
      '<div class="kicker" style="margin:2px 4px 8px">Görünüm</div>' +
      '<div class="seg4" role="radiogroup" aria-label="Görünüm">' + THEMES.map(function (t) { var on = (S.theme || 'normal') === t[0]; return '<button role="radio" data-a="setTheme" data-v="' + t[0] + '" aria-checked="' + on + '" aria-pressed="' + on + '">' + t[1] + '</button>'; }).join('') + '</div>' +
      '<p class="small dim" style="margin:8px 4px 16px">' + (S.theme === 'system' ? 'Şu an: ' + (themeNow() === 'night' ? 'Gece' : 'Normal') + ' (telefonun ayarına göre).' : 'Telefonla aynı: telefon koyu moddaysa Gece, değilse Normal.') + '</p>' +
      '<div class="card" style="padding:4px 16px">' +
      '<button class="set-row" style="width:100%;text-align:left" data-a="toggleSound" role="switch" aria-checked="' + S.sound + '"><span>Ses<small>Doğru ve yanlış tahmin sesleri</small></span><span class="switch' + (S.sound ? ' on' : '') + '"></span></button>' +
      '<button class="set-row" style="width:100%;text-align:left" data-a="toggleHaptics" role="switch" aria-checked="' + S.haptics + '"><span>Titreşim<small>' + (navigator.vibrate ? 'Sonuçlarda hafif titreşim' : 'Bu cihaz titreşimi desteklemiyor') + '</small></span><span class="switch' + (S.haptics ? ' on' : '') + '"></span></button>' +
      '<button class="set-row" style="width:100%;text-align:left" data-a="toggleHC" role="switch" aria-checked="' + S.hc + '"><span>Yüksek kontrast<small>Yeşil yerine turuncu, sarı yerine mavi</small></span><span class="switch' + (S.hc ? ' on' : '') + '"></span></button>' +
      '<button class="set-row" style="width:100%;text-align:left" data-a="stats"><span>İstatistikler<small>Oynanan gün, çözme oranı, oynama ve kazanma serisi</small></span><span>›</span></button>' +
      (IS_NATIVE ? '' : '<button class="set-row" style="width:100%;text-align:left" data-a="install"><span>Ana ekrana ekleme yönergesi<small>iPhone ve Android adımları</small></span><span>›</span></button>') +
      '<button class="set-row" style="width:100%;text-align:left" data-a="replayTut"><span>Öğreticiyi tekrar izle</span><span>›</span></button>' +
      (CFG.privacyUrl ? '<button class="set-row" style="width:100%;text-align:left" data-a="privacy"><span>Gizlilik politikası</span><span>›</span></button>' : '') +
      '</div>' +
      (IS_NATIVE ? '' : '<div class="kicker" style="margin:18px 4px 8px">Test</div>' +
      '<div class="card" style="padding:4px 16px"><button class="set-row" style="width:100%;text-align:left" data-a="report"><span>Rapor kopyala<small>Test anketi için: oynadığın günleri ve paylaşımlarını tek metinde toplar</small></span><span>›</span></button></div>') +
      '<p class="small dim center mt16">' + APP + ' · sürüm ' + APP_VERSION + '<br>Reklam, satın alma, hesap ve takip yoktur. Kayıt yalnızca bu cihazda tutulur.</p>' +
      '</div></div>';
  }


  /* v2.1.0: Görünüm (seçenek yapısı Vamoose'taki gibi, renkler KomboLock'un): normal · night (Gece) · siyah · system (Telefonla aynı: koyu → Gece, asla Siyah) */
  var THEMES = [['normal', 'Normal'], ['night', 'Gece'], ['siyah', 'Siyah'], ['system', 'Telefonla aynı']];
  var THEME_META = { normal: '#070B0C', night: '#1A1214', siyah: '#000000' };
  function themeNow() {
    var t = S.theme;
    if (t === 'siyah') return 'siyah';
    var dark = false; try { dark = matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { /* yoksay */ }
    return t === 'night' || (t === 'system' && dark) ? 'night' : 'normal';
  }
  function applyTheme() {
    var now = themeNow(), root = document.documentElement;
    if (root.dataset.theme !== now) root.dataset.theme = now;
    var m = document.querySelector('meta[name="theme-color"]'); if (m && m.content !== THEME_META[now]) m.content = THEME_META[now];
  }
  try { var themeMQ = matchMedia('(prefers-color-scheme: dark)'), onThemeMQ = function () { if (S.theme === 'system') applyTheme(); };
    if (themeMQ.addEventListener) themeMQ.addEventListener('change', onThemeMQ); else if (themeMQ.addListener) themeMQ.addListener(onThemeMQ); } catch (e) { /* yoksay */ }

  /* ---------- Çizim ---------- */
  var app;
  function render() {
    if (!app) return;
    applyTheme();
    document.body.classList.toggle('hc', !!S.hc);
    VIEW = null;
    if ((route.name === 'game' || route.name === 'result') && route.ctx) setView(route.ctx, specFor(route.ctx));
    var html;
    switch (route.name) {
      case 'gate': html = screenGate(); break;
      case 'install': html = screenInstall(); break;
      case 'tutorial': html = screenTutorial(); break;
      case 'game': html = screenGame(); break;
      case 'result': html = screenResult(); break;
      case 'help': html = screenHelp(); break;
      case 'settings': html = screenSettings(); break;
      case 'stats': html = screenStats(); break;
      default: html = screenHome();
    }
    if (S.hc && (route.name === 'tutorial' || route.name === 'help')) html = html.replace(/Yeşil/g, 'Turuncu').replace(/yeşil/g, 'turuncu').replace(/Sarı/g, 'Mavi').replace(/sarı/g, 'mavi'); // yüksek kontrastta renk adları da değişsin
    app.innerHTML = html;
    ui.reveal = -1; // açılış animasyonu yalnızca bir kez oynar
    if (route.name === 'result') mountCardPreview(route.ctx);
    fitBoard();
    fitHomeScroll();
    rememberScreen();
  }
  function fitBoard() {
    var bw = $('#bw'), board = $('#board'); if (!bw || !board) return;
    var rows = +bw.dataset.rows, slots = +bw.dataset.slots, extra = +(bw.dataset.extra || 0);
    var other = 0; Array.prototype.forEach.call(bw.children, function (ch) { if (ch !== board) other += ch.offsetHeight; });
    var H = bw.clientHeight - other - extra - 10, W = bw.clientWidth - 28 - (route.ctx && route.ctx.mode === 'tersine' ? 52 : 0) - (route.ctx && route.ctx.mode === 'usta' ? 96 : 0); // v2.1.0: Usta sayı sütunu da sığsın
    var t = Math.floor(Math.min(innerWidth >= 700 ? 100 : 64, (W - (slots - 1) * 8) / slots, (H - (rows - 1) * 8) / rows));
    t = Math.max(30, t);
    board.style.setProperty('--tile', t + 'px');
    // Ölçüm yaklaşık; taşma kalırsa karoları sığana dek küçült.
    while (t > 30 && bw.scrollHeight > bw.clientHeight + 1) { t -= 2; board.style.setProperty('--tile', t + 'px'); }
    while (t > 30 && board.getBoundingClientRect().right > bw.getBoundingClientRect().right - 4) { t -= 2; board.style.setProperty('--tile', t + 'px'); } // yatay taşma kalmasın
  }

  /* ---------- Eylemler ---------- */
  function setMsg(m, type) { ui.msg = m; ui.msgType = type || ''; }
  /** Gönderilmemiş yazılan tahmin kayda yazılır; sayfa yenilenince geri gelir. */
  function saveDraft() {
    if (route.name !== 'game' || !route.ctx) return;
    var rec = gameRec(route.ctx, true);
    if (!rec || rec.status !== 'playing') return;
    rec.draft = ui.current.map(function (x) { return x == null ? null : x; });
    rec.draftNote = ui.noteMode ? 1 : 0;
    save();
  }
  var RESUME_KEY = 'kodgunu.v2.ekran';
  function rememberScreen() {
    try {
      if (route.name === 'game' && route.ctx) sessionStorage.setItem(RESUME_KEY, JSON.stringify({ name: 'game', ctx: route.ctx }));
      else sessionStorage.removeItem(RESUME_KEY);
    } catch (e) { /* yoksay */ }
  }
  function addSymbol(i) {
    var ctx = route.ctx, spec = specFor(ctx), rec = gameRec(ctx, true);
    if (rec.status !== 'playing') return;
    if (ui.noteMode) {
      rec.notes = rec.notes || {};
      var cur = rec.notes[i] || 'olabilir';
      rec.notes[i] = NOTE_CYCLE[cur];
      if (rec.notes[i] === 'olabilir') delete rec.notes[i];
      save(); render(); return;
    }
    var pos = ui.current.indexOf(null);
    if (pos < 0) return;
    ui.current[pos] = i; setMsg(''); ui.badClues = []; saveDraft(); render();
  }
  function delSymbol() {
    for (var i = ui.current.length - 1; i >= 0; i--) if (ui.current[i] != null) { ui.current[i] = null; break; }
    setMsg(''); saveDraft(); render();
  }
  function shakeBoard() { var b = $('#board'); if (b) { b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); } }
  function submit() {
    var ctx = route.ctx, spec = specFor(ctx), rec = gameRec(ctx, true);
    if (rec.status !== 'playing') return;
    if (ui.current.length !== spec.slots || ui.current.some(function (x) { return x == null; })) { setMsg('Önce tüm yuvaları doldur.', 'err'); render(); shakeBoard(); fx('nope'); return; }
    var guess = ui.current.slice();
    if (ctx.mode === 'tersine') {
      if (rec.tries.some(function (t) { return sameCode(t.code, guess); })) { setMsg('Bu kodu zaten denedin.', 'err'); render(); shakeBoard(); fx('nope'); return; }
      var bad = C.contradictions(guess, spec.clues);
      var ok = sameCode(guess, spec.solution);
      if (!spec.legacy) {
        rec.tries.push({ code: guess, bad: bad });
        rec.draft = [];
        ui.current = []; ui.reveal = rec.tries.length - 1; ui.badClues = [];
        var tm = C.feedback(spec.solution, guess);
        if (ok) { rec.status = 'won'; setMsg('Doğru kod!', 'ok'); }
        else if (rec.tries.length >= spec.maxTries) { rec.status = 'lost'; setMsg('Bu kod doğru değil.', 'err'); }
        else setMsg('Bu kod doğru değil. İşaretlere bak. Kalan deneme: ' + (spec.maxTries - rec.tries.length) + '.', 'err');
        revealFx(tm, ok ? 'win' : rec.status === 'lost' ? 'lose' : 'bad', tm.filter(function (x) { return x === C.OK; }).length);
        finishCommon(ctx, rec);
        return;
      }
      rec.tries.push({ code: guess, bad: bad });
      rec.draft = [];
      ui.current = [];
      if (ok) { rec.status = 'won'; setMsg('Doğru kod!', 'ok'); }
      else {
        ui.badClues = bad;
        var msg = bad.length ? 'Bu kod ' + clueList(bad) + ' ipucuyla çelişiyor.' : 'Bu kod doğru değil.';
        if (rec.tries.length >= spec.maxTries) { rec.status = 'lost'; setMsg(msg, 'err'); }
        else setMsg(msg + ' Kalan deneme: ' + (spec.maxTries - rec.tries.length) + '.', 'err');
      }
      fx(ok ? 'win' : rec.status === 'lost' ? 'lose' : 'bad');
      finishCommon(ctx, rec);
      return;
    }
    if (rec.guesses.some(function (g) { return sameCode(g, guess); })) { setMsg('Bu tahmini zaten yaptın.', 'err'); render(); shakeBoard(); fx('nope'); return; }
    rec.guesses.push(guess); S.seenPlayHint = true;
    rec.draft = [];
    ui.current = []; ui.reveal = rec.guesses.length - 1; setMsg('');
    var m = C.feedback(spec.secret, guess);
    if (C.isWin(m)) rec.status = 'won';
    else if (rec.guesses.length >= spec.maxGuesses) { rec.status = 'lost'; rec.remaining = remainingAfter(spec, rec.guesses); }
    revealFx(m, rec.status === 'won' ? 'win' : rec.status === 'lost' ? 'lose' : 'step', m.filter(function (x) { return x === C.OK; }).length);
    finishCommon(ctx, rec);
  }
  function finishCommon(ctx, rec) {
    if (ctx.iso) S.opened[ctx.iso] = true;
    if (rec.status !== 'playing') rec.finishedAt = new Date().toISOString();
    save(); render();
    if (rec.status !== 'playing') {
      var token = ++finishToken;
      setTimeout(function () { if (token === finishToken && route.name === 'game' && route.ctx === ctx) go('result', { ctx: ctx }); }, ctx.mode === 'tersine' ? 1300 : 1600);
    }
  }
  var finishToken = 0;

  function play(mode) {
    var ctx = todayCtx(mode);
    if (!inTable(ctx.idx)) { go('home'); return; }
    var rec = gameRec(ctx);
    if (rec && rec.status !== 'playing') go('result', { ctx: ctx });
    else go('game', { ctx: ctx });
  }

  function onAction(a, el) {
    switch (a) {
      case 'home': case 'back': go('home'); break;
      case 'help': go('help'); break;
      case 'settings': go('settings'); break;
      case 'install': go('install'); break;
      case 'plat': ui.platform = el.dataset.v; render(); break;
      case 'installNow':
        if (deferredInstall) { deferredInstall.prompt(); deferredInstall.userChoice.then(function (c) { if (c && c.outcome === 'accepted') { S.addedAck = true; save(); toast('Yüklendi. Ana ekrandaki simgeden aç.'); } deferredInstall = null; render(); }); }
        break;
      case 'ackAdded':
        S.addedAck = true; save();
        if (!isStandalone()) toast('Harika! Bundan sonra oyunu ana ekrandaki simgeden aç.', 3200);
        if (!S.tutorial) { resetTut(); go('tutorial'); } else startRoute();
        break;
      case 'tutLearn': ui.tutFocus = +el.dataset.i; ui.tutSeen[ui.tutFocus] = true; render(); break;
      case 'tutGreen': {
        var gi = +el.dataset.i;
        if (tutMarks(2)[gi] === 2) { ui.tutPhase = 1; ui.tutPick = []; ui.tutPick[1] = 2; if (ui.tutGreenTries === 0) ui.tutScore += 1; ui.tutMsg = ''; fx('ok'); }
        else { ui.tutGreenTries++; ui.tutMsg = 'Bu sembol gizli koddaki aynı sırada değil. Gizli kodla aynı sırada duran sembolü ara.'; fx('nope'); }
        render(); break;
      }
      case 'tutPick': {
        var i = +el.dataset.i, cur = ui.tutPick[i];
        ui.tutPick[i] = cur == null ? 2 : cur === 2 ? 1 : cur === 1 ? 0 : 2; render(); break;
      }
      case 'tutCheck': {
        var mk = tutMarks(ui.tut), good = 0;
        mk.forEach(function (m, k) { if (ui.tut === 2 && k === 1) return; if (ui.tutPick[k] === m) good++; });
        ui.tutScore += good; ui.tutChecked = true; fx(good === (ui.tut === 1 ? 3 : 2) ? 'ok' : 'nope'); render(); break;
      }
      case 'tutNext':
        if (ui.tut < 2) { ui.tut++; ui.tutPick = []; ui.tutChecked = false; ui.tutPhase = 0; ui.tutMsg = ''; render(); var sc = $('.scroll'); if (sc) sc.scrollTop = 0; }
        else if (route.replay) go('home');
        else { S.tutorial = 'done'; S.tutorialScore = ui.tutScore + '/6'; save(); afterTutorial(); }
        break;
      case 'tutSkip': S.tutorial = 'skipped'; save(); afterTutorial(); break;
      case 'replayTut': resetTut(); go('tutorial', { replay: true }); break;
      case 'key': addSymbol(+el.dataset.i); break;
      case 'slot': { var k = +el.dataset.i; if (ui.current[k] != null) { ui.current[k] = null; saveDraft(); render(); } break; }
      case 'del': delSymbol(); break;
      case 'submit': submit(); break;
      case 'noteMode': ui.noteMode = !ui.noteMode; render(); break;
      case 'noteClear': { var nrec = route.ctx && gameRec(route.ctx, true); if (nrec) { nrec.notes = {}; save(); } render(); break; }
      case 'hideHint': S.seenNoteHint = true; save(); render(); break;
      case 'hidePlayHint': S.seenPlayHint = true; save(); render(); break;
      case 'stats': go('stats'); break;
      case 'privacy': window.open(CFG.privacyUrl, '_blank'); break;
      case 'toResult': go('result', { ctx: route.ctx }); break;
      case 'viewBoard': go('game', { ctx: route.ctx }); break;
      case 'play': play(el.dataset.v); break;
      case 'share': doShare(route.ctx, false); break;
      case 'shareApp': shareApp(); break;
      case 'about': openAbout(); break;
      case 'closeAbout': closeAbout(false); break;
      case 'closeAboutBg': if (el === document.getElementById('about-sheet')) closeAbout(false); break;
      case 'copyShare': doShare(route.ctx, true); break;
      case 'report': copyText(buildReport()).then(function (ok) { if (ok) toast('Rapor kopyalandı'); else showTextModal('Rapor', buildReport(), null); }); break;
      case 'toggleHC': S.hc = !S.hc; save(); render(); break;
      case 'setTheme': if (THEME_META[el.dataset.v] || el.dataset.v === 'system') { S.theme = el.dataset.v; save(); render(); } break;
      case 'toggleSound': S.sound = !S.sound; save(); render(); if (S.sound) Sfx.play('ok'); break;
      case 'toggleHaptics': S.haptics = !S.haptics; save(); render(); if (S.haptics) buzz('ok'); break;
      case 'saveCard': saveCard(route.ctx); break;
      case 'playMini': { var mc = todayCtx('mini'), mr = gameRec(mc); if (mr && mr.status !== 'playing') go('result', { ctx: mc }); else go('game', { ctx: mc }); break; }
      case 'closeModal': closeModal(); break;
    }
  }

  /* ---------- Başlat ---------- */
  function init() {
    app = document.getElementById('app'); document.title = APP;
    var unlockOnce = function () { Sfx.unlock(); ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { document.removeEventListener(ev, unlockOnce, true); }); };
    ['pointerdown', 'touchend', 'click', 'keydown'].forEach(function (ev) { document.addEventListener(ev, unlockOnce, true); });
    document.addEventListener('click', function (e) {
      var el = e.target.closest('[data-a]');
      if (!el || el.disabled) return;
      if (el.dataset.a === 'closeAboutBg' && e.target !== el) return;
      onAction(el.dataset.a, el);
    });
    document.addEventListener('keydown', function (e) {
      if (aboutOpen && (e.key === 'Escape' || e.key === 'Backspace' || e.key === 'GoBack')) { e.preventDefault(); closeAbout(false); return; }
      if (route.name !== 'game' || e.metaKey || e.ctrlKey || e.altKey) return;
      var spec = specFor(route.ctx);
      if (/^[1-8]$/.test(e.key) && +e.key <= spec.symbols) { addSymbol(+e.key - 1); e.preventDefault(); }
      else if (e.key === 'Backspace') { delSymbol(); e.preventDefault(); }
      else if (e.key === 'Enter') { submit(); e.preventDefault(); }
    });
    window.addEventListener('resize', function () { fitBoard(); fitHomeScroll(); });
    window.addEventListener('popstate', function () { if (aboutOpen) closeAbout(true); });
    var lastDay = todayNum();
    function checkDay() {
      syncDay();
      var d = todayNum();
      if (d !== lastDay) {
        lastDay = d; S.opened[todayISO()] = true; save();
        if (route.name === 'home' || route.name === 'result') { go('home'); toast('Yeni gün, yeni kodlar!'); }
        else if (route.name === 'game' && route.ctx && route.ctx.iso && route.ctx.iso !== todayISO()) toast('Yeni gün başladı. Bu oyunu bitirebilirsin; yeni kodlar ana sayfada.', 4200);
      }
    }
    setInterval(function () {
      var left = msToMidnight(), cds = document.querySelectorAll('.countdown'), txt = fmtCountdown(left);
      for (var i = 0; i < cds.length; i++) cds[i].textContent = txt;
      var wrap = document.querySelector('.stat-count');
      if (wrap) wrap.classList.toggle('is-soon', left < 3600000);
      checkDay();
    }, 1000);
    setInterval(function () { if (document.visibilityState === 'visible') probeClock().then(checkDay); }, 300000);
    window.addEventListener('pageshow', function () { probeClock().then(checkDay); });
    probeClock().then(function () { checkDay(); if (route.name === 'home') render(); });
    window.addEventListener('storage', function (e) {
      // Başka bir örnek (sekme / uygulama) kaydı değiştirdi: onun oyunlarını buraya al, ekranı tazele.
      if (e.key !== STORE_KEY || !e.newValue) return;
      var o = parseState(e.newValue); if (!o) return;
      var hcChanged = o.hc !== S.hc || (o.theme || 'normal') !== (S.theme || 'normal'); S.hc = !!o.hc; S.theme = o.theme || 'normal'; S.sound = o.sound !== false; S.haptics = o.haptics !== false;
      if (mergeFrom(o) || hcChanged) render();
    });
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') { syncDay(); S.opened[todayISO()] = true; save(); checkDay(); if (route.name === 'home') render(); probeClock().then(function () { checkDay(); if (route.name === 'home') render(); }); }
    });
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* yoksay */ } // kaydı tarayıcı temizliğinden koru (izin verilirse)
    nativeRestore().then(function () { startRoute(); hideSplash(); });
    if (!IS_NATIVE && 'serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
      navigator.serviceWorker.register('sw.js').catch(function () { /* çevrimdışı çalışmaz ama oyun çalışır */ });
    }
  }
  /** BRAND: açılış ekranı index.html'de #splash olarak durur; uygulama hazır olunca (beklemeden) soluklaşıp kalkar. */
  function hideSplash() {
    var sp = document.getElementById('splash'); if (!sp) return;
    sp.classList.add('hide'); setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 320);
  }
  // Testler için salt-okunur iç bakış
  self.__kod = { state: function () { return S; }, report: buildReport, streaks: streaks, days: DAYS, sfx: Sfx, cardPNG: function (m) { var ctx = m === 'mini' ? { mode: 'mini' } : todayCtx(m); return cardReady().then(function () { return drawCard(ctx).toDataURL('image/png'); }); }, share: function (m) { return buildShare(m === 'mini' ? { mode: 'mini' } : todayCtx(m)); } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
