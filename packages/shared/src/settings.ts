// Nilai awal pengaturan game. Semua bisa diubah dari halaman admin (menu Ekonomi & Fitur)
// tanpa deploy ulang. Server menggabungkan nilai di database di atas default ini.
import { KERJA_STORIES } from './kerja';
import { SAHABAT_GIFTS } from './sahabat';
import type { Promo } from './promo';
import { KEDAI_DEFAULT, KEDAI_HELP } from './dapur';
import { PESANAN_DEFAULT, PESANAN_HELP } from './warga';

export const DEFAULT_SETTINGS = {
  economy: {
    startCoins: 300,
    startPearls: 5,
    xpBase: 40,
    xpStep: 20,
    levelUpCoins: 30,
  },
  needs: {
    decayPerHour: { kenyang: 6, bersih: 4, ceria: 5, energi: 3 },
    start: { kenyang: 70, bersih: 70, ceria: 80, energi: 70 },
  },
  actions: {
    elus: { cooldownSec: 2, ceria: 2, xp: 1, dailyXpCap: 40 },
    mandi: { cooldownSec: 300, bersih: 40, xp: 3 },
    main: { cooldownSec: 60, ceria: 20, energi: -10, kenyang: -4, coins: 5, xp: 6, minEnergi: 10 },
    tidur: { cooldownSec: 900, energi: 45, xp: 2 },
    makan: { xp: 4 },
  },
  social: {
    visitCoins: 20,
    visitXp: 5,
    maxFriends: 150,
    giftsPerDay: 5,
  },
  daily: {
    coins: [20, 25, 30, 35, 40, 50, 80],
    day7Pearls: 2,
  },
  karung: {
    playsPerDay: 6,
    energiCost: 8,
    rewards: [40, 25, 15, 8],
    xp: 8,
    minTimeMs: 3000,
  },
  // Ludo main bareng: bidak per jumlah pemain, waktu lempar/pilih (ms), batas permainan, syarat hadiah, tempo langkah
  ludo: {
    tokensByPlayers: { 2: 4, 3: 2, 4: 2 } as Record<string, number>,
    rollMs: 10_000,
    pickMs: 8000,
    maxMs: 900_000,
    captureBonus: true,
    minMs: 300_000,
    stepMs: 190,
  },
  fishing: {
    castsPerDay: 30,
    /** energi per lemparan menurut jarak */
    energi: { dekat: 3, sedang: 4, jauh: 5 },
    /** lama menunggu sambaran (ms, min–maks) setelah pelampung jatuh */
    waitMs: { dekat: [2000, 4000], sedang: [3000, 6000], jauh: [4000, 8000] },
    /** pengali peluang ikan per tingkat menurut jarak (temuan memakai pengali dekat/jauh di item) */
    tierMult: {
      dekat: { biasa: 1.3, jarang: 0.6, langka: 0.3, legenda: 0 },
      sedang: { biasa: 1, jarang: 1, langka: 1, legenda: 1 },
      jauh: { biasa: 0.75, jarang: 1.3, langka: 1.8, legenda: 3 },
    },
    nibbleMax: 3,
    nibbleGapMs: [600, 1400],
    /** jendela tekan TARIK setelah sambar (ms), toleransi jaringan ditambah di server */
    windowMs: { biasa: 1200, jarang: 1200, langka: 1000, legenda: 900 },
    /** lama tarik-ulur minimal (ms, min–maks); server menolak ikan yang "mendarat" lebih cepat */
    fightMs: { biasa: [3000, 5000], jarang: [5000, 7000], langka: [6000, 9000], legenda: [8000, 12000], sampah: [1500, 2500], harta: [4000, 5000] },
    xp: { biasa: 3, jarang: 4, langka: 6, legenda: 10, temuan: 1 },
    /** peti harta: koin acak per pita (coinMin–bandMax[0], bandMax[0]–bandMax[1], ...) dengan peluang bandOdds (%) */
    treasure: { coinMin: 50, bandMax: [120, 200, 300], bandOdds: [60, 30, 10], pearlChance: 15, pearlMin: 1, pearlMax: 3 },
    /** batas Mutiara dari kolam (peti + Ikan Dewa) per hari */
    pearlDailyCap: 3,
    bottle: {
      coinMin: 5,
      coinMax: 20,
      messages: [
        'Siapa pun yang menemukan ini: jangan lupa makan ya!',
        'Hari ini aku dapat ikan mas 29 cm. Kalahkan kalau bisa!',
        'Kata Mbah: lempar jauh, sabar, nanti yang besar datang.',
        'Kalau tali terasa berat tapi diam saja… mungkin bukan ikan.',
        'Belut itu licin. Jangan biarkan talinya kendur!',
        'Semoga harimu semanis pisang goreng.',
        'Tolong jaga kolam ini tetap bersih ya. — Pak RT',
      ],
    },
    /** ikan yang dilepas lagi (Ikan Dewa): berkah Mutiara & ceria */
    release: { pearl: 1, ceria: 20 },
  },
  garden: {
    // tingkat kebun: petak, harga perluasan (koin), syarat level pet. Tingkat 1 gratis.
    levels: [
      { slots: 6, coins: 0, petLevel: 1 },
      { slots: 9, coins: 400, petLevel: 3 },
      { slots: 12, coins: 1200, petLevel: 6 },
      { slots: 15, coins: 3000, petLevel: 10 },
      { slots: 18, coins: 6000, petLevel: 15 },
    ],
    harvestXp: 3,
    xpCapPerDay: 150,
    waterPct: 10,
    fertilizerPct: 25,
    scarecrowPct: 10,
    fertileSoilPct: 10,
    plantsPerDay: 300,
  },
  room: {
    size: 6,
    maxItems: 40,
  },
  house: {
    maxRooms: 18,
    maxSize: 12,
    expandStep: 2,
    expandCoins: [1500, 3500, 7000, 12000],
  },
  visit: {
    together: true,
    maxLive: 4,
    actsPerFriend: 6,
    ceria: 6,
    hostCeria: 3,
    coins: 3,
    xp: 2,
    freeChat: true,
    chatMax: 80,
    phrases: ['Halo!', 'Ayo main!', 'Rumahmu bagus!', 'Lucu banget!', 'Makasih!', 'Dadah!'],
    coopPerDay: 5,
    coopCoins: 25,
    coopXp: 6,
    photoPerDay: 6,
    /** Fasilitas rumah teman: tamu boleh memakai perabot tuan rumah (efek ke pet tamu); tip koin untuk tuan rumah */
    facility: { on: true, hostCoins: 1, hostMaxPerDay: 10 },
  },
  /** Catur Kilat 5+3 (main bareng, 2 pemain): jam, batas diam, batas langkah pertama, syarat hadiah */
  catur: { baseMs: 300_000, incMs: 3000, firstMoveMs: 30_000, idleMs: 90_000, idleWarnMs: 60_000, maxMs: 1_500_000, minPlies: 20, drawOfferFromPly: 20, drawOffers: 3, promoAutoMs: 10_000, auto50: 100 },
  /** main bareng: pengali hadiah game panjang (Catur, Ludo) */
  bareng: { longMult: 1.5 },
  /** Jepret & Bagikan ke Story: batas catatan bagikan per pemain per hari (untuk tugas, tanpa koin di luar tugas) */
  jepret: { shareEventsPerDay: 5 },
  /** Pet ngajak ke Alun-alun (gelembung ajakan di rumah sendiri saat ada orang lain di alun-alun) */
  ajakAlun: {
    firstSec: 60,
    gapMin: 15,
    perDay: 4,
    minPeople: 1,
    ramaiFrom: 5,
    lines: {
      teman: ['Ke alun-alun yuk! {teman} lagi di sana.', '{teman} lagi di alun-alun, susul yuk!'],
      kembangApi: ['Sebentar lagi ada kembang api! Nonton bareng yuk?', 'Kembang api {menit} menit lagi! Ke alun-alun yuk?'],
      lomba: ['Lomba Mancing mulai {menit} menit lagi. Ikut yuk!'],
      arak: ['Arak-arakan ondel-ondel mau lewat! Ikut yuk?'],
      sedikit: ['Ada {jumlah} orang di alun-alun, samperin yuk?', 'Di alun-alun ada {jumlah} orang. Main ke sana yuk?'],
      ramai: ['Alun-alun lagi ramai, {jumlah} orang! Main ke sana yuk?', 'Wah, alun-alun ramai banget! Ke sana yuk?'],
    },
  },
  /** Kerja Sambilan: pet kerja paruh waktu di tempat kampung (Papan Lowongan di peta). Lama kerja dalam MENIT. */
  kerja: {
    on: true,
    /** pilihan lama kerja (menit) & hasilnya untuk tempat biasa: pendek, sedang, panjang */
    minutes: [60, 180, 480],
    pay: [20, 50, 110],
    xp: [4, 10, 24],
    /** biaya kebutuhan saat pulang (dikurangi); bersih hanya untuk tempat yang "kotor" (kebun & kolam) */
    energi: [8, 15, 30],
    kenyang: [6, 12, 25],
    bersih: [10, 15, 25],
    minEnergi: 25,
    minKenyang: 25,
    maxHoursPerDay: 12,
    /** shift selesai untuk naik pangkat (per tempat): Magang → Karyawan → Senior → Kepala */
    rankAt: { karyawan: 5, senior: 15, kepala: 40 },
    rankBonusPct: 10,
    /** ronda malam: hanya bisa mulai pukul fromHour–toHour (jam setempat pemain), lama tetap */
    ronda: { fromHour: 19, toHour: 23, minutes: 480, pay: 150, xp: 28, energi: 35, kenyang: 25 },
    jobs: {
      warung: { minLevel: 1, bonusPct: 35, bonusItems: ['pisang-goreng', 'es-teh', 'onde-onde', 'pisang-molen'], kotor: false },
      kebun: { minLevel: 1, bonusPct: 35, bonusItems: ['tomat', 'wortel', 'jagung', 'kangkung', 'bibit-tomat', 'bibit-cabai', 'bibit-kangkung'], kotor: true },
      kolam: { minLevel: 2, bonusPct: 30, bonusItems: ['ikan-mujair', 'ikan-nila', 'ikan-mas', 'ikan-tawes', 'ikan-wader', 'ikan-sepat'], kotor: true },
      mebel: { minLevel: 3, bonusPct: 8, bonusItems: ['kaktus-pot', 'pot-monstera'], kotor: false },
      butik: { minLevel: 4, bonusPct: 8, bonusItems: ['plester-lucu', 'pita-rambut', 'dasi-kupu', 'kacu-merahputih'], kotor: false },
      ronda: { minLevel: 6, bonusPct: 30, bonusItems: ['wedang-jahe', 'wedang-ronde'], kotor: false },
    },
    stories: KERJA_STORIES as Record<string, string[]>,
  },
  /** Sahabat Mungil: hewan kecil yang menemani pet. Harga sahabat & Camilan Sahabat diatur di Item & harga. */
  sahabat: {
    on: true,
    /** keakraban per kegiatan: makan (Camilan Sahabat, sekali sehari per sahabat), main (ketuk, mainPerDay kali sehari), jalan (pergi bareng sahabat aktif, sekali sehari per jenis) */
    points: { makan: 10, main: 4, jalan: 4 },
    mainPerDay: 3,
    /** keakraban untuk naik ke Akrab & Sahabat Sejati (main teratur ±26/hari: Akrab ±3 hari, Sejati ±2 minggu) */
    akrabAt: 80,
    sejatiAt: 360,
    /** peluang (%) kura-kura ikut tersangkut saat dapat ikan di Kolam Pancing (sekali seumur akun) */
    kuraPct: 1,
    /** kunang-kunang muncul di halaman pukul fromHour–toHour (jam setempat pemain, bawaan WIB) */
    kunang: { fromHour: 19, toHour: 4 },
    /** sahabat yang sedang istirahat di rumah, paling banyak tampil sekaligus */
    maxResting: 3,
    /** oleh-oleh harian: koin acak [min, maks] untuk baris "koin" */
    giftCoins: [5, 15],
    gifts: SAHABAT_GIFTS as Record<string, string[]>,
  },
  /** Cerdas Cermat Kampung: kuis bersama Pak Kancil (kartu di Balai Main). Soal diatur di admin › Kuis. */
  kuis: {
    on: true,
    /** Kuis Harian: jumlah soal per hari, campuran level [mudah, sedang, sulit], waktu per soal (urutkan & cocokkan 2×) */
    dailyCount: 10,
    levelMix: [4, 4, 2],
    timerSec: 15,
    graceSec: 2,
    seenDays: 30,
    energi: 5,
    /** hadiah per jawaban benar, bonus sempurna, batas koin Kuis Harian per hari */
    coins: 5,
    xp: 2,
    perfectCoins: 25,
    perfectXp: 6,
    dailyCoinCap: 120,
    /** poin papan peringkat mingguan per jawaban benar [mudah, sedang, sulit] + bonus cepat */
    points: [10, 15, 20],
    fastBonus: 5,
    /** bonus beruntun (hari berturut-turut menyelesaikan Kuis Harian) */
    streak3Coins: 20,
    streak7Coins: 40,
    streak7Pearls: 1,
    /** Cerdas Cermat Bareng (rumah teman & alun-alun) */
    barengCount: 7,
    barengRevealSec: 6,
    /** Tantang Teman */
    tantangCount: 5,
    tantangPerDay: 5,
    tantangExpireHours: 24,
    reportsPerDay: 10,
    /** jawaban benar per kategori untuk lencana Si Pintar */
    badgeAt: 30,
  },
  /** Kado di Bawah Pohon (event Natal). Semua waktu dalam WIB, format 'YYYY-MM-DD HH:MM'. */
  kado: {
    on: true,
    /** mulai bisa menaruh kado di rumah teman */
    from: '2026-12-20 00:00',
    /** batas terakhir menaruh kado */
    until: '2026-12-25 06:00',
    /** kado boleh dibuka mulai saat ini */
    openAt: '2026-12-25 06:00',
    /** kado per pengirim per teman (per musim) */
    perPair: 1,
    /** kado per pengirim per hari */
    perDay: 5,
  },
  /** Kalender Kado: satu kotak per hari WIB mulai `start`; jumlah kotak = jumlah baris rewards. */
  kalender: {
    on: true,
    start: '2026-12-20',
    rewards: [
      { coin: 30, xp: 10, pearl: 0 }, { coin: 35, xp: 10, pearl: 0 }, { coin: 40, xp: 12, pearl: 0 }, { coin: 40, xp: 12, pearl: 0 },
      { coin: 50, xp: 15, pearl: 0 }, { coin: 50, xp: 15, pearl: 0 }, { coin: 120, xp: 30, pearl: 0 }, { coin: 55, xp: 15, pearl: 0 },
      { coin: 60, xp: 18, pearl: 0 }, { coin: 60, xp: 18, pearl: 0 }, { coin: 70, xp: 20, pearl: 0 }, { coin: 200, xp: 50, pearl: 2 },
    ],
    /** barang tambahan per kotak: "hari id-item jumlah", mis. "7 toples-nastar 2" */
    items: ['7 toples-nastar 2', '12 toples-nastar 3'],
  },
  /** Dapur & Kedai-ku (paket konten 32): lihat dapur.ts */
  kedai: structuredClone(KEDAI_DEFAULT),
  /** Pesanan Warga (paket konten 33): lihat warga.ts */
  pesanan: structuredClone(PESANAN_DEFAULT),
  /** Hitung Mundur Tahun Baru di alun-alun */
  hitungMundur: {
    on: true,
    /** detik pergantian tahun (WIB, 'YYYY-MM-DD HH:MM') */
    at: '2027-01-01 00:00',
    /** hitung mundur tampil sekian menit sebelum `at` */
    beforeMin: 5,
    /** pesta kembang api besar sekian menit sesudah `at` */
    afterMin: 5,
    /** tahun yang disambut: tampil di layar & dicatat untuk lencana (filter tahun) */
    tahun: 2027,
    /** ceria untuk pet yang hadir saat 00:00 */
    ceria: 15,
  },
  premium: {
    bundleDiscount: 20,
    bonusMin: 3,
  },
  /** promo diskon barang Mutiara (jadwal; diatur di halaman admin Promo Mutiara). Jadwal akhir tahun 2026 dipasang
   *  sekali oleh paket program (apps/server/src/db/seed-promo.ts), bukan di sini, supaya harga bawaan tidak berubah menurut tanggal. */
  promo: {
    on: true,
    list: [] as Promo[],
  },
  /** Ajak Teman Baru: Mutiara untuk pengundang setiap teman baru yang bergabung lewat kode/link undangan */
  undang: {
    /** dinyalakan sekali oleh paket program akhir tahun (seed-promo.ts); bawaan mati */
    on: false,
    /** akun teman baru dibuat & kode dipakai dalam rentang ini (to = tidak termasuk) */
    from: '2026-12-12T00:00:00+07:00',
    to: '2027-01-01T00:00:00+07:00',
    pearls: 5,
    /** batas teman yang dihadiahi per pengundang */
    maxRewards: 10,
    /** syarat teman baru dianggap aktif: level pet & jumlah hari main (hari WIB berbeda) */
    minLevel: 3,
    minDays: 2,
    /** kode harus dipakai paling lambat sekian hari setelah akun teman baru dibuat */
    linkDays: 7,
    /** batas waktu memenuhi syarat sejak kode dipakai (lewat = kedaluwarsa tanpa hadiah) */
    qualifyDays: 14,
    /** hadiah selamat datang untuk teman baru (tanpa Mutiara) */
    welcomeCoins: 150,
    welcomeItem: 'topi-tahunbaru',
    /** teman baru dari jaringan internet yang sama per pengundang; selebihnya ditahan untuk diperiksa admin */
    sameNetworkMax: 2,
  },
  square: {
    enabled: true,
    max: 20,
    freeChat: true,
    chatMax: 80,
    phrases: ['Halo semua!', 'Salam kenal!', 'Ayo joget!', 'Pertunjukannya seru!', 'Petmu lucu!', 'Sampai jumpa!'],
    dailyCoins: 15,
    actsPerDay: 14,
    actCoins: 3,
    actXp: 2,
    ceria: 6,
    rideCoins: 5,
    rideXp: 3,
    rideCeria: 8,
    gelangBonus: 10,
    fireworkCeria: 6,
    /** Lomba Mancing di Kolam Pemancingan Bareng (tiap 20 menit, 3 menit) */
    lomba: { castsPerDay: 12, entryEnergi: 6, prizes: [40, 25, 15], prizeXp: [10, 6, 4], joinCoins: 5, joinXp: 3, perDay: 3 },
    /** bonus Ramai-ramai di Kolam Pemancingan Bareng (mancing santai): min pemancing di dermaga → tunggu ikan lebih singkat & XP tambahan */
    ramai: { anglers: 3, waitPct: 70, xp: 1 },
    snacksPerDay: 5,
  },
  account: {
    transferCodes: true,
    transferMinutes: 15,
    nudgeDays: 2,
    nudgeLevel: 3,
    nudgeSnoozeDays: 3,
  },
  duel: {
    enabled: true,
    perDay: 10,
    winCoins: 30,
    loseCoins: 10,
    drawCoins: 20,
    xp: 6,
    expireHours: 6,
  },
  sleep: {
    energiPerHour: 40,
    otherDecayMult: 0.5,
    maxEnergiToSleep: 95,
    badgeMinMinutes: 20,
  },
  health: {
    enabled: true,
    lowThreshold: 20,
    lowCount: 2,
    sickAfterHours: 3,
  },
  weight: {
    perExcess: 0.6,
    lossPerDay: 6,
    chubbyAt: 40,
  },
  crumbs: {
    everyMinutes: 40,
    max: 5,
    coins: 2,
    dailyMax: 25,
  },
  speech: {
    everySec: 35,
    biasa: ['Halo, {nama}!', 'Hari ini mau ngapain?', 'Kampung lagi ramai, lho.'],
    senang: ['Aku senang banget!', 'Hari yang indah!', '{nama} baik deh!'],
    lapar: ['Perutku keroncongan…', 'Ada camilan nggak?', 'Laper nih, {nama}…'],
    kotor: ['Badanku gatal, mandi yuk!', 'Ih, ada lalat…', 'Aku butuh sabun!'],
    capek: ['Hoaam… ngantuk.', 'Matikan lampunya, dong…', 'Aku capek banget.'],
    bosan: ['Main yuk!', 'Bosan nih…', 'Ke Balai Main, yuk!'],
    sakit: ['Badanku nggak enak…', 'Kayaknya butuh jamu.', 'Pusing…'],
    gembul: ['Kekenyangan…', 'Olahraga dulu, kali ya?', 'Perutku bulat!'],
    tidur: ['Zzz…', 'Mimpi makan klepon…'],
    elus: ['Hihi, geli!', 'Lagi dong!', 'Sayang {nama}!'],
    // celetukan musiman (diselipkan di antara celetukan biasa selama event Natal / Malam Tahun Baru berjalan)
    natal: ['Lampunya kelap-kelip, cantik!', 'Ada kado buat aku nggak, {nama}?', 'Yuk, taruh kado di rumah teman!', 'Musim Natal di kampung hangat, ya.', 'Aku suka pohon cemaranya!'],
    jelangtahun: ['Sebentar lagi tahun baru!', 'Nanti malam ke alun-alun, yuk!', 'Aku mau tiup terompet!', 'Jagung bakarnya wangi banget!', 'Kita lihat kembang api bareng, {nama}?'],
    tahunbaru: ['Selamat tahun baru, {nama}!', 'Tahun baru, semangat baru!', 'Semoga tahun ini makin seru!', 'Kembang apinya kemarin keren!'],
  } as Record<string, any>,
  quests: {
    dailyCount: 3,
  },
  games: {
    panen: { playsPerDay: 8, energiCost: 6, durationMs: 30000, coinPerPoint: 2, maxCoins: 80, xp: 6 },
    memori: { playsPerDay: 8, energiCost: 4, rewards: [15, 30, 50], xp: 6 },
    bakiak: { playsPerDay: 8, energiCost: 6, durationMs: 20000, coinPerStep: 1, maxCoins: 60, xp: 6 },
    gasing: { playsPerDay: 8, energiCost: 4, rounds: 5, coinPerSec: 2, maxCoins: 60, xp: 5 },
    layangan: { playsPerDay: 8, energiCost: 6, durationMs: 25000, coinPerPoint: 2, maxCoins: 70, xp: 6 },
    pinang: { playsPerDay: 5, energiCost: 8, durationMs: 20000, rewards: [10, 25, 45, 80], xp: 8 },
  },
  starter: {
    inventory: { 'pisang-goreng': 3, klepon: 2, 'bibit-tomat': 2, 'wp-garis': 1, 'fl-papan': 1 } as Record<string, number>,
    layout: [
      { i: 'kasur-rotan', x: 4, y: 0 },
      { i: 'karpet-kawung', x: 2, y: 2 },
      { i: 'pot-monstera', x: 0, y: 4 },
    ],
    wall: 'wp-garis',
    floor: 'fl-papan',
  },
  notify: {
    needsThreshold: 25,
    needsEveryHours: 8,
    dailyHourWib: 19,
    visitThrottleMin: 60,
  },
  features: {
    quests: true,
    minigames: true,
    guestLogin: true,
    emailLogin: true,
    googleLogin: true,
    facebookLogin: true,
    payments: true,
    garden: true,
    karung: true,
    fishing: true,
    gifts: true,
    catur: true,
    ludo: true,
    jepret: true,
    ajakAlun: true,
  },
};

export type Settings = typeof DEFAULT_SETTINGS;

/** Penjelasan singkat per bagian, ditampilkan di halaman admin. */
export const SETTINGS_HELP: Record<keyof Settings, string> = {
  economy: 'Modal awal pemain, kurva level, dan bonus naik level.',
  needs: 'Laju turunnya kebutuhan per jam dan nilai awal pet baru.',
  actions: 'Efek, hadiah, dan cooldown (detik) untuk aksi di rumah.',
  social: 'Hadiah kunjungan teman dan batas hadiah harian.',
  daily: 'Hadiah login harian hari ke-1 sampai ke-7 (lalu berulang).',
  karung: 'Lomba Karung: jatah main per hari, biaya energi, hadiah per peringkat. Balap Karung Live di alun-alun memakai jatah & energi yang sama, hadiahnya +5 koin per peringkat.',
  ludo: 'Ludo main bareng (rumah & Tikar Ludo di alun-alun, 2–4 pemain). tokensByPlayers = bidak per pemain menurut jumlah pemain (berdua 4, bertiga/berempat 2; 1–4); rollMs = waktu melempar dadu, pickMs = waktu memilih bidak (habis = server melempar / memilih otomatis); maxMs = batas lama permainan (lalu diurutkan menurut langkah bidak); captureBonus = makan bidak lawan = lempar lagi; minMs = lama main minimal supaya berhadiah bila permainan tidak selesai normal (pemain lain pergi); stepMs = tempo animasi per kotak. Hadiah memakai jatah & koin main bareng (Kunjungan bareng › coop) menurut peringkat 100/60/40/20%.',
  fishing: 'Kolam Pancing: jatah lempar per hari (semua jarak), energi per jarak (dekat/sedang/jauh), lama tunggu sambaran per jarak (ms), pengali peluang per tingkat ikan menurut jarak (tierMult; temuan memakai pengali dekat/jauh di item), ngicip maks & jedanya, jendela tekan TARIK per tingkat (ms), lama tarik-ulur minimal per tingkat (ms; server menolak tangkapan yang lebih cepat), XP per tingkat. Peti harta: koin per pita & peluangnya (%), peluang bonus Mutiara (%) dan jumlahnya; pearlDailyCap = batas Mutiara dari kolam per hari (peti + Ikan Dewa). Botol pesan: koin & pesan acak (petunjuk ikan rahasia diatur di item ikan rahasia › petunjuk). release = berkah untuk ikan yang dilepas (Ikan Dewa). Bobot, tingkat, waktu & jarak tiap ikan diatur di Item & harga.',
  garden: 'Kebun. levels = tingkat kebun: jumlah petak (kelipatan 3, maks 18, makin banyak tiap tingkat), harga perluasan dalam koin, dan level pet minimal; tingkat 1 gratis. Benda & kegunaan tiap tingkat tetap: Lv2 orang-orangan sawah (scarecrowPct = peluang hasil panen +1), Lv3 gentong (Siram semua), Lv4 gubuk (Tanam semua), Lv5 tanah subur (fertileSoilPct = tumbuh lebih cepat). waterPct = siram (gratis, sekali per tanam) memotong sisa waktu sebesar persen ini dari lama tumbuh; fertilizerPct = pupuk (item, sekali per tanam). harvestXp = XP panen untuk bibit yang tidak punya XP sendiri; xpCapPerDay = batas XP panen per hari (0 = tanpa batas); plantsPerDay = batas tanam per pemain per hari.',
  room: 'Ukuran kamar awal (petak) dan batas jumlah barang terpasang per ruangan.',
  promo: 'Promo diskon barang Mutiara. on = nyalakan/matikan semua promo. list = jadwal promo (atur lewat halaman Promo Mutiara): nama, mulai & berakhir, diskon %, cakupan (semua barang Mutiara / barang set premium / barang pilihan). Barang Edisi Spesial/Edisi Natal tidak ikut didiskon kecuali promo diberi tanda edisi. Bila beberapa promo berjalan bersamaan, dipakai diskon terbesar. Paket set: diskon paket dan diskon promo tidak ditumpuk; pemain otomatis mendapat harga yang lebih murah.',
  undang: 'Ajak Teman Baru: pengundang dapat pearls Mutiara untuk setiap teman BARU (akun dibuat antara from dan to) yang memakai kode/link undangannya paling lambat linkDays hari setelah daftar. Hadiah dibayar otomatis setelah pet teman baru mencapai minLevel dan ia main di minDays hari berbeda, paling lambat qualifyDays hari sejak kode dipakai (lewat = kedaluwarsa). Paling banyak maxRewards teman dihadiahi per pengundang. Teman baru langsung dapat welcomeCoins koin + barang welcomeItem (tanpa Mutiara). Lebih dari sameNetworkMax teman baru dari jaringan internet yang sama untuk satu pengundang ditahan dulu untuk diperiksa admin (menu Ajak Teman). Pemain lama yang saling menambah teman tidak dihitung.',
  premium: 'Set item premium (Mutiara): bundleDiscount = diskon paket set dalam persen (dari jumlah harga item set yang belum dimiliki pemain); bonusMin = jumlah item berbeda dari set yang sama dalam satu ruangan untuk memunculkan efek suasana (hanya tampilan). Harga per item diatur di Item & harga.',
  square: 'Alun-alun: tempat berkumpul semua pemain (bukan hanya teman). enabled = buka/tutup; max = orang per alun-alun (penuh → otomatis Alun-alun 2, 3, ...); freeChat = boleh mengetik bebas (disaring kata terlarang, tautan & nomor ditolak; matikan supaya hanya frasa siap pakai), chatMax = panjang pesan, phrases = frasa siap pakai; dailyCoins = koin kunjungan pertama tiap hari; actsPerDay = jatah main berhadiah per hari (aksi singkat & wahana panjang bersama); actCoins/actXp/ceria = hadiah aksi singkat (nonton, komidi putar, ayunan, berteduh, duduk, joget, lempar gelang, layar tancap); rideCoins/rideXp/rideCeria = hadiah wahana panjang setelah selesai (bianglala, kereta kelinci, ikut arak-arakan); gelangBonus = koin tambahan lempar gelang 3 dari 3 (sekali sehari); fireworkCeria = ceria saat kembang api 20.00 & 21.00 (sekali sehari, tanpa koin). lomba = Lomba Mancing di Kolam Pemancingan Bareng (tiap 20 menit, 3 menit; mancing santai di luar lomba memakai jatah Kolam Pancing): castsPerDay = jatah lempar lomba per hari (terpisah), entryEnergi = energi sekali per lomba, prizes/prizeXp = hadiah juara 1–3 (butuh paling tidak 2 peserta; skor = total berat ikan), joinCoins/joinXp = hadiah peserta lain yang dapat ikan, perDay = lomba berhadiah per hari. Ikan lomba dicatat di Buku Ikan lalu dilepas (tidak masuk Tas). ramai = bonus Ramai-ramai untuk mancing santai di kolam alun-alun: bila paling tidak `anglers` pemancing duduk di dermaga (termasuk dirinya), waktu tunggu ikan dipotong menjadi waitPct % dan tiap tangkapan dapat +xp XP (tanpa koin tambahan). Lewat jatah: tetap boleh main tanpa hadiah; snacksPerDay = jajan per hari (harga & efek jajanan tetap). Obrolan tercatat di Moderasi; 3 laporan dari pemain berbeda dalam 1 jam membisukan obrolan pemain itu 30 menit.',
  visit: 'Kunjungan bareng: pet ikut berkunjung & bermain dengan pet teman. together = aktifkan; maxLive = tamu yang tampil bersamaan di satu rumah (semua ruangan, selain tuan rumah); actsPerFriend = interaksi berhadiah per teman per hari (coins & xp untuk tamu, ceria untuk pet tamu, hostCeria untuk pet tuan rumah); freeChat = boleh mengetik bebas (disaring daftar kata terlarang, tautan & nomor ditolak), chatMax = panjang pesan, phrases = frasa siap pakai (satu baris satu frasa); coopPerDay/coopCoins/coopXp = hadiah Masak bareng, Lempar bola, Congklak & Catur (menang penuh, kalah 40%, seri 60%) & Ular Tangga Kampung (peringkat 100/60/40/20%; pemain yang bertahan dapat hadiah bila permainan selesai normal atau ia sudah melempar paling tidak 6 kali); photoPerDay = foto bareng per hari. facility = Fasilitas rumah teman: tamu memakai perabot, jendela & lukisan di rumah teman seperti di rumah sendiri (efek, XP, koin & hadiah untuk pet tamu; cooldown & batas harian aktivitas sama dengan di rumah; satu pet per perabot untuk tidur/duduk/berendam/gowes; tidur sampai segar, mandi gosok & nampan makan tetap di rumah sendiri). Butuh together aktif & tuan rumah mengizinkan (Pengaturan › Teman boleh memakai perabot di rumahku). on = aktifkan; hostCoins = tip koin untuk tuan rumah per pemakaian (0–100), hostMaxPerDay = batas tip per tuan rumah per hari (0–1000).',
  catur: 'Catur Kilat (main bareng 2 pemain, rumah & Pos Ronda alun-alun). baseMs = waktu awal tiap pemain (ms, 300000 = 5 menit), incMs = tambahan per langkah (ms), firstMoveMs = batas langkah pertama tiap pihak (lewat = permainan batal tanpa hadiah), idleMs = batas diam satu langkah (lewat = kalah waktu), idleWarnMs = peringatan diam, maxMs = batas lama permainan (lewat = remis), minPlies = paruh langkah minimal supaya ada hadiah (kurang = tanpa hadiah & tanpa jatah), drawOfferFromPly = tawar remis boleh mulai paruh langkah ke-, drawOffers = tawaran remis per pemain, promoAutoMs = pilihan promosi otomatis Menteri (ms), auto50 = remis otomatis setelah sekian paruh langkah tanpa makan / gerak pion (0 = mati).',
  jepret: 'Jepret & Bagikan ke Story: pemain memotret rumah, rumah teman, atau alun-alun (atau Foto bareng) lalu membagikannya sebagai gambar Story/Feed. Gambar dibuat di HP pemain (tanpa biaya server, tidak disimpan di server). shareEventsPerDay = batas catatan bagikan/simpan per pemain per hari (0–50) yang dihitung untuk tugas harian "Bagikan 1 foto"; tidak ada koin di luar hadiah tugas. Nyalakan/matikan di Fitur & login › jepret.',
  ajakAlun: 'Pet ngajak ke Alun-alun: saat pemain di rumahnya sendiri dan ada orang lain di alun-alun, pet sesekali mengajak lewat gelembung bicara dengan tombol Ayo! (langsung jalan ke alun-alun) dan Nanti. Alasan dipilih otomatis: kembang api ≤ 5 menit lagi, Lomba Mancing ≤ 3 menit lagi, arak-arakan ≤ 2 menit lagi, teman sedang di sana, lalu keramaian. firstSec = jeda pertama setelah masuk rumah (detik, 5–600), gapMin = jeda antar ajakan (menit, 1–240), perDay = ajakan per hari (0–20), minPeople = paling sedikit orang lain di alun-alun (1–20), ramaiFrom = mulai sekian orang dipakai kalimat "ramai" (2–50). Pemain yang menekan Nanti 2 kali berturut-turut tidak diajak lagi hari itu; tidak mengajak bila baru pulang dari alun-alun (< 10 menit). lines = kalimat per alasan (satu baris satu kalimat, dipilih acak): {teman} = nama pet teman, {jumlah} = jumlah orang, {menit} = menit sampai acara, {pet} = nama pet pemain. Nyalakan/matikan di Fitur & login › ajakAlun.',
  kerja: 'Kerja Sambilan: pet kerja paruh waktu di tempat kampung (Papan Lowongan di peta) lalu pulang membawa gaji, XP, kadang barang bonus, dan cerita lucu. on = buka/tutup (pet yang sedang kerja tetap pulang & gajinya tetap bisa diambil). minutes = 3 pilihan lama kerja dalam MENIT (bawaan 60, 180, 480; perkecil untuk uji), pay & xp = gaji koin & XP Magang untuk tiap pilihan, energi/kenyang = kebutuhan yang berkurang saat pulang, bersih = ikut berkurang khusus tempat kotor (jobs › kotor: kebun & kolam). Selama kerja kebutuhan pet tidak turun dan pet tidak bisa sakit karena dibiarkan; biayanya dikenakan sekali saat pulang. Syarat mulai: energi ≥ minEnergi, kenyang ≥ minKenyang, tidak sakit, tidak tidur, level ≥ jobs › minLevel. maxHoursPerDay = batas jam kerja per hari (shift selesai dihitung penuh, yang dipanggil pulang dihitung lama kerjanya). rankAt = shift selesai per tempat untuk naik ke Karyawan / Senior / Kepala; rankBonusPct = tambahan gaji per pangkat di atas Magang (%). Saat jadi Karyawan pet dapat seragam tempat itu (tidak dijual di toko). Dipanggil pulang: gaji sebanding lama kerja (termasuk bonus pangkat), tanpa bonus barang, tidak dihitung untuk pangkat. ronda = Ronda malam di Pos Ronda: hanya bisa mulai pukul fromHour–toHour jam setempat pemain, lama tetap (minutes), gaji, XP & biaya sendiri. jobs › bonusPct = peluang barang bonus (%), bonusItems = ID item yang mungkin didapat (dipilih acak). stories = cerita pulang kerja per tempat (satu baris satu cerita, {pet} = nama pet).',
  sahabat: 'Sahabat Mungil: hewan kecil yang menemani pet ke rumah, rumah teman, peta & alun-alun (Pondok Sahabat di peta). on = buka/tutup Pondok Sahabat & kegiatan sahabat (sahabat yang sudah dimiliki tetap tampil). Keakraban naik lewat points › makan (Camilan Sahabat, dihitung sekali sehari per sahabat), points › main (ketuk sahabat, dihitung mainPerDay kali sehari per sahabat), dan points › jalan (pergi bareng sahabat aktif: berkunjung ke rumah teman, ke alun-alun, jalan di peta — masing-masing sekali sehari). akrabAt & sejatiAt = keakraban untuk naik ke Akrab (punya trik, duduk di kepala pet saat pet duduk/tidur; sahabat besar Edisi Natal tidak naik ke kepala: Beruang Es jadi bantal saat pet tidur, Rusa Kutup berdiri di samping pet yang duduk/tidur) & Sahabat Sejati (kalung emas, tampil di kartu profil); bawaan ±3 hari & ±2 minggu main teratur. Sahabat tidak pernah sakit, kabur, atau mati: yang dibiarkan hanya tidak naik keakrabannya. kuraPct = peluang (%) kura-kura ikut tersangkut saat dapat ikan di Kolam Pancing (sekali seumur akun). kunang = jam kunang-kunang muncul di halaman (jam setempat pemain, boleh melewati tengah malam). Burung pipit datang sendiri ke Tempat Minum Burung / Sangkar Burung yang dipasang di Halaman. maxResting = sahabat istirahat yang tampil di rumah sekaligus (dekat rumahnya: Kurungan Ayam, Sangkar Burung, Kolam Ikan, ...). Oleh-oleh harian: sahabat aktif membawa satu temuan sekali sehari; gifts = daftar per jenis (satu baris satu id item; "koin" = koin acak giftCoins [min, maks]; baris yang sama boleh diulang supaya lebih sering). Harga Umang-umang, Anak Bebek, Kelinci Mini, Hamster & Landak Mini serta Camilan Sahabat diatur di Item & harga (jenis Sahabat / Camilan Sahabat). Edisi Natal (Beruang Es & Rusa Kutup, 25 Mutiara, Toko Mutiara tab Edisi Spesial & Pondok Sahabat): masa jualnya = Item & harga › Mulai dijual / Berhenti dijual pada item sahabat-beruang & sahabat-rusa (bawaan sampai 6 Januari 2027 23.59 WIB). Sesudahnya keduanya hilang dari toko & dari Album pemain yang belum punya; yang sudah punya tetap menyimpannya selamanya. Oleh-oleh keduanya ada di gifts › beruang & rusa.',
  kuis: 'Cerdas Cermat Kampung (kartu Kuis di Balai Main, bersama Pak Kancil). on = buka/tutup semua mode kuis (Kuis Harian, Cerdas Cermat Bareng, Tantang Teman). KUIS HARIAN: dailyCount = jumlah soal per hari (1–30); levelMix = perbandingan soal mudah, sedang, sulit (bawaan 4/4/2; bila bank tipis, kekurangan diisi level lain); soal yang pemain lihat dalam seenDays hari terakhir dihindari bila masih ada soal lain; set soal tetap sepanjang hari WIB (muat ulang tidak mengacak lagi). timerSec = waktu per soal dalam detik (urutkan & cocokkan dapat 2×; juga dipakai Bareng & Tantang); graceSec = toleransi jaringan: jawaban yang tiba lebih dari timerSec + graceSec sejak soal dikirim dihitung waktu habis (salah). energi = energi pet sekali saat mulai Kuis Harian & Tantang Teman (pet tidak boleh sedang tidur, sakit, atau kerja, sama seperti mini-game lain). HADIAH: coins & xp per jawaban benar; perfectCoins & perfectXp bila semua soal hari itu benar; streak3Coins = bonus saat beruntun 3 hari (dan tiap hari ke-10, 17, ...), streak7Coins & streak7Pearls = bonus tiap kelipatan 7 hari beruntun (beruntun = hari berturut-turut menyelesaikan Kuis Harian). dailyCoinCap = batas koin dari Kuis Harian per hari (per jawaban + bonus; Mutiara tidak termasuk). Pengali koin event ikut berlaku. PAPAN PERINGKAT mingguan (Senin–Minggu WIB, hanya pemain & temannya): points = poin per jawaban benar untuk soal mudah, sedang, sulit; fastBonus = poin tambahan bila menjawab benar di paruh pertama waktu. CERDAS CERMAT BARENG (2–4 pemain, rumah teman & Panggung alun-alun): barengCount = jumlah soal (hanya tipe sekali ketuk); yang pertama benar dapat 3 poin (lonceng), benar lainnya 2, salah 0; barengRevealSec = lama jawaban & penjelasan tampil sebelum soal berikutnya. Hadiah memakai aturan & jatah main bareng (Kunjungan bareng › coop, peringkat 100/60/40/20%); pemain yang menjawab kurang dari 3 soal tanpa hadiah. TANTANG TEMAN: tantangCount = jumlah soal (teman memainkan soal yang SAMA dengan waktu yang sama; lebih banyak benar menang, seri dipecah total waktu menjawab); tantangPerDay = batas main tantangan per pemain per hari; tantangExpireHours = tantangan batal otomatis bila teman belum main. Hadiah koin & XP tantangan memakai pengaturan Duel teman (menang/kalah/seri), dibayar setelah keduanya main. reportsPerDay = batas "Laporkan soal" per pemain per hari. badgeAt = jawaban benar per kategori untuk lencana Si Pintar <Kategori> (mengubahnya ikut mengubah target 8 lencana itu). Soal, statistik, tanda otomatis (benar < 25 % setelah ≥ 30 jawaban, atau ≥ 3 laporan terbuka) & laporan pemain diatur di menu Kuis.',
  kado: 'Kado di Bawah Pohon (event Natal). on = buka/tutup fitur (kado yang sudah ditaruh tetap bisa dibuka). Semua waktu WIB dengan format YYYY-MM-DD HH:MM. Saat berkunjung ke rumah teman antara from dan until, pemain bisa menaruh satu barang dari tasnya sebagai kado terbungkus (dihitung sebagai "Kirim hadiah" untuk poin event & tugas). Penerima melihat tumpukan kado (jumlah & pengirim) di bawah pohon cemara di halaman rumahnya, tetapi baru bisa membukanya mulai openAt. perPair = kado per pengirim untuk teman yang sama (per musim, musim = tahun dari from); perDay = kado per pengirim per hari. Kado dari musim lalu yang belum dibuka selalu bisa dibuka.',
  kalender: 'Kalender Kado: kotak hadiah harian di kartu panel Event. on = buka/tutup; start = tanggal kotak pertama (WIB, YYYY-MM-DD); jumlah kotak = jumlah baris rewards (1–31, bawaan 12 = 20–31 Desember). Pemain hanya bisa membuka kotak hari ini (WIB); kotak hari yang terlewat tetap tertutup, sekali buka per pemain per hari. rewards = koin, XP, dan Mutiara tiap kotak (baris #1 = hari pertama). items = barang tambahan, satu baris satu barang dengan format "hari id-item jumlah", mis. "7 toples-nastar 2". Pengali koin event tidak berlaku.',
  hitungMundur: 'Hitung Mundur Tahun Baru di alun-alun. on = buka/tutup; at = detik pergantian tahun (WIB, YYYY-MM-DD HH:MM). Layar hitung mundur tampil bagi semua yang ada di alun-alun mulai beforeMin menit sebelum at, lalu pesta kembang api besar sampai afterMin menit sesudahnya. Pemain yang benar-benar hadir di alun-alun saat at (dicek server dari kehadiran, bukan dari HP) tercatat sebagai saksi: dapat lencana Saksi Kembang Api (lencana dengan peristiwa saksi_kembangapi dan filter tahun = tahun) dan ceria untuk pet. tahun = tahun yang disambut, tampil di layar & dipakai untuk lencana; ganti bersama at untuk tahun berikutnya (buat lencana baru di menu Tugas dengan filter tahun yang sama).',
  kedai: KEDAI_HELP,
  pesanan: PESANAN_HELP,
  bareng: 'Main bareng: longMult = pengali koin & XP untuk game panjang (Catur, Ludo) di atas hadiah main bareng biasa (Kunjungan bareng › coopCoins / coopXp). Jatah harian tetap sama.',
  account: 'Akun tamu & pindah perangkat. transferCodes = izinkan kode pindah perangkat (sekali pakai, berlaku transferMinutes menit). Ajakan "Simpan progres" untuk pemain tamu muncul setelah nudgeDays hari, atau saat pet mencapai Lv nudgeLevel, punya teman pertama, atau menang duel; bila ditunda muncul lagi setelah nudgeSnoozeDays hari.',
  duel: 'Duel dengan teman (Balap Bakiak, Gasing, Tangkap Layangan): main bareng langsung bila keduanya online, atau tantangan melawan bayangan. Hadiah koin dari sistem (tanpa taruhan) dibayar setelah kedua pemain main; perDay = batas duel per pemain per hari; tantangan yang belum selesai batal otomatis setelah expireHours jam (bawaan 6), dan yang menantang bisa membatalkannya sendiri selama temannya belum main.',
  sleep: 'Tidur dengan lampu mati: energi naik per jam, kebutuhan lain turun lebih lambat (pengali), batas energi untuk bisa tidur, dan lama tidur minimal untuk dihitung lencana (menit).',
  health: 'Sakit ringan: pet sakit bila sejumlah kebutuhan (lowCount) di bawah ambang selama beberapa jam. Disembuhkan dengan makanan bertanda "menyembuhkan" (jamu). Pet tidak pernah mati.',
  weight: 'Berat badan: kelebihan kenyang × pengali menambah berat, turun sendiri per hari dan lewat olahraga (efek "berat" di Aktivitas). Mulai tampak gembul di angka chubbyAt.',
  crumbs: 'Remah & bulu rontok di lantai: muncul tiap beberapa menit sampai batas, disapu untuk koin (batas harian = jumlah remah berhadiah).',
  speech: 'Celetukan pet per suasana hati (satu baris satu kalimat). {pet} = nama pet, {nama} = nama pemain. everySec = jeda rata-rata antar celetukan (detik). Musiman: natal (selama event berdekorasi Natal), jelangtahun (event Kembang api, sebelum hitungMundur.at), tahunbaru (sesudahnya); diselipkan kira-kira 2 dari 5 celetukan saat pet senang / biasa / dielus.',
  house: 'Rumah: maxRooms = jumlah maksimal ruangan per pemain, termasuk kamar awal (bawaan 18: kamar + 10 ruangan koin Toko Bangunan + 7 ruangan Toko Mutiara, jadi semua jenis ruangan bisa dimiliki). Jenis ruangan, harga, dan ukurannya diatur sebagai item jenis Ruangan; ruangan boleh membawa barang bonus (Item › Ruangan › Barang bonus) yang masuk Tas sekali saat ruangan dibeli. Perluas ruangan: tiap pembelian menambah expandStep petak per sisi sampai maxSize (maks 14); harga koin per perluasan ke-1, ke-2, dst. di expandCoins (yang terakhir dipakai untuk seterusnya). Batas barang per ruangan ikut membesar sebanding luasnya.',
  notify: 'Waktu notifikasi otomatis: ambang kebutuhan pet & jeda jam, jam pengingat hadiah harian (WIB), jeda notifikasi kunjungan (menit). Nyala/mati dan teks tiap notifikasi diatur di Pusat notifikasi.',
  games: 'Mini-game Balai Main. Panen Buah & Tangkap Layangan: hadiah = skor × koin per poin (maks maxCoins). Ingat Jajanan: koin untuk 1–3 bintang. Balap Bakiak: koin per langkah. Gasing: koin per detik berputar. Panjat Pinang (hanya saat event berdekorasi bendera): koin untuk tiap seperempat tiang.',
  quests: 'Jumlah tugas harian yang diberikan ke tiap pemain per hari (dipilih acak dari tugas harian yang aktif).',
  starter: 'Barang awal pemain baru: isi tas, susunan ruangan, dinding, dan lantai (pakai ID item).',
  features: 'Nyalakan atau matikan fitur dan metode login.',
};

export function mergeSettings(base: any, over: any): any {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) return over ?? base;
  const out: any = { ...base };
  if (over && typeof over === 'object') {
    for (const k of Object.keys(over)) {
      out[k] = k in base ? mergeSettings(base[k], over[k]) : over[k];
    }
  }
  return out;
}
