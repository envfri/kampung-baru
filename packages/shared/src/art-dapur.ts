// Gambar paket konten 32 "Dapur & Kedai-ku": ikon 22 masakan & 6 bahan dasar, gerobak / kedai di pekarangan (3 tahap).
// (Kerangka: diisi oleh paket kontennya. Kunci ikon ada di DAPUR_ICON_KEYS; gerobakSVG dipakai panel Kedai.)

/** kunci ikon yang harus tersedia (didaftarkan lewat registerArt): bahan dasar & masakan */
export const DAPUR_ICON_KEYS = {
  bahan: ['dpberas', 'dptelur', 'dptepung', 'dpsantan', 'dpgulaaren', 'dpbumbu'],
  masakan: [
    'dptumiskangkung', 'dpjagungrebus', 'dpdadartomat', 'dpesstroberi', 'dpikangoreng',
    'dpbakwansayur', 'dpnasigoreng', 'dpsayurasem', 'dppepesikan', 'dptehmelati',
    'dpterongbalado', 'dpgetuk', 'dpikanbakar',
    'dpkolaklabu', 'dplodeh', 'dppindangikan', 'dpessemangka',
    'dpwajik', 'dpesnanas', 'dpikanistimewa', 'dpsirupmawar', 'dptumpengkampung',
  ],
} as const;

/** gerobak / kedai untuk panel & kartu (SVG utuh). tahap 1 = gerobak dorong, 2 = gerobak beratap, 3 = kedai kecil */
export function gerobakSVG(_tahap: number, _o: { stok?: number; night?: boolean } = {}): string {
  return '<svg viewBox="0 0 120 100" aria-hidden="true"></svg>';
}
