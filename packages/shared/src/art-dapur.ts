// Gambar paket konten 32 "Dapur & Kedai-ku": ikon 22 masakan & 6 bahan dasar, gerobak / kedai di pekarangan (3 tahap).
// Orisinal: garis INK, isian datar, seperti gambar lain di kampung. Ikon 64×52 (kartu toko, Tas, baki makan):
// tiap masakan punya siluet & warna sendiri supaya tetap terbaca di 44–64 px (lima minuman = lima bentuk gelas;
// lima masakan ikan = piring putih / bungkus daun / alas daun + sambal / kuali tanah liat / pinggan emas berkilau).
// Gerobak digambar isometrik dari satu fungsi (kedaiDraw) untuk pekarangan (YARD_EXTRA.kedai) & panel (gerobakSVG).
// Uap memakai kelas kb-asap dan pendar lampu kb-kelip (CSS game, diam bila Kurangi animasi): gambar dasarnya sudah utuh.
import { INK, P, shade, registerArt, ISO_KIT, YARD_EXTRA, type IconDef, type IsoCtx } from './art';

const { C3 } = ISO_KIT;
const f1 = (v: number) => Math.round(v * 10) / 10;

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

/* ------------------------------------------------------------------ */
/* Bantuan ikon (64×52)                                                 */
/* ------------------------------------------------------------------ */

const ink = (w = 2.2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const GREEN = '#4FA35A';
const CHILI = '#E0452F';
const piring = (cy = 42, rx = 26, ry = 7.4) => `<ellipse cx="32" cy="${cy}" rx="${rx}" ry="${ry}" fill="#FFFFFF" ${ink(2.4)}/>`;
/** uap diam di atas masakan berkuah */
const kepul = (xs: number[], y: number) => `<path d="${xs.map((x) => `M${x} ${y}q2.4 -3.2 0 -6.2t0 -5.4`).join('')}" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" opacity=".34"/>`;
/** garis bertepi tinta (batang kangkung, sedotan, kacang panjang) */
const batang = (d: string, col: string, w = 2.6) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${f1(w + 2)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** gumpalan berlekuk (bakwan, nasi, sambal, urap): n tonjolan di sekeliling elips */
function gumpal(cx: number, cy: number, rx: number, ry: number, n = 9, ph = 0, amp = 0.16) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 + ph, m = a - Math.PI / n, k = 1 + amp * Math.sin(i * 2.4 + ph * 3);
    const px = cx + Math.cos(a) * rx * (1 - amp * 0.6), py = cy + Math.sin(a) * ry * (1 - amp * 0.6);
    d += i ? `Q${f1(cx + Math.cos(m) * rx * (1 + amp) * k)} ${f1(cy + Math.sin(m) * ry * (1 + amp) * k)} ${f1(px)} ${f1(py)}` : `M${f1(px)} ${f1(py)}`;
  }
  return d + 'Z';
}
/** badan ikan matang, kepala di (0,0) menghadap kiri, panjang L, setengah tinggi H */
const ikanD = (L: number, H: number) =>
  `M0 0C${f1(L * 0.1)} ${f1(-H * 1.05)} ${f1(L * 0.5)} ${f1(-H * 1.2)} ${f1(L * 0.76)} ${f1(-H * 0.24)}L${L} ${f1(-H * 0.95)}L${f1(L * 0.92)} 0L${L} ${f1(H * 0.95)}L${f1(L * 0.76)} ${f1(H * 0.24)}C${f1(L * 0.5)} ${f1(H * 1.2)} ${f1(L * 0.1)} ${f1(H * 1.05)} 0 0Z`;
/** alas daun pisang: lembar bersudut dengan tulang daun */
const daunAlas = (col: string, d = 'M3 37L13 24H55L61 35L50 48H9Z', rib = 'M8 42.6L58 29.4') =>
  `<path d="${d}" fill="${col}" ${ink(2.3)}/><path d="${rib}" fill="none" stroke="${shade(col, 0.32)}" stroke-width="1.6" stroke-linecap="round"/>`;
/** bintik-bintik kecil sewarna (biji cabai, remah, butir nasi) */
const bintik = (pts: number[][], col: string, r = 1.2) => `<g fill="${col}">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
/** kubus es di dalam gelas */
const es = (pts: number[][]) => pts.map(([x, y, r]) => `<rect x="${f1(x - 3.6)}" y="${f1(y - 3.6)}" width="7.2" height="7.2" rx="1.8" transform="rotate(${r} ${x} ${y})" fill="#FFFFFF" opacity=".72"/>`).join('');
/** bintang kilau empat sudut (masakan istimewa) */
const kilau = (x: number, y: number, r: number) =>
  `<path d="M${x} ${y - r}L${f1(x + r * 0.3)} ${f1(y - r * 0.3)}L${x + r} ${y}L${f1(x + r * 0.3)} ${f1(y + r * 0.3)}L${x} ${y + r}L${f1(x - r * 0.3)} ${f1(y + r * 0.3)}L${x - r} ${y}L${f1(x - r * 0.3)} ${f1(y - r * 0.3)}Z" fill="#F2C94C" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`;

/* ------------------------------------------------------------------ */
/* Bahan dasar (Pasar)                                                  */
/* ------------------------------------------------------------------ */

const BAHAN: Record<string, IconDef> = {
  dpberas: {
    label: 'Beras', kinds: ['material'], colors: { main: '#E0C79B', accent: '#B8863B' },
    draw: (c) => {
      // tumpahan beras, karung goni terbuka, gunungan beras di mulut karung
      let o = `<path d="M39 48Q45 38 54 42Q60 43 62 48Z" fill="#FFFDF7" ${ink(1.9)}/>`;
      o += `<path d="M13 45Q8 31 15 22H45Q52 31 47 45Q30 50.5 13 45Z" fill="${c.main}" ${ink(2.4)}/>`;
      o += `<path d="M18 29q-3 8 0 14M42 29q3 8 0 14" fill="none" stroke="${shade(c.main, -0.2)}" stroke-width="1.5" stroke-linecap="round"/>`;
      // lambang bulir padi di badan karung
      o += `<path d="M29.5 44Q28.5 37 32.5 31" fill="none" stroke="${c.accent}" stroke-width="1.7" stroke-linecap="round"/>`;
      o += [[33, 31, 40], [29.6, 33.6, -40], [34.4, 35, 40], [28.8, 37.6, -40], [33.6, 39, 40]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="2.7" ry="1.4" transform="rotate(${r} ${x} ${y})" fill="${c.accent}"/>`).join('');
      o += `<path d="M17 22Q20 8 30 8Q40 8 43 22Z" fill="#FFFDF7" ${ink(2.2)}/>`;
      o += `<path d="M24 14l2.6 -1M31 12l2.6 .6M36 16.5l2.4 -1M27 18.5l2.6 .4M33.5 18l2.2 -.8" fill="none" stroke="#D6CAB2" stroke-width="1.5" stroke-linecap="round"/>`;
      // bibir karung tergulung
      o += `<path d="M13 23.5Q12 18.5 17 18.5H43Q48 18.5 47 23.5Q46.6 27.5 43 27.5H17Q13.4 27.5 13 23.5Z" fill="${shade(c.main, 0.25)}" ${ink(2.2)}/>`;
      o += `<path d="M20 21v4M26 20.6v4.6M32 20.6v4.6M38 20.6v4.6" fill="none" stroke="${shade(c.main, -0.12)}" stroke-width="1.3" stroke-linecap="round"/>`;
      // butir yang tercecer
      o += [[50, 39.5, 20], [56, 41, -30], [45, 43.5, 50], [58.5, 45, 10], [52, 45, -20]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="2" ry="1.1" transform="rotate(${r} ${x} ${y})" fill="#FFFDF7" stroke="${INK}" stroke-width=".9"/>`).join('');
      return o;
    },
  },
  dptelur: {
    label: 'Telur', kinds: ['material'], colors: { main: '#C99754', accent: '#F7E5C8' },
    draw: (c) => {
      // pegangan keranjang, telur, badan anyaman
      let o = `<path d="M13 27Q32 -9 51 27" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/><path d="M13 27Q32 -9 51 27" fill="none" stroke="${shade(c.main, -0.08)}" stroke-width="3" stroke-linecap="round"/>`;
      o += [[19.5, 24, -14, 0], [44.5, 24, 14, -0.13], [32, 20.5, 0, 0], [25.5, 27, -6, -0.13], [38.5, 27, 8, 0]].map(([x, y, r, sh]) =>
        `<ellipse cx="${x}" cy="${y}" rx="6.8" ry="8.6" transform="rotate(${r} ${x} ${y})" fill="${sh ? shade(c.accent, sh) : c.accent}" ${ink(2)}/><ellipse cx="${x - 2.2}" cy="${y - 4}" rx="1.6" ry="2.4" transform="rotate(${r + 20} ${x - 2.2} ${y - 4})" fill="#FFFFFF" opacity=".7"/>`).join('');
      o += `<path d="M8.5 28.5Q10 47.5 32 47.5Q54 47.5 55.5 28.5Z" fill="${c.main}" ${ink(2.4)}/>`;
      o += `<path d="M11.5 35.5Q32 41.5 52.5 35.5M15 41.5Q32 46.5 49 41.5" fill="none" stroke="${shade(c.main, -0.28)}" stroke-width="1.5"/>`;
      o += `<path d="M17 32l1.2 12M24.5 33l.8 13M32 33.5v13M39.5 33l-.8 13M47 32l-1.2 12" fill="none" stroke="${shade(c.main, -0.28)}" stroke-width="1.3"/>`;
      o += `<path d="M7.5 26.5Q32 33.5 56.5 26.5L56 30.6Q32 37.6 8 30.6Z" fill="${shade(c.main, 0.22)}" ${ink(2)}/>`;
      return o;
    },
  },
  dptepung: {
    label: 'Tepung terigu', kinds: ['material'], colors: { main: '#F6EEDC', accent: '#3F7FBF' },
    draw: (c) => {
      let o = `<path d="M42 48Q48 38 57 48Z" fill="#FFFFFF" ${ink(1.9)}/>` + bintik([[58.5, 43.5], [61, 46.5], [39, 45.5]], '#FFFFFF', 1.3);
      o += `<path d="M17 14H45L47 47H15Z" fill="${c.main}"/><path d="M39.5 14H45L47 47H41Z" fill="${shade(c.main, -0.09)}"/>`;
      o += `<path d="M16.3 25H45.7L46.5 40H15.5Z" fill="${c.accent}"/>`;
      // lambang bulir gandum (tanpa tulisan merek)
      o += `<ellipse cx="30.5" cy="32.5" rx="8.2" ry="9.6" fill="#FFFDF7" stroke="${INK}" stroke-width="1.5"/>`;
      o += `<path d="M30.5 40.5V28" fill="none" stroke="#B8863B" stroke-width="1.5" stroke-linecap="round"/>`;
      o += [[28, 36.6, -28], [33, 36.6, 28], [28, 32.6, -28], [33, 32.6, 28], [28.3, 28.8, -24], [32.7, 28.8, 24], [30.5, 25.6, 0]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="1.7" ry="2.7" transform="rotate(${r} ${x} ${y})" fill="#E9B23A" stroke="${INK}" stroke-width=".8"/>`).join('');
      o += `<path d="M17 14H45L47 47H15Z" fill="none" ${ink(2.4)}/>`;
      o += `<path d="M17 14L20.5 6.5H41.5L45 14Z" fill="${shade(c.main, -0.07)}" ${ink(2.2)}/><path d="M19.6 10.4H42.4" fill="none" stroke="${INK}" stroke-width="1.4" opacity=".55"/>`;
      o += `<path d="M24 7v3M29 7v3M34 7v3M39 7v3" fill="none" stroke="${INK}" stroke-width="1.1" opacity=".45"/>`;
      return o;
    },
  },
  dpsantan: {
    label: 'Santan', kinds: ['material'], colors: { main: '#8A5A36', accent: '#8EC5D6' },
    draw: (c) => {
      // teko kecil berisi santan (belakang kanan), belahan kelapa (depan kiri)
      let o = `<path d="M54 24.5Q60.6 25 60 31.5Q59.4 37.6 54.6 38" fill="none" stroke="${INK}" stroke-width="5.2" stroke-linecap="round"/><path d="M54 24.5Q60.6 25 60 31.5Q59.4 37.6 54.6 38" fill="none" stroke="${c.accent}" stroke-width="2.3" stroke-linecap="round"/>`;
      o += `<path d="M37 19.5L32 15.5Q32.6 21 37 24.5V42Q37 47.5 42 47.5H50Q55 47.5 55 42V19.5Z" fill="${c.accent}" ${ink(2.4)}/>`;
      o += `<path d="M38.4 33H53.6M38.4 37.5H53.6" fill="none" stroke="#FFFFFF" stroke-width="1.8" opacity=".85"/><path d="M40.5 25v5" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>`;
      o += `<ellipse cx="46" cy="19.5" rx="9" ry="3.5" fill="#FFFDF7" ${ink(2)}/><path d="M41 19.4q5 -1.8 10 0" fill="none" stroke="#E6DDC9" stroke-width="1.2" stroke-linecap="round"/>`;
      o += `<path d="M31.6 19.6q-2.4 4.2 0 6.2q2.4 -2 0 -6.2Z" fill="#FFFDF7" ${ink(1.3)}/>`;
      o += `<g transform="rotate(-16 19 34)"><ellipse cx="19" cy="34" rx="16" ry="13" fill="${c.main}" ${ink(2.4)}/>`;
      o += `<path d="M6 39.5q2.4 5 7 7.4M10.5 43.5l-1.6 3.6M16 46l-.8 3.4M22.5 47v3" fill="none" stroke="${shade(c.main, -0.3)}" stroke-width="1.4" stroke-linecap="round"/>`;
      o += `<ellipse cx="19.6" cy="32" rx="12.8" ry="9.6" fill="#FFFDF7" ${ink(1.9)}/><ellipse cx="20" cy="31.4" rx="8.6" ry="5.9" fill="#EDE5D3" stroke="#D2C7B0" stroke-width="1.2"/>`;
      o += `<path d="M14.4 30q3 -3 6.6 -2.6" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round"/></g>`;
      return o;
    },
  },
  dpgulaaren: {
    label: 'Gula aren', kinds: ['material'], colors: { main: '#A9662E', accent: '#B9C47A' },
    draw: (c) => {
      // daun pembungkus, gula cetak tabung di atasnya, gula batok di depan
      let o = `<path d="M2 41Q12 29 33 32Q43 35 45 42Q31 50.5 10 47Z" fill="${c.accent}" ${ink(2.1)}/><path d="M6 42.5Q22 37 42 41M14 40l-3 -4M22 38.6l-2 -4.6M30 38.4l-1 -4.4" fill="none" stroke="${shade(c.accent, -0.25)}" stroke-width="1.3" stroke-linecap="round"/>`;
      o += `<path d="M10 22V36Q10 41.5 23 41.5Q36 41.5 36 36V22Z" fill="${shade(c.main, -0.16)}" ${ink(2.4)}/>`;
      o += `<path d="M15 29v8M20 30v9M26 30v9M31 29v8" fill="none" stroke="${shade(c.main, -0.34)}" stroke-width="1.3" stroke-linecap="round"/>`;
      o += `<ellipse cx="23" cy="22" rx="13" ry="5.6" fill="${c.main}" ${ink(2.2)}/><path d="M15 21q6 -3.2 13 -1.4" fill="none" stroke="${shade(c.main, 0.34)}" stroke-width="1.7" stroke-linecap="round"/>`;
      o += `<path d="M34 46.5Q32.5 29.5 46 29.5Q59.5 29.5 58 46.5Q46 50.5 34 46.5Z" fill="${shade(c.main, 0.1)}" ${ink(2.4)}/>`;
      o += `<path d="M38.5 38Q40.5 33.5 46 33" fill="none" stroke="${shade(c.main, 0.42)}" stroke-width="2" stroke-linecap="round"/>`;
      o += `<path d="M37 45.5Q46 48 55 45.5" fill="none" stroke="${shade(c.main, -0.22)}" stroke-width="1.4" stroke-linecap="round"/>`;
      o += bintik([[49, 39], [53, 42], [44, 42]], shade(c.main, -0.22), 1);
      o += `<path d="M28.6 48.4l2.4 -2l1.8 2.2ZM24.5 46.6l1.6 -1.6l1.2 1.8Z" fill="${c.main}" ${ink(1.1)}/>`;
      return o;
    },
  },
  dpbumbu: {
    label: 'Bumbu dapur', kinds: ['material'], colors: { main: '#8C919B', accent: '#B24C7A' },
    draw: (c) => {
      // ulekan, cobek batu, bawang putih, cabai, bawang merah
      let o = `<rect x="42" y="13" width="20" height="8.4" rx="4.2" transform="rotate(-34 52 17)" fill="${shade(c.main, 0.12)}" ${ink(2.2)}/>`;
      o += `<path d="M5 33Q8 48.5 32 48.5Q56 48.5 59 33Z" fill="${c.main}" ${ink(2.4)}/>`;
      o += bintik([[14, 40], [22, 44], [41, 44.5], [50, 40.5], [32, 42]], shade(c.main, -0.2), 1.1);
      o += `<ellipse cx="32" cy="33" rx="27" ry="7.8" fill="${shade(c.main, 0.2)}" ${ink(2.2)}/><ellipse cx="32" cy="33.6" rx="21" ry="5.2" fill="${shade(c.main, -0.08)}"/>`;
      // cabai hijau & merah
      o += `<path d="M30 33Q40 30 46 20Q48.5 21.5 47.5 25Q43 34.5 32 36.5Q29 35.5 30 33Z" fill="#6DB04A" ${ink(1.9)}/>`;
      o += `<path d="M37 35Q48 35 57.5 25Q59.5 28 57 31.5Q49 40 38.5 38.5Q35.6 37 37 35Z" fill="${CHILI}" ${ink(1.9)}/><path d="M57.5 25l2.6 -3.2" fill="none" stroke="#3E8E4E" stroke-width="2.4" stroke-linecap="round"/><path d="M42 35.6q6 -1 10 -5" fill="none" stroke="#F58A6B" stroke-width="1.3" stroke-linecap="round"/>`;
      // bawang putih
      o += `<path d="M17 36C8.5 36 7.5 27 13 22.6Q16.4 19.8 17 13.5Q17.6 19.8 21 22.6C26.5 27 25.5 36 17 36Z" fill="#FFFDF7" ${ink(2)}/><path d="M17 34V22M13.2 32.4Q12 27.6 15 23.6M20.8 32.4Q22 27.6 19 23.6" fill="none" stroke="#CFC6B4" stroke-width="1.2" stroke-linecap="round"/>`;
      // bawang merah
      for (const [x, y, k] of [[27.5, 37.5, 1], [36, 39.5, 0.86]]) {
        o += `<g transform="translate(${x} ${y}) scale(${k})"><path d="M0 0C-7.2 0 -8 -7.4 -3.6 -11Q-0.8 -13.4 0 -18.5Q0.8 -13.4 3.6 -11C8 -7.4 7.2 0 0 0Z" fill="${c.accent}" ${ink(2)}/><path d="M-3.4 -3.6Q-4.4 -7 -2 -9.6" fill="none" stroke="${shade(c.accent, 0.45)}" stroke-width="1.4" stroke-linecap="round"/></g>`;
      }
      return o;
    },
  },
};

/* ------------------------------------------------------------------ */
/* Masakan                                                              */
/* ------------------------------------------------------------------ */

/** dua gorengan ikan kecil, ikan bakar, ikan istimewa: badan + sirip ekor lebih gelap + mata */
function ikanMatang(L: number, H: number, col: string, garis: string, sw = 2.2) {
  return `<path d="${ikanD(L, H)}" fill="${col}" ${ink(sw)}/>` +
    `<path d="M${f1(L * 0.76)} ${f1(-H * 0.24)}L${L} ${f1(-H * 0.95)}L${f1(L * 0.92)} 0L${L} ${f1(H * 0.95)}L${f1(L * 0.76)} ${f1(H * 0.24)}Z" fill="${shade(col, -0.2)}" ${ink(f1(sw - 0.4))}/>` +
    garis +
    `<path d="M${f1(L * 0.2)} ${f1(-H * 0.72)}Q${f1(L * 0.27)} 0 ${f1(L * 0.2)} ${f1(H * 0.72)}" fill="none" stroke="${shade(col, -0.32)}" stroke-width="1.3" stroke-linecap="round"/>` +
    `<circle cx="${f1(L * 0.11)}" cy="${f1(-H * 0.2)}" r="${f1(Math.max(1.3, H * 0.17))}" fill="#FFFDF7" stroke="${INK}" stroke-width=".9"/><circle cx="${f1(L * 0.11)}" cy="${f1(-H * 0.2)}" r=".7" fill="${INK}"/>`;
}

const MASAKAN: Record<string, IconDef> = {
  dptumiskangkung: {
    label: 'Tumis kangkung', kinds: ['food'], colors: { main: '#3F9A57', accent: CHILI },
    draw: (c) => {
      let o = piring();
      o += `<path d="M10 40Q6 31 15 27.5Q17 19 27 21Q33 13.5 42 19.5Q52 17.5 53.5 27.5Q59 33 54 40Q32 46.5 10 40Z" fill="${c.main}" ${ink(2.3)}/>`;
      o += `<path d="M21 24.5q7 -6 13 -.6q-6 5.6 -13 .6ZM38 22q7 -3.6 11 2.4q-7 3.4 -11 -2.4ZM13 33q4 -6 11 -3q-4 6 -11 3Z" fill="${shade(c.main, -0.2)}" ${ink(1.5)}/>`;
      o += `<path d="M23 24.4q5 -1.4 9 .2M40 22.8q4 0 7 1.4M15 32.6q4 -2 7 -2" fill="none" stroke="${shade(c.main, 0.3)}" stroke-width="1.1" stroke-linecap="round"/>`;
      // batang kangkung berongga
      o += batang('M14 38.5Q25 29 37 32.5', '#BFE39A') + batang('M27 40Q39 36.5 50.5 28.5', '#A9D886') + batang('M25 28.5Q35 31.5 46 38', '#BFE39A');
      // irisan cabai & bawang putih
      o += [[19.5, 35.5, -20], [33, 26.5, 20], [45, 32.5, -10], [38.5, 39.5, 30]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="3" ry="2.1" transform="rotate(${r} ${x} ${y})" fill="${c.accent}" stroke="${INK}" stroke-width="1.3"/><circle cx="${x}" cy="${y}" r=".8" fill="#FBD9C4"/>`).join('');
      o += `<path d="M28.5 35.5l2.4 -.8M49 36.5l2.2 .8M30.5 22.6l2 .8" fill="none" stroke="#FFFDF7" stroke-width="2" stroke-linecap="round"/>`;
      return o;
    },
  },
  dpjagungrebus: {
    label: 'Jagung rebus', kinds: ['food'], colors: { main: '#F7D858', accent: GREEN },
    draw: (c) => {
      const tongkol = (x: number, y: number, w: number, rot: number) => {
        let o = `<g transform="rotate(${rot} ${x + w / 2} ${y + 7})">`;
        o += `<path d="M${x + 2} ${y + 3}L${x - 6} ${y + 4.6}L${x - 5.4} ${y + 9.6}L${x + 2} ${y + 11}Z" fill="#CFE2A0" ${ink(1.8)}/>`;
        o += `<rect x="${x}" y="${y}" width="${w}" height="14" rx="7" fill="${c.main}" ${ink(2.3)}/>`;
        o += `<path d="M${x + 4} ${y + 4.8}H${x + w - 4}M${x + 3} ${y + 9.4}H${x + w - 3}" fill="none" stroke="${shade(c.main, -0.24)}" stroke-width="1.2"/>`;
        let v = '';
        for (let k = x + 7; k < x + w - 4; k += 5.4) v += `M${f1(k)} ${y + 1.2}V${y + 12.8}`;
        o += `<path d="${v}" fill="none" stroke="${shade(c.main, -0.24)}" stroke-width="1.2"/>`;
        return o + `<path d="M${x + 6} ${y + 2.8}H${x + w - 8}" fill="none" stroke="#FFF6C4" stroke-width="1.5" stroke-linecap="round"/></g>`;
      };
      return kepul([23, 34, 45], 13) + daunAlas(c.accent) + tongkol(15, 17.5, 39, -8) + tongkol(12, 30, 41, 6);
    },
  },
  dpdadartomat: {
    label: 'Dadar tomat', kinds: ['food'], colors: { main: '#F5C74A', accent: CHILI },
    draw: (c) => {
      let o = piring();
      // telur dadar dilipat memanjang: lapis bawah mengintip di tepi, lapis atas dengan garis lipatan
      o += `<path d="M6.5 32Q8 19.5 27 17Q48.5 14.5 56.5 24.5Q60.5 30.5 55 35.5Q45 43 26 42Q8.5 41.5 6.5 32Z" fill="${shade(c.main, -0.13)}" ${ink(2.4)}/>`;
      o += `<path d="M7.6 30Q10 20.4 27 18.2Q47.6 15.8 55.4 24.6Q57.6 28.4 54 31.6Q43 37.4 26 36.6Q10 36.4 7.6 30Z" fill="${c.main}" stroke="${shade(c.main, -0.3)}" stroke-width="1.4" stroke-linejoin="round"/>`;
      o += `<path d="M14 25q8 -4.4 17 -4.6M38 20.4q8 0 13 3.6" fill="none" stroke="${shade(c.main, 0.55)}" stroke-width="1.7" stroke-linecap="round"/>`;
      o += `<ellipse cx="20" cy="30" rx="3.4" ry="1.7" transform="rotate(-10 20 30)" fill="${shade(c.main, -0.2)}" opacity=".7"/><ellipse cx="45" cy="27" rx="3" ry="1.5" transform="rotate(12 45 27)" fill="${shade(c.main, -0.2)}" opacity=".7"/>`;
      // irisan daun bawang
      o += `<path d="M27 27l2.4 .6M35 24.4l2.2 -.8M16 28l2 -1M49 30.6l-2 -.8M30 32.6l2.2 .2" fill="none" stroke="#3FA06A" stroke-width="2" stroke-linecap="round"/>`;
      // irisan tomat berjajar
      for (const [x, y, r] of [[25, 38.5, 6.2], [47.5, 37, 6], [36.5, 39.5, 6.8]]) {
        o += `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.accent}" ${ink(1.8)}/><circle cx="${x}" cy="${y}" r="${f1(r - 2.2)}" fill="#F58A6B"/>`;
        o += [0, 120, 240].map((a) => `<ellipse cx="${x}" cy="${f1(y - r * 0.42)}" rx="1.1" ry="1.7" transform="rotate(${a} ${x} ${y})" fill="#FCE3A3"/>`).join('');
      }
      return o;
    },
  },
  dpesstroberi: {
    label: 'Es stroberi segar', kinds: ['food'], colors: { main: '#F48FB1', accent: CHILI },
    draw: (c) => {
      // gelas lebar di atas, sedotan, stroberi di bibir gelas
      let o = `<path d="M18 11H44L40 48H22Z" fill="#FBF6F7"/>`;
      o += batang('M27.5 3.5L32.5 38', '#58A55C', 2.4);
      o += `<path d="M18.8 18.5H43.2L40 48H22Z" fill="${c.main}"/><path d="M18.8 18.5H43.2L42.7 23H19.3Z" fill="${shade(c.main, 0.4)}"/>`;
      o += es([[27, 28.5, -12], [35.5, 34, 14], [28.5, 40.5, 8]]);
      o += [[36, 26.5], [25, 35], [34.5, 43]].map(([x, y]) => `<path d="M${x} ${y}q2.6 -2.4 4.4 .4q-1.6 2.8 -4.4 -.4Z" fill="${c.accent}"/>`).join('');
      o += `<path d="M18 11H44L40 48H22Z" fill="none" ${ink(2.5)}/><path d="M22.6 15.5L24.6 41" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`;
      o += `<g transform="translate(46 13.5) rotate(22)"><path d="M0 10.5C-8 6 -9 -3.4 -5.6 -6.2Q0 -9 5.6 -6.2C9 -3.4 8 6 0 10.5Z" fill="${c.accent}" ${ink(2)}/><path d="M-5.6 -6.6L-2.2 -4.4L0 -9.6L2.2 -4.4L5.6 -6.6L3.4 -2.6H-3.4Z" fill="#3FA06A" ${ink(1.4)}/>` + bintik([[-2.6, 0], [2.6, -0.6], [0, 4.4], [-3.4, 3.6], [3.6, 3.4]], '#FCE3A3', 0.8) + `</g>`;
      return o;
    },
  },
  dpikangoreng: {
    label: 'Ikan goreng kriuk', kinds: ['food'], colors: { main: '#DDA046', accent: '#B7DD6A' },
    draw: (c) => {
      const garis = (L: number) => `<path d="M${f1(L * 0.34)} -4.6l2.6 8.6M${f1(L * 0.47)} -5.2l2.6 9.6M${f1(L * 0.6)} -4l2.2 7.6" fill="none" stroke="${shade(c.main, -0.34)}" stroke-width="1.6" stroke-linecap="round"/>` + bintik([[L * 0.3, 3.6], [L * 0.42, -3.4], [L * 0.56, 4], [L * 0.68, -1.6]].map(([x, y]) => [f1(x), y]), shade(c.main, 0.45), 0.9);
      let o = piring();
      o += `<path d="M44 17.5A7.5 7.5 0 0 1 58 22.5L46.5 26Z" fill="${c.accent}" ${ink(1.8)}/><path d="M47.5 20A5 5 0 0 1 55.5 22.4" fill="none" stroke="#F1F8D2" stroke-width="1.4" stroke-linecap="round"/>`;
      o += `<g transform="translate(7 25) rotate(-7)">${ikanMatang(39, 8.6, c.main, garis(39))}</g>`;
      o += `<g transform="translate(57 37) rotate(5) scale(-1 1)">${ikanMatang(41, 8.6, shade(c.main, -0.07), garis(41))}</g>`;
      o += bintik([[12, 41.5], [18, 44.5], [50, 43.5], [8, 37]], shade(c.main, 0.1), 1);
      return o;
    },
  },
  dpbakwansayur: {
    label: 'Bakwan sayur', kinds: ['food'], colors: { main: '#E2A545', accent: '#6DB04A' },
    draw: (c) => {
      const bakwan = (x: number, y: number, ph: number) => {
        let o = `<path d="${gumpal(x, y, 11.4, 8.8, 9, ph, 0.2)}" fill="${c.main}" ${ink(2.1)}/>`;
        o += `<path d="${gumpal(x - 1, y - 1.6, 6.4, 4.4, 6, ph + 1, 0.2)}" fill="${shade(c.main, 0.24)}"/>`;
        // serutan wortel & kol yang menyembul
        o += `<path d="M${x - 7} ${y + 1}l5 -3.4M${x + 2} ${y + 3.6}l5.4 -1.6" fill="none" stroke="#F0782B" stroke-width="2" stroke-linecap="round"/>`;
        o += `<path d="M${x - 1} ${y - 4.6}l5 1.6M${x - 5} ${y + 4.4}l4.4 .8" fill="none" stroke="#5DB36A" stroke-width="2" stroke-linecap="round"/>`;
        return o + bintik([[x + 5, y - 1.6], [x - 3.4, y - 0.4]], shade(c.main, -0.24), 0.9);
      };
      let o = piring() + bakwan(21, 25.5, 0.3) + bakwan(43, 25, 1.7) + bakwan(30, 35.5, 2.9);
      // cabai rawit hijau
      o += batang('M42 41Q50 45.5 58 38.5', c.accent, 3) + `<path d="M42 41l-3.4 -1.8" fill="none" stroke="#2F7D4F" stroke-width="2.2" stroke-linecap="round"/>`;
      return o;
    },
  },
  dpnasigoreng: {
    label: 'Nasi goreng kampung', kinds: ['food'], colors: { main: '#D9873B', accent: '#F2B632' },
    draw: (c) => {
      let o = piring();
      // irisan timun & kerupuk
      o += [[11.5, 35.5], [17, 39.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="6" ry="4.4" fill="#BFE39A" ${ink(1.6)}/><ellipse cx="${x}" cy="${y}" rx="3.6" ry="2.4" fill="#EAF6CF"/>`).join('');
      o += `<path d="${gumpal(52, 31.5, 7.6, 7, 7, 0.4, 0.14)}" fill="#FBEBC8" ${ink(1.8)}/>` + bintik([[50, 29.5], [54, 33], [51.5, 34.5], [55, 29]], '#E9D3A0', 0.9);
      o += `<path d="M14 40.5Q11 20 32 19Q53 20 50 40.5Q32 46.5 14 40.5Z" fill="${c.main}" ${ink(2.4)}/>`;
      o += `<path d="M18 33l2.4 -.8M24 38.5l2.4 .4M41 38.5l2.4 -.6M45 32.5l-2.2 .8M33 41l2.4 .2M20.5 27l2 -1M44 26.5l-2 -1" fill="none" stroke="${shade(c.main, 0.42)}" stroke-width="1.7" stroke-linecap="round"/>`;
      o += bintik([[22, 35], [38, 41], [46, 36], [28, 41.5]], '#5DB36A', 1.1) + bintik([[17.5, 37.5], [42.5, 34], [31, 38]], CHILI, 1.1);
      // telur mata sapi
      o += `<path d="M18.5 21Q16.5 13 25 12.5Q29 6.5 37 9.5Q46 8.5 46 16Q50.5 21.5 44 25Q39 29.5 31.5 26.5Q22.5 28.5 18.5 21Z" fill="#FFFDF7" ${ink(2)}/>`;
      o += `<ellipse cx="32.5" cy="17" rx="6.4" ry="5" fill="${c.accent}" ${ink(1.6)}/><path d="M29 15.4q2 -2 4.4 -1.6" fill="none" stroke="#FFF1B8" stroke-width="1.4" stroke-linecap="round"/>`;
      return o;
    },
  },
  dpsayurasem: {
    label: 'Sayur asem', kinds: ['food'], colors: { main: '#EDBE78', accent: '#3FA0A0' },
    draw: (c) => {
      let o = kepul([22, 32, 42], 12.5);
      o += `<ellipse cx="32" cy="22" rx="23" ry="8.4" fill="${c.main}" ${ink(2.2)}/>`;
      o += `<path d="M13 22q4 -2 8 0M40 17.6q4 -1.6 7 0" fill="none" stroke="${shade(c.main, 0.5)}" stroke-width="1.5" stroke-linecap="round"/>`;
      // daun melinjo, kacang panjang, cabai, kacang tanah
      o += `<path d="M12 22.6q4 -5.6 9.6 -2q-4 5 -9.6 2Z" fill="#3F9A57" ${ink(1.4)}/>`;
      o += batang('M27 16.4L38.5 15', '#5DB36A', 2.2) + batang('M29 28L42 28.6', '#6DBE63', 2.2);
      o += `<path d="M44 19.6q5 -3.6 8 -1q-3 3.6 -8 1Z" fill="${CHILI}" ${ink(1.4)}/>`;
      o += `<ellipse cx="33.5" cy="20.6" rx="2.6" ry="1.8" fill="#E7C08A" stroke="${INK}" stroke-width="1.1"/><ellipse cx="49" cy="24.6" rx="2.4" ry="1.7" fill="#E7C08A" stroke="${INK}" stroke-width="1.1"/>`;
      // potongan jagung (roda)
      for (const [x, y] of [[21.5, 23.5], [41, 23]]) {
        o += `<ellipse cx="${x}" cy="${y}" rx="6.6" ry="4.9" fill="#F7D858" ${ink(1.7)}/><ellipse cx="${x}" cy="${y}" rx="2.6" ry="1.9" fill="#FBF0B8" stroke="${shade('#F7D858', -0.25)}" stroke-width="1"/>`;
        o += [0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const r = (a * Math.PI) / 180; return `M${f1(x + Math.cos(r) * 3.4)} ${f1(y + Math.sin(r) * 2.5)}L${f1(x + Math.cos(r) * 5.6)} ${f1(y + Math.sin(r) * 4.1)}`; }).reduce((d, s) => d + s, `<path d="`) + `" fill="none" stroke="${shade('#F7D858', -0.25)}" stroke-width="1"/>`;
      }
      o += `<path d="M9 22A23 8.4 0 0 0 55 22Q53 47.5 32 47.5Q11 47.5 9 22Z" fill="#FFFDF7" ${ink(2.5)}/>`;
      o += `<path d="M10.6 31.5Q32 44 53.4 31.5" fill="none" stroke="${c.accent}" stroke-width="2.8"/><path d="M12 36Q32 47 52 36" fill="none" stroke="${c.accent}" stroke-width="1.2" opacity=".7"/>`;
      return o;
    },
  },
  dppepesikan: {
    label: 'Pepes ikan', kinds: ['food'], colors: { main: '#3F8F4F', accent: '#E9A23B' },
    draw: (c) => {
      // daun bagian dalam (terbuka), ikan berbumbu, daun yang masih terbungkus, lipatan terbuka, lidi penyemat
      let o = `<ellipse cx="32" cy="45" rx="27" ry="4.4" fill="${INK}" opacity=".12"/>`;
      o += `<path d="M3 31Q3 20 12 19H52Q61 20 61 31Q61 42 52 43H12Q3 42 3 31Z" fill="${shade(c.main, 0.55)}" ${ink(2.4)}/>`;
      o += `<path d="M30 7.5L55 6Q61 12.6 56.6 19.4L26.5 19.4Q23.5 12.6 30 7.5Z" fill="${shade(c.main, -0.14)}" ${ink(2.2)}/><path d="M33 9.4l1.6 8.4M40.5 9l1.4 8.8M48 8.6l1.2 9.2" fill="none" stroke="${shade(c.main, 0.22)}" stroke-width="1.2" stroke-linecap="round"/>`;
      o += `<g transform="translate(55.5 31) scale(-1 1)">${ikanMatang(38, 9.2, c.accent, `<path d="M13 -6l2 11M20.5 -6.6l2 12" fill="none" stroke="${shade(c.accent, -0.3)}" stroke-width="1.5" stroke-linecap="round"/>`, 2.1)}</g>`;
      // bumbu: irisan cabai & daun kemangi
      o += [[41.5, 27.5], [34.5, 34.5]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="2.8" ry="2" fill="${CHILI}" stroke="${INK}" stroke-width="1.2"/>`).join('');
      o += `<path d="M40 36.5q4.4 -3.2 7.6 .2q-4 3.2 -7.6 -.2Z" fill="#5DB36A" ${ink(1.3)}/>`;
      o += `<path d="M3 31Q3 20 12 19H27L31.5 43H12Q3 42 3 31Z" fill="${c.main}" ${ink(2.4)}/>`;
      o += `<path d="M9.6 22.6l3 17M15.6 21.2l3.4 19.6M21.6 21l3.6 20" fill="none" stroke="${shade(c.main, 0.24)}" stroke-width="1.2" stroke-linecap="round"/>`;
      o += batang('M5.6 22L9.4 41', '#E9D29A', 1.8) + batang('M57 23.5L59.2 39', '#E9D29A', 1.8);
      return o;
    },
  },
  dptehmelati: {
    label: 'Es teh melati', kinds: ['food'], colors: { main: '#C9772D', accent: '#FFFDF7' },
    draw: (c) => {
      // gelas tinggi lurus, teh, es batu, bunga melati di bibir gelas
      let o = `<path d="M21 9H45V43.5Q45 48 40.5 48H25.5Q21 48 21 43.5Z" fill="#F6F8F9"/>`;
      o += `<path d="M21 17H45V43.5Q45 48 40.5 48H25.5Q21 48 21 43.5Z" fill="${c.main}"/><path d="M21 17H45V21.6H21Z" fill="${shade(c.main, 0.34)}"/>`;
      o += `<path d="M21 38H45V43.5Q45 48 40.5 48H25.5Q21 48 21 43.5Z" fill="${shade(c.main, -0.16)}"/>`;
      o += es([[28, 26, -10], [37.5, 30.5, 16], [30, 37, 6], [39, 41, -14]]);
      o += `<path d="M21 9H45V43.5Q45 48 40.5 48H25.5Q21 48 21 43.5Z" fill="none" ${ink(2.5)}/><path d="M25 14V41" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".7"/>`;
      // daun & bunga melati
      o += `<path d="M14 20Q5.5 16.5 7 8.5Q15 9.5 17.5 16Z" fill="#3FA06A" ${ink(1.7)}/><path d="M9.5 11.5Q13 14 15.5 18" fill="none" stroke="#2F7D4F" stroke-width="1.1"/>`;
      o += [0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="19.5" cy="6.4" rx="3" ry="5" transform="rotate(${a} 19.5 12.4)" fill="${c.accent}" stroke="${INK}" stroke-width="1.5"/>`).join('') + `<circle cx="19.5" cy="12.4" r="2.4" fill="#F2C94C" stroke="${INK}" stroke-width="1.1"/>`;
      o += [0, 72, 144, 216, 288].map((a) => `<ellipse cx="38.5" cy="14.6" rx="1.7" ry="2.9" transform="rotate(${a} 38.5 17.8)" fill="${c.accent}" stroke="${INK}" stroke-width="1"/>`).join('') + `<circle cx="38.5" cy="17.8" r="1.3" fill="#F2C94C"/>`;
      return o;
    },
  },
  dpterongbalado: {
    label: 'Terong balado', kinds: ['food'], colors: { main: '#6E3FA3', accent: '#D5392B' },
    draw: (c) => {
      // dua terong ungu berkelopak hijau, disiram sambal balado merah
      const terong = (x: number, y: number, rot: number, L: number) =>
        `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M2 0L-5.4 -1.4" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="M2 0L-5.4 -1.4" fill="none" stroke="#3E8E4E" stroke-width="2.2" stroke-linecap="round"/>` +
        `<path d="M1 0Q2 -7.4 12 -8H${L - 8}Q${L} -7.4 ${L} 0Q${L} 7.4 ${L - 8} 8H12Q2 7.4 1 0Z" fill="${c.main}" ${ink(2.2)}/>` +
        `<path d="M${L - 16} -4.6H${L - 8}Q${L - 4.4} -4.2 ${L - 3.4} -1.4" fill="none" stroke="${shade(c.main, 0.42)}" stroke-width="1.8" stroke-linecap="round"/>` +
        `<path d="M0 0L3.4 -6.4L8 -7L12.4 -4L9.4 0L12.4 4L8 7L3.4 6.4Z" fill="${GREEN}" ${ink(1.6)}/></g>`;
      let o = `<ellipse cx="32" cy="40.5" rx="28.5" ry="9" fill="#FFFFFF" ${ink(2.4)}/>`;
      o += terong(12, 25.5, -5, 43) + terong(10, 37, 4, 45);
      // sambal balado: cabai giling berbiji, menggenang ke piring
      o += `<path d="M21 23Q27 16.5 34 20.5Q41 16.5 46.5 22Q52.5 26.5 47.5 31.5Q52.5 38 45.5 41.5Q40 46.5 33.5 42.5Q26.5 46 22.5 40Q16 35.5 21.5 30.5Q17.5 26.5 21 23Z" fill="${c.accent}" ${ink(2)}/>`;
      o += `<path d="M24.5 26q4 -4.4 8.6 -2.6M37.5 22.6q4 -1.6 7 1.4" fill="none" stroke="${shade(c.accent, 0.42)}" stroke-width="1.6" stroke-linecap="round"/>`;
      o += bintik([[27, 33], [33.5, 28.5], [41, 33.5], [31, 38.5], [44, 27.5], [38, 39.5], [36.5, 34]], '#FBD9A6', 0.95);
      o += `<path d="M24.5 37.5l3 -1.2M38.5 29.6l3.2 .8M34 24.4l2.2 1.6" fill="none" stroke="${shade(c.accent, -0.3)}" stroke-width="1.8" stroke-linecap="round"/>`;
      o += `<path d="M28 29.5q2.6 -2.6 5 -.4q-2.4 2.4 -5 .4ZM41.5 37.6q2.4 -2.2 4.6 0q-2.4 2 -4.6 0Z" fill="#7CC57D" stroke="${INK}" stroke-width="1"/>`;
      return o;
    },
  },
  dpgetuk: {
    label: 'Getuk lindri', kinds: ['food'], colors: { main: '#F7A8C4', accent: '#9CCB5A' },
    draw: (c) => {
      // tiga potong (merah muda, putih, hijau) berjajar: muka atas + muka depan beralur, bertabur kelapa parut
      const balok = (x: number, col: string, last: boolean) => {
        const a = f1(x + 7), b = f1(x + 15.4), e = f1(x + 22.4);
        let o = `<path d="M${x} 28L${a} 18.5H${e}L${b} 28Z" fill="${shade(col, 0.24)}" ${ink(2)}/>`;
        if (last) o += `<path d="M${b} 28L${e} 18.5V32.5L${b} 42Z" fill="${shade(col, -0.2)}" ${ink(2)}/>`;
        o += `<path d="M${x} 28H${b}V42H${x}Z" fill="${col}" ${ink(2)}/>`;
        o += `<path d="M${f1(x + 1.6)} 31.5H${f1(x + 13.8)}M${f1(x + 1.6)} 35H${f1(x + 13.8)}M${f1(x + 1.6)} 38.5H${f1(x + 13.8)}" fill="none" stroke="${shade(col, -0.24)}" stroke-width="1.2" stroke-linecap="round"/>`;
        return o + `<path d="M${f1(x + 4.4)} 24.5L${f1(x + 8)} 20M${f1(x + 9.6)} 26L${f1(x + 14)} 20.4M${f1(x + 15)} 25.5L${f1(x + 18.6)} 20.6" fill="none" stroke="${shade(col, -0.16)}" stroke-width="1.1" stroke-linecap="round"/>`;
      };
      let o = daunAlas(GREEN, 'M2 39L11 27H57L62 37L52 49H8Z', 'M7 44.4L59.5 31.4');
      o += balok(7, c.main, false) + balok(22.4, '#FFF6DC', false) + balok(37.8, c.accent, true);
      // kelapa parut
      o += `<path d="${gumpal(22, 21.5, 7, 2.9, 7, 0.2, 0.3)}" fill="#FFFFFF" stroke="#C9BFA9" stroke-width="1"/><path d="${gumpal(36, 22.5, 7.6, 3, 7, 1.4, 0.3)}" fill="#FFFFFF" stroke="#C9BFA9" stroke-width="1"/><path d="${gumpal(50.5, 21.5, 6.6, 2.8, 7, 2.3, 0.3)}" fill="#FFFFFF" stroke="#C9BFA9" stroke-width="1"/>`;
      o += `<path d="M12 44.5l3 -.6M30 46l3 .4M47 45.6l2.6 -.8M56 41l2 -1" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round"/>`;
      return o;
    },
  },
  dpikanbakar: {
    label: 'Ikan bakar sambal', kinds: ['food'], colors: { main: '#B9692E', accent: '#D5392B' },
    draw: (c) => {
      // alas daun pisang, seekor ikan bergaris bakaran, cobek kecil sambal & jeruk limau
      const bakar = `<path d="M11.5 -8.4L15.5 8.4M18.5 -10L22.5 10M25.5 -9.6L29.5 9.4M32.5 -6.2L35.5 5.6" fill="none" stroke="#3F2616" stroke-width="2.3" stroke-linecap="round"/><path d="M8 4.6Q18 9.6 30 5.6" fill="none" stroke="${shade(c.main, 0.4)}" stroke-width="1.5" stroke-linecap="round"/>`;
      let o = daunAlas(GREEN, 'M2 35L11 18H54L62 30L53 47.5H10Z', 'M7 41.5L59.5 24');
      o += `<g transform="translate(7 27.5) rotate(-5)"><path d="M14 -9.6Q22 -17 31 -10.4Z" fill="${shade(c.main, -0.2)}" ${ink(1.7)}/>${ikanMatang(45, 11, c.main, bakar, 2.3)}</g>`;
      o += `<path d="M39 42.5Q39.5 49 49.5 49Q59.5 49 60 42.5Z" fill="#8C919B" ${ink(2)}/><ellipse cx="49.5" cy="42.5" rx="10.6" ry="4.4" fill="#A7ACB5" ${ink(2)}/><ellipse cx="49.5" cy="42.3" rx="7.6" ry="2.8" fill="${c.accent}" stroke="${INK}" stroke-width="1.2"/>` + bintik([[46.5, 42], [51, 43.2], [53.5, 41.6]], '#FBD9A6', 0.75);
      o += `<circle cx="13.5" cy="42" r="5.2" fill="#B7DD6A" ${ink(1.7)}/><circle cx="13.5" cy="42" r="3.2" fill="#E4F3B4"/><path d="M13.5 38.8v6.4M10.7 40.4l5.6 3.2M10.7 43.6l5.6 -3.2" fill="none" stroke="#B7DD6A" stroke-width="1"/>`;
      return o;
    },
  },
  dpkolaklabu: {
    label: 'Kolak labu', kinds: ['food'], colors: { main: '#F2913D', accent: '#8EC5D6' },
    draw: (c) => {
      // tatakan, mangkuk kaca biru berisi kuah santan gula aren, potongan labu, daun pandan, sendok
      let o = `<ellipse cx="32" cy="43.5" rx="27.5" ry="6.4" fill="#FFFFFF" ${ink(2.2)}/>`;
      o += `<ellipse cx="32" cy="21.5" rx="22" ry="8" fill="#F6E4C0" ${ink(2.2)}/><path d="M16 21q4 -3 9 -2.4M36 16.8q5 -.8 9 1.6" fill="none" stroke="#FFFDF7" stroke-width="1.7" stroke-linecap="round"/>`;
      o += batang('M44.5 22.5L59 8.5', '#C9CFD8', 2.6);
      for (const [x, y, r] of [[19, 22.5, -14], [30.5, 18.5, 10], [40.5, 24.5, -6], [28, 26.5, 22]]) {
        o += `<g transform="rotate(${r} ${x} ${y})"><rect x="${x - 5}" y="${y - 3.6}" width="10" height="7.2" rx="2" fill="${c.main}" ${ink(1.7)}/><path d="M${x - 4.4} ${y - 2.6}v5.2" fill="none" stroke="#4F8F45" stroke-width="1.7" stroke-linecap="round"/><path d="M${x - 1} ${y - 1.4}h3.6" fill="none" stroke="${shade(c.main, 0.45)}" stroke-width="1.3" stroke-linecap="round"/></g>`;
      }
      o += `<path d="M46 18q4.6 -3.4 7.6 -.6q-1.4 3 -3.6 1.6q.4 3 -2.6 2.6Z" fill="#3FA06A" ${ink(1.3)}/>`;
      o += `<path d="M10 21.5A22 8 0 0 0 54 21.5Q52 42 32 42Q12 42 10 21.5Z" fill="${c.accent}" ${ink(2.5)}/>`;
      o += `<path d="M15 29.5Q17 36.5 22 39" fill="none" stroke="${shade(c.accent, 0.5)}" stroke-width="2" stroke-linecap="round"/>` + bintik([[30, 35.5], [37, 37.5], [44, 34.5], [48.5, 29.5]], shade(c.accent, 0.5), 1.1);
      return o;
    },
  },
  dplodeh: {
    label: 'Lodeh terong', kinds: ['food'], colors: { main: '#F2DC98', accent: '#6E3FA3' },
    draw: (c) => {
      // piring cekung lebar (tampak agak dari atas) berisi kuah santan kuning, terong ungu, kacang panjang, tahu
      let o = kepul([24, 33, 42], 11);
      o += `<ellipse cx="32" cy="34.5" rx="29.5" ry="14.6" fill="#D9D5CA" ${ink(2.4)}/><ellipse cx="32" cy="31" rx="29.5" ry="14.6" fill="#FFFDF7" ${ink(2.4)}/>`;
      o += `<ellipse cx="32" cy="31" rx="26" ry="12.2" fill="none" stroke="${GREEN}" stroke-width="1.5"/>`;
      o += `<ellipse cx="32" cy="30.5" rx="22" ry="9.8" fill="${c.main}" ${ink(2)}/><path d="M15 29q5 -4.4 11 -4M37 36.5q6 .6 10 -2.6" fill="none" stroke="#FFFDF7" stroke-width="1.7" stroke-linecap="round" opacity=".9"/>`;
      // potongan terong (kulit ungu, daging pucat)
      for (const [x, y, r] of [[21, 31, -16], [34, 26.5, 8], [42.5, 32.5, -8]]) {
        o += `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="6.4" ry="4.2" fill="${c.accent}" ${ink(1.7)}/><ellipse cx="${x + 0.8}" cy="${y - 0.5}" rx="4" ry="2.4" fill="#EFE4B4"/>` + bintik([[x - 0.4, y - 0.6], [x + 2, y - 0.2]], '#CDBE86', 0.6) + `</g>`;
      }
      o += batang('M25 37L36 36.6', '#5DB36A', 2.2) + batang('M22 24.5L28.5 22.6', '#6DBE63', 2.2);
      o += `<rect x="29" y="30" width="6" height="5" rx="1.2" fill="#FFFDF7" stroke="${INK}" stroke-width="1.3"/><rect x="45" y="26" width="5.4" height="4.6" rx="1.2" transform="rotate(14 47.7 28.3)" fill="#FFFDF7" stroke="${INK}" stroke-width="1.3"/>`;
      o += `<path d="M12.5 30q4 -2.6 6.4 .2q-2.6 2.6 -6.4 -.2Z" fill="${CHILI}" stroke="${INK}" stroke-width="1.2"/><ellipse cx="38.5" cy="37" rx="2.4" ry="1.7" fill="${CHILI}" stroke="${INK}" stroke-width="1.1"/>`;
      return o;
    },
  },
  dppindangikan: {
    label: 'Pindang ikan', kinds: ['food'], colors: { main: '#B8623A', accent: '#E79A3C' },
    draw: (c) => {
      // kuali tanah liat bertelinga, kuah bening pedas, potongan ikan, cabai & kemangi
      let o = kepul([21, 31, 41], 11);
      o += `<path d="M9 26Q1.5 24.5 2.5 30Q3.5 34.5 11 33.5ZM55 26Q62.5 24.5 61.5 30Q60.5 34.5 53 33.5Z" fill="${shade(c.main, -0.12)}" ${ink(2)}/>`;
      o += `<ellipse cx="32" cy="22" rx="25.5" ry="9.6" fill="${shade(c.main, 0.2)}" ${ink(2.2)}/><ellipse cx="32" cy="22.4" rx="21.5" ry="7.4" fill="${c.accent}" ${ink(1.8)}/>`;
      o += `<path d="M14 22q4 -2.6 8 -2M42 27q4 0 6.6 -2" fill="none" stroke="${shade(c.accent, 0.5)}" stroke-width="1.5" stroke-linecap="round"/>`;
      // ekor ikan menyembul & dua potong badan ikan
      o += `<path d="M41 22Q45.5 17.6 49.5 18.6L56.5 11L55.6 19.6L59.5 25.5L50 24Q45.5 26.4 41 22Z" fill="#8FA6BF" ${ink(1.7)}/><path d="M51 19.6l3 -3.6M51.6 22.4l4 1" fill="none" stroke="#5F7892" stroke-width="1.1" stroke-linecap="round"/>`;
      for (const [x, y, r] of [[22, 22, -10], [35.5, 25, 6]]) {
        o += `<g transform="rotate(${r} ${x} ${y})"><ellipse cx="${x}" cy="${y}" rx="7.6" ry="4.8" fill="#8FA6BF" ${ink(1.7)}/><ellipse cx="${x}" cy="${y + 0.9}" rx="6" ry="3.2" fill="#FBF4E6"/><circle cx="${x}" cy="${y + 0.9}" r="1.1" fill="#C9BFAE"/><path d="M${x - 4} ${y + 0.9}h2M${x + 2} ${y + 0.9}h2" fill="none" stroke="#DDD2BD" stroke-width="1"/></g>`;
      }
      o += `<path d="M13.5 26Q19.5 30.5 26.5 28.6Q25.5 31.6 21.5 31.4Q16.5 31.4 13.5 26Z" fill="${CHILI}" ${ink(1.4)}/><path d="M29.5 17.6q4 -3.4 7 -.4q-3.6 3 -7 .4Z" fill="#3F9A57" ${ink(1.2)}/><path d="M43 28.6q3 -2.4 5.6 0q-3 2.2 -5.6 0Z" fill="#3F9A57" ${ink(1.2)}/>`;
      o += `<path d="M6.5 22A25.5 9.6 0 0 0 57.5 22Q56.5 47 32 47Q7.5 47 6.5 22Z" fill="${c.main}" ${ink(2.5)}/>`;
      o += `<path d="M9.5 34.5l4.5 3l4.5 -3l4.5 3l4.5 -3l4.5 3l4.5 -3l4.5 3l4.5 -3l4.5 3l4.5 -3" fill="none" stroke="${shade(c.main, 0.36)}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>`;
      o += `<path d="M13 41.5Q32 47.5 51 41.5" fill="none" stroke="${shade(c.main, -0.22)}" stroke-width="1.4" stroke-linecap="round"/>`;
      return o;
    },
  },
  dpessemangka: {
    label: 'Es semangka serut', kinds: ['food'], colors: { main: '#E8475A', accent: '#F58CA0' },
    draw: (c) => {
      // gelas kerucut berkaki, es serut menggunung, bola-bola semangka
      let o = batang('M43 14L57 3', '#C9CFD8', 2.4);
      o += `<rect x="30" y="41.5" width="4" height="5" fill="#F4F8FA" ${ink(1.8)}/><ellipse cx="32" cy="47.6" rx="10.5" ry="2.7" fill="#F4F8FA" ${ink(2)}/>`;
      o += `<path d="M13 20H51L38 42H26Z" fill="#EAF6FB"/><path d="M19.5 31H44.5L38 42H26Z" fill="${c.accent}"/>`;
      o += [[24, 27, 3.2], [39.5, 26, 3]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.main}" opacity=".85"/>`).join('');
      o += `<path d="M13 20H51L38 42H26Z" fill="none" ${ink(2.4)}/><path d="M19 24.5L27.5 39" fill="none" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round" opacity=".8"/>`;
      o += `<path d="M13.5 20.5Q11.5 5.5 32 4.5Q52.5 5.5 50.5 20.5Z" fill="#FFFFFF" ${ink(2.3)}/>`;
      o += `<path d="M18 16q2 -1.6 4 0M27 8.5q2 -1.6 4 0M40 9.5q2 -1.6 4 0M44.5 16.5q1.6 -1.4 3.2 0M33.5 17.5q2 -1.6 4 0" fill="none" stroke="#C4DFEE" stroke-width="1.4" stroke-linecap="round"/>`;
      o += `<path d="M24 9.5Q32 2.5 41.5 9Q41 13.5 37.5 12Q35.5 16.5 32 13Q28 15 24 9.5Z" fill="${c.accent}" opacity=".9"/>`;
      for (const [x, y] of [[20.5, 15.5], [43.5, 14], [31, 11.5], [34.5, 18.5]]) {
        o += `<circle cx="${x}" cy="${y}" r="4.7" fill="${c.main}" ${ink(1.8)}/><path d="M${x - 2.6} ${y - 1.6}q1.4 -1.8 3.2 -1.6" fill="none" stroke="#FBB3BC" stroke-width="1.2" stroke-linecap="round"/><circle cx="${x + 1.2}" cy="${y + 1.2}" r=".8" fill="${INK}"/><circle cx="${x - 1.4}" cy="${y + 1.8}" r=".7" fill="${INK}"/>`;
      }
      o += `<path d="M36 5.5Q38.5 -.5 44 1Q43 6.5 36 5.5Z" fill="#3FA06A" ${ink(1.4)}/>`;
      return o;
    },
  },
  dpwajik: {
    label: 'Wajik ketan', kinds: ['food'], colors: { main: '#9A5527', accent: GREEN },
    draw: (c) => {
      // tiga potong belah ketupat tebal di atas daun
      const wajik = (x: number, y: number) => {
        let o = `<path d="M${x - 12.5} ${y}L${x} ${y + 7}V${y + 12.5}L${x - 12.5} ${y + 5.5}Z" fill="${shade(c.main, -0.14)}" ${ink(2)}/><path d="M${x + 12.5} ${y}L${x} ${y + 7}V${y + 12.5}L${x + 12.5} ${y + 5.5}Z" fill="${shade(c.main, -0.3)}" ${ink(2)}/>`;
        o += `<path d="M${x} ${y - 7}L${x + 12.5} ${y}L${x} ${y + 7}L${x - 12.5} ${y}Z" fill="${shade(c.main, 0.12)}" ${ink(2)}/>`;
        o += [[-5, -0.6, 20], [0.6, -3, -20], [4.6, 0.6, 30], [-0.6, 2.6, -10], [-7.4, 1.4, 40], [6.6, -2.2, 10]].map(([dx, dy, r]) => `<ellipse cx="${f1(x + dx)}" cy="${f1(y + dy)}" rx="1.7" ry=".9" transform="rotate(${r} ${f1(x + dx)} ${f1(y + dy)})" fill="${shade(c.main, 0.45)}"/>`).join('');
        return o + `<path d="M${x - 8.4} ${y - 1}L${x - 1.6} ${y - 4.8}" fill="none" stroke="${shade(c.main, 0.6)}" stroke-width="1.3" stroke-linecap="round" opacity=".8"/>`;
      };
      return daunAlas(c.accent, 'M2 36L11 21H55L62 33L52 48.5H9Z', 'M7 43L59.5 27') + wajik(20.5, 20) + wajik(44.5, 20.5) + wajik(32, 31.5);
    },
  },
  dpesnanas: {
    label: 'Es nanas madu', kinds: ['food'], colors: { main: '#F7D13D', accent: '#E9A23B' },
    draw: (c) => {
      // gelas gembung, minuman kuning dengan madu mengendap, juring nanas di bibir gelas
      let o = `<path d="M19 11H45Q49.5 30 43 45.5Q32 49.5 21 45.5Q14.5 30 19 11Z" fill="#F8F6EC"/>`;
      o += batang('M24.5 3L30.5 37', CHILI, 2.4);
      o += `<path d="M18 17.5H46Q48.6 31 43 45.5Q32 49.5 21 45.5Q15.4 31 18 17.5Z" fill="${c.main}"/><path d="M18 17.5H46L46.5 22H17.5Z" fill="${shade(c.main, 0.5)}"/>`;
      o += `<path d="M17.4 36.5H46.6Q45.8 41.5 43 45.5Q32 49.5 21 45.5Q18.2 41.5 17.4 36.5Z" fill="${c.accent}"/><path d="M17.4 36.5q5 -3 9.6 0t9.8 0t9.8 0" fill="none" stroke="${c.accent}" stroke-width="2.4"/>`;
      o += es([[26, 27, 12], [36.5, 30.5, -14], [39, 23, 8]]);
      o += `<path d="M19 11H45Q49.5 30 43 45.5Q32 49.5 21 45.5Q14.5 30 19 11Z" fill="none" ${ink(2.5)}/><path d="M21.5 16Q19.5 29 23 40" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`;
      o += `<g transform="translate(45 17) rotate(26)"><path d="M-1 -10.5L-4 -14.4L-.6 -12.4L1 -15.4L2.8 -12.4L6 -13.8L3.6 -9.6Z" fill="#3FA06A" ${ink(1.4)}/><path d="M-9.5 4L0 -11L9.5 4Q0 8 -9.5 4Z" fill="#FBE279" ${ink(2)}/><path d="M-9.5 4Q0 8 9.5 4" fill="none" stroke="#B8863B" stroke-width="2.6" stroke-linecap="round"/><path d="M-3.6 -2l3 3M1.6 -3l3 3M-5 2.6l2.4 -2.4M0 3.4l2.6 -2.6" fill="none" stroke="#D9A93A" stroke-width="1.1" stroke-linecap="round"/></g>`;
      return o;
    },
  },
  dpikanistimewa: {
    label: 'Ikan bakar istimewa', kinds: ['food'], colors: { main: '#C8632C', accent: '#F2C94C' },
    draw: (c) => {
      // pinggan lonjong bertepi emas, seekor ikan besar berlapis bumbu, selada, irisan jeruk & tomat
      const bakar = `<path d="M14 -9.6L17.6 9.6M21.6 -11.4L25.2 11.4M29.2 -11L32.8 11M36.6 -8L39.6 7.6" fill="none" stroke="#4A2A1A" stroke-width="1.9" stroke-linecap="round"/><path d="M9 -6.4Q22 -13.4 37 -8.4" fill="none" stroke="#F6B26B" stroke-width="1.9" stroke-linecap="round"/>`;
      let o = kilau(8, 9, 5) + kilau(56.5, 8, 4) + kilau(49, 3.5, 2.4);
      o += `<ellipse cx="32" cy="36.5" rx="30.5" ry="12.6" fill="${c.accent}" ${ink(2.4)}/><ellipse cx="32" cy="35.9" rx="26.4" ry="9.8" fill="#FFFDF7" ${ink(1.6)}/>`;
      o += `<path d="${gumpal(14, 30.5, 8, 5, 7, 0.5, 0.24)}" fill="#7CC57D" ${ink(1.6)}/><path d="${gumpal(51.5, 31, 7.4, 4.8, 7, 2, 0.24)}" fill="#6DB868" ${ink(1.6)}/>`;
      o += `<g transform="translate(5.5 30.5) rotate(-3)"><path d="M17 -11Q27 -20 38 -11.6Z" fill="${shade(c.main, -0.2)}" ${ink(1.7)}/>${ikanMatang(53, 12.6, c.main, bakar, 2.3)}</g>`;
      for (const [x, y] of [[19, 42.5], [29.5, 44.6]]) {
        o += `<ellipse cx="${x}" cy="${y}" rx="5.6" ry="3.6" fill="#F7E06A" ${ink(1.6)}/><ellipse cx="${x}" cy="${y}" rx="3.4" ry="1.9" fill="#FDF5B8"/><path d="M${x - 3.4} ${y}h6.8M${x} ${y - 1.9}v3.8" fill="none" stroke="#F7E06A" stroke-width="1"/>`;
      }
      o += `<circle cx="40.5" cy="43.6" r="3.8" fill="${CHILI}" ${ink(1.6)}/><path d="M39 42.2q1.4 -1.4 3 -.6" fill="none" stroke="#F9A58F" stroke-width="1.2" stroke-linecap="round"/><ellipse cx="48" cy="41.6" rx="4.4" ry="3" fill="#BFE39A" ${ink(1.5)}/><ellipse cx="48" cy="41.6" rx="2.4" ry="1.5" fill="#EAF6CF"/>`;
      return o;
    },
  },
  dpsirupmawar: {
    label: 'Sirup mawar', kinds: ['food'], colors: { main: '#D0345C', accent: '#F7A8C4' },
    draw: (c) => {
      // gelas piala berkaki, sirup merah mawar, kelopak mengapung & jatuh
      const kelopak = (x: number, y: number, r: number, k = 1) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${k})"><path d="M0 5.5C-6.4 2.4 -6 -4.6 0 -6.5C6 -4.6 6.4 2.4 0 5.5Z" fill="${c.accent}" ${ink(1.7)}/><path d="M0 3.6V-3" fill="none" stroke="${shade(c.accent, -0.22)}" stroke-width="1.1" stroke-linecap="round"/></g>`;
      let o = `<rect x="30.3" y="32.5" width="3.4" height="11" fill="#F4F8FA" ${ink(1.8)}/><ellipse cx="32" cy="45.8" rx="12.5" ry="3.3" fill="#F4F8FA" ${ink(2.2)}/>`;
      o += `<path d="M16.5 9.5H47.5Q47.5 31.5 32 33.5Q16.5 31.5 16.5 9.5Z" fill="#FBF4F6"/>`;
      o += `<path d="M17 15.5H47Q45.8 31.6 32 33.5Q18.2 31.6 17 15.5Z" fill="${c.main}"/><path d="M17 15.5H47L46.6 19.5H17.4Z" fill="${shade(c.main, 0.32)}"/>`;
      o += `<path d="M22 24Q24 29 29 30.5" fill="none" stroke="${shade(c.main, 0.45)}" stroke-width="1.7" stroke-linecap="round"/>`;
      o += `<path d="M16.5 9.5H47.5Q47.5 31.5 32 33.5Q16.5 31.5 16.5 9.5Z" fill="none" ${ink(2.5)}/><path d="M21 13.5Q21.5 21 24 25.5" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`;
      o += kelopak(33, 14.5, 74, 1.15) + kelopak(52.5, 27.5, 28, 0.9) + kelopak(11, 41, -50, 0.95) + kelopak(53.5, 43.5, 100, 0.8);
      return o;
    },
  },
  dptumpengkampung: {
    label: 'Tumpeng kampung', kinds: ['food'], colors: { main: '#F2C94C', accent: '#C99754' },
    draw: (c) => {
      // tampah anyaman beralas daun, nasi kuning mengerucut bertopi daun, lauk di sekelilingnya
      let o = `<ellipse cx="32" cy="38.5" rx="30.5" ry="12" fill="${c.accent}" ${ink(2.4)}/>`;
      let anyam = '';
      for (let k = 0; k < 22; k++) { const a = (k / 22) * Math.PI * 2; anyam += `M${f1(32 + Math.cos(a) * 27)} ${f1(38.5 + Math.sin(a) * 10.2)}L${f1(32 + Math.cos(a + 0.12) * 30)} ${f1(38.5 + Math.sin(a + 0.12) * 11.7)}`; }
      o += `<path d="${anyam}" fill="none" stroke="${shade(c.accent, -0.3)}" stroke-width="1.2"/>`;
      o += `<ellipse cx="32" cy="37.6" rx="26" ry="9.4" fill="${GREEN}" ${ink(1.7)}/>`;
      // lauk di belakang: urap & kering tempe
      o += `<path d="${gumpal(15.5, 33.5, 7, 4.4, 7, 0.4, 0.22)}" fill="#6DB868" ${ink(1.5)}/><path d="${gumpal(48.5, 33.5, 7, 4.4, 7, 1.6, 0.22)}" fill="#D9873B" ${ink(1.5)}/>` + bintik([[46.5, 32.5], [50.5, 34.5], [49, 31.5]], '#F0B36A', 0.8) + bintik([[14, 32.5], [18, 34.5]], '#BFE39A', 0.8);
      o += `<path d="M21 38L32 8L43 38Q32 42.5 21 38Z" fill="${c.main}"/><path d="M32 8L43 38Q38 40.6 32 41Z" fill="${shade(c.main, -0.11)}"/><path d="M21 38L32 8L43 38Q32 42.5 21 38Z" fill="none" ${ink(2.4)}/>`;
      o += bintik([[28, 28], [31, 34], [35.5, 30], [29.5, 21], [36, 36.5], [26, 35]], shade(c.main, 0.5), 0.85);
      o += `<path d="M28.3 18L32 5.5L35.7 18Q32 20.2 28.3 18Z" fill="#2F7D4F" ${ink(1.8)}/>`;
      // lauk di depan: telur belah, perkedel, ayam goreng, cabai
      o += [[12.5, 40.5], [21, 44]].map(([x, y]) => `<ellipse cx="${x}" cy="${y}" rx="4.8" ry="3.3" fill="#FFFDF7" ${ink(1.5)}/><ellipse cx="${x}" cy="${y}" rx="2.1" ry="1.5" fill="#F2B632"/>`).join('');
      o += `<ellipse cx="30.5" cy="45.6" rx="4.2" ry="2.8" fill="#E2A545" ${ink(1.5)}/><ellipse cx="38" cy="45" rx="4.2" ry="2.8" fill="#D9973F" ${ink(1.5)}/>`;
      o += `<path d="${gumpal(48, 42, 6, 3.8, 6, 0.9, 0.2)}" fill="#B5703F" ${ink(1.5)}/><path d="M53 38.5q4 -1.6 5.4 1.4q-3 1.8 -5.4 -1.4Z" fill="${CHILI}" stroke="${INK}" stroke-width="1.2"/>`;
      return o;
    },
  },
};

registerArt({ ...BAHAN, ...MASAKAN });

/* ------------------------------------------------------------------ */
/* Gerobak / kedai (isometrik)                                          */
/* ------------------------------------------------------------------ */
// Koordinat lokal: u searah x & v searah y (petak, dari sudut tapak 2×1,4), z ke atas (px, 32 px = 1 petak).
// Sisi layan = muka v besar (menghadap kiri-depan); muka u besar menghadap kanan-depan.
// Pekarangan digambar sebelum rumah, jadi gerobak tidak boleh melewati garis tepi kanan lantai rumah di layar:
// tapak mulai 1,6 petak dari tepi itu, maka tiap titik harus memenuhi z < 32 × (1,6 + u). Karena itu bagian yang
// tinggi (atap, bubungan) digeser ke kanan dan sisi kiri hanya berisi benda rendah (gagang, bangku, peti sayur).
// Di kanan, pagar pekarangan berdiri di u = 2,25 (digambar sesudah gerobak): tidak ada bagian yang melewatinya.

type V3 = [number, number, number];
type IsoLite = Pick<IsoCtx, 'iso' | 's'>;
const WOOD = '#C68B4E', WOOD_D = '#8A5A36', PLANK = '#D9A566', CREAM = '#FFF4DA', RED = '#E0583F', ROOF = '#C8643C', STEEL = '#B9C0CC';
/** huruf garis (kisi 4×6, y ke atas) untuk papan TUTUP & KEDAI: tidak bergantung font */
const HURUF: Record<string, number[][][]> = {
  K: [[[0, 0], [0, 6]], [[4, 6], [0, 2.6]], [[1.5, 3.7], [4, 0]]],
  E: [[[4, 6], [0, 6], [0, 0], [4, 0]], [[0, 3], [3, 3]]],
  D: [[[0, 0], [0, 6], [2, 6], [4, 4.4], [4, 1.6], [2, 0], [0, 0]]],
  A: [[[0, 0], [2, 6], [4, 0]], [[0.9, 2.2], [3.1, 2.2]]],
  I: [[[2, 0], [2, 6]], [[0.8, 6], [3.2, 6]], [[0.8, 0], [3.2, 0]]],
  T: [[[0, 6], [4, 6]], [[2, 6], [2, 0]]],
  U: [[[0, 6], [0, 1.6], [1.2, 0], [2.8, 0], [4, 1.6], [4, 6]]],
  P: [[[0, 0], [0, 6], [2.8, 6], [4, 5], [4, 3.8], [2.8, 2.8], [0, 2.8]]],
};
const MAKANAN = ['#E2A545', '#E0583F', '#7CC57D', '#F2C94C', '#F7A8C4', '#B5703F'];
/** jarak tapak gerobak dari tepi kanan lantai rumah (petak): kedaiYardSpot menaruhnya di X1 + 1,6 */
const JARAK_RUMAH = 1.6;

/** gambar gerobak tahap 1–3 di petak (x, y); hasil: isi SVG + kotak pembatasnya. k = pengali tebal garis (panel) */
function kedaiDraw(g: IsoLite, x: number, y: number, tahapIn: number, o: { stok: number; night: boolean }, k = 1) {
  const tahap = Math.max(1, Math.min(3, Math.round(tahapIn) || 1));
  const s = g.s, RK = Math.SQRT2 * 32 * s, night = !!o.night, buka = o.stok > 0;
  const bb = [Infinity, Infinity, -Infinity, -Infinity];
  const see = (px: number, py: number, r = 0) => { bb[0] = Math.min(bb[0], px - r); bb[1] = Math.min(bb[1], py - r); bb[2] = Math.max(bb[2], px + r); bb[3] = Math.max(bb[3], py + r); };
  const A = (u: number, v: number, z = 0) => { const p = g.iso(x + u, y + v), q = [p[0], p[1] - z * s]; see(q[0], q[1]); return q; };
  const W = (w: number) => f1(w * s * k);
  const pts = (a: V3[]) => P(a.map(([u, v, z]) => A(u, v, z)));
  const poly = (a: V3[], fill: string, w = 1.6, extra = '') => `<polygon points="${pts(a)}" fill="${fill}" stroke="${INK}" stroke-width="${W(w)}" stroke-linejoin="round"${extra}/>`;
  const flat = (a: V3[], fill: string, extra = '') => `<polygon points="${pts(a)}" fill="${fill}"${extra}/>`;
  const line = (a: V3[], col: string, w: number, extra = '') => `<polyline points="${pts(a)}" fill="none" stroke="${col}" stroke-width="${W(w)}" stroke-linecap="round" stroke-linejoin="round"${extra}/>`;
  const rod = (a: V3[], col: string, w: number) => line(a, INK, w + 1.7) + line(a, col, w);
  /** banyak ruas garis tipis dalam satu path (papan, genteng) */
  const segs = (list: [V3, V3][], col: string, w: number, op = 1) => `<path d="${list.map(([a, b]) => { const p = A(...a), q = A(...b); return `M${f1(p[0])} ${f1(p[1])}L${f1(q[0])} ${f1(q[1])}`; }).join('')}" fill="none" stroke="${col}" stroke-width="${W(w)}" stroke-linecap="round"${op < 1 ? ` opacity="${op}"` : ''}/>`;
  const fy = (v: number, u0: number, u1: number, z0: number, z1: number): V3[] => [[u0, v, z0], [u1, v, z0], [u1, v, z1], [u0, v, z1]];
  const fx = (u: number, v0: number, v1: number, z0: number, z1: number): V3[] => [[u, v0, z0], [u, v1, z0], [u, v1, z1], [u, v0, z1]];
  const ft = (z: number, u0: number, v0: number, u1: number, v1: number): V3[] => [[u0, v0, z], [u1, v0, z], [u1, v1, z], [u0, v1, z]];
  const box = (u0: number, v0: number, u1: number, v1: number, z0: number, z1: number, col: string, w = 1.6) => {
    const [t, l, r] = C3(col);
    return poly(fy(v1, u0, u1, z0, z1), l, w) + poly(fx(u1, v0, v1, z0, z1), r, w) + poly(ft(z1, u0, v0, u1, v1), t, w);
  };
  const disc = (u: number, v: number, z: number, r: number, fill: string, w = 1.4, extra = '') => {
    const [cx, cy] = A(u, v, z), R = r * RK;
    see(cx, cy, R);
    return `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(R)}" ry="${f1(R / 2)}" fill="${fill}"${w ? ` stroke="${INK}" stroke-width="${W(w)}"` : ''}${extra}/>`;
  };
  /** tabung tegak (panci, dudukan bangku bulat): sisi + tutup elips */
  const tabung = (u: number, v: number, z0: number, z1: number, r: number, col: string, w = 1.5) => {
    const [cx, c0] = A(u, v, z0), c1 = A(u, v, z1)[1], R = r * RK, [t, l] = C3(col);
    see(cx - R, c0 + R / 2); see(cx + R, c1 - R / 2);
    return `<path d="M${f1(cx - R)} ${f1(c1)}V${f1(c0)}A${f1(R)} ${f1(R / 2)} 0 0 0 ${f1(cx + R)} ${f1(c0)}V${f1(c1)}Z" fill="${l}" stroke="${INK}" stroke-width="${W(w)}" stroke-linejoin="round"/>` +
      `<ellipse cx="${f1(cx)}" cy="${f1(c1)}" rx="${f1(R)}" ry="${f1(R / 2)}" fill="${t}" stroke="${INK}" stroke-width="${W(w)}"/>`;
  };
  /** lingkaran pada bidang tegak v = const (roda) */
  const ring = (uc: number, v: number, zc: number, r: number, n = 20): V3[] => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2; return [uc + (r * Math.cos(a)) / 32, v, zc + r * Math.sin(a)] as V3; });
  const roda = (uc: number, v: number, r: number) => {
    let h = poly(ring(uc, v, r, r), '#3B3F55', 1.5) + poly(ring(uc, v, r, r - 2.8), '#F1E5CB', 1.1);
    const sp: [V3, V3][] = [];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + 0.3; sp.push([[uc, v, r], [uc + ((r - 3.2) * Math.cos(a)) / 32, v, r + (r - 3.2) * Math.sin(a)]]); }
    return h + segs(sp, WOOD_D, 1.3) + poly(ring(uc, v, r, 2.7, 10), RED, 1.1);
  };
  /** tulisan huruf garis di bidang v = const, tengah di uc, dasar huruf di z0, tinggi huruf `size` px */
  const tulis = (str: string, uc: number, v: number, z0: number, size: number, col: string, w: number) => {
    const sc = size / 6, adv = 5.5 * sc, total = str.length * adv - 1.5 * sc;
    let h = '';
    [...str].forEach((ch, i) => { for (const st of HURUF[ch] ?? []) h += line(st.map(([gx, gy]) => [uc + (-total / 2 + i * adv + gx * sc) / 32, v, z0 + gy * sc] as V3), col, w); });
    return h;
  };
  const bayang = (u0: number, v0: number, u1: number, v1: number) => flat(ft(0, u0, v0, u1, v1), INK, ' opacity=".13"');
  let glow = '', uap = '';
  /** lentera kecil (alas di titik u, v, z); hang > 0 = tergantung pada tali sepanjang itu. Malam: menyala + pendar */
  const lentera = (u: number, v: number, z: number, hang = 0) => {
    const [cx, cy] = A(u, v, z), q = s;
    see(cx, cy - 6 * q, 11 * q);
    let h = hang ? line([[u, v, z + 12.4 + hang], [u, v, z + 12]], INK, 1.2) : '';
    if (night) {
      // pendar luar tetap, pendar dalam berkedip pelan (kb-kelip). Jari-jari pendar dibatasi jaraknya ke garis tepi
      // rumah (1 petak tegak lurus garis itu ≈ 30,4 px layar) supaya tidak terpotong lantai rumah.
      const rg = Math.max(12, Math.min(20, (JARAK_RUMAH + u - (z + 6) / 32 - 0.15) * 28.6));
      glow += `<circle cx="${f1(cx)}" cy="${f1(cy - 6 * q)}" r="${f1(rg * q)}" fill="#FFE7A0" fill-opacity=".3"/><circle class="kb-kelip" cx="${f1(cx)}" cy="${f1(cy - 6 * q)}" r="${f1(10.5 * q)}" fill="#FFF3C2" fill-opacity=".46"/>`;
    }
    const st = `stroke="${INK}" stroke-width="${W(1.2)}" stroke-linejoin="round"`;
    h += `<path d="M${f1(cx - 3.8 * q)} ${f1(cy)}h${f1(7.6 * q)}l${f1(-1.1 * q)} ${f1(-2.2 * q)}h${f1(-5.4 * q)}Z" fill="#3B3F55" ${st}/>`;
    h += `<rect x="${f1(cx - 3.3 * q)}" y="${f1(cy - 9.4 * q)}" width="${f1(6.6 * q)}" height="${f1(7.2 * q)}" rx="${f1(2 * q)}" fill="${night ? '#FFE27A' : '#FFF4D6'}" ${st}/>`;
    h += `<path d="M${f1(cx - 4.4 * q)} ${f1(cy - 9.4 * q)}h${f1(8.8 * q)}l${f1(-2.4 * q)} ${f1(-2.6 * q)}h${f1(-4 * q)}Z" fill="#3B3F55" ${st}/>`;
    return h + (night ? `<circle cx="${f1(cx)}" cy="${f1(cy - 5.4 * q)}" r="${f1(1.7 * q)}" fill="#FFFDF7"/>` : `<path d="M${f1(cx)} ${f1(cy - 4 * q)}v${f1(-3 * q)}" stroke="#E9A23B" stroke-width="${W(1.3)}" stroke-linecap="round"/>`);
  };
  /** panci kuah di atas gerobak: terbuka & mengepul bila ada stok, bertutup bila kosong */
  const panci = (u: number, v: number, z: number, r = 0.15) => {
    let h = tabung(u, v, z, z + 8.5, r, STEEL);
    const [cx, cy] = A(u, v, z + 11);
    see(cx, cy - 15 * s, 4.5 * s);
    if (buka) {
      h += disc(u, v, z + 8.5, r * 0.78, '#E9A23B', 1) + rod([[u + r * 0.2, v, z + 9], [u + r * 1.25, v - r * 0.9, z + 17]], WOOD_D, 1.2);
      // uap pendek di atas panci; saat bergerak (kb-asap) ia naik melewati tepi tenda lalu memudar
      uap += [[-3, 0, 0], [2.8, -2.4, 1.4]].map(([dx, dy, dl]) => {
        const d = `M${f1(cx + dx * s)} ${f1(cy + dy * s)}q${f1(-2.8 * s)} ${f1(-3.4 * s)} 0 ${f1(-6.6 * s)}t0 ${f1(-6.6 * s)}`;
        return `<g class="kb-asap"${dl ? ` style="animation-delay:-${dl}s"` : ''}><path d="${d}" fill="none" stroke="${INK}" stroke-width="${W(3.4)}" stroke-linecap="round" opacity=".16"/><path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="${W(2)}" stroke-linecap="round" opacity=".92"/></g>`;
      }).join('');
    } else {
      h += disc(u, v, z + 9.6, r * 0.92, shade(STEEL, 0.2), 1.3) + disc(u, v, z + 11.4, r * 0.2, '#3B3F55', 1);
    }
    return h;
  };
  /** etalase kaca di atas meja: isi mengikuti stok; kosong = papan TUTUP tergantung di kacanya */
  const etalase = (u0: number, v0: number, u1: number, v1: number, z0: number, hh: number) => {
    const zb = z0 + 2.2, z1 = z0 + hh, zm = zb + (z1 - zb) * 0.5, wd = u1 - u0;
    const inF = night ? '#FFE9A6' : '#FFF9E8', inS = night ? '#F4CF78' : '#EFE3C8';
    let h = box(u0 - 0.03, v0 - 0.03, u1 + 0.03, v1 + 0.03, z0, zb, CREAM, 1.3);
    h += flat(fy(v1, u0, u1, zb, z1), inF) + flat(fx(u1, v0, v1, zb, z1), inS);
    h += segs([[[u0, v1, zm], [u1, v1, zm]], [[u1, v0, zm], [u1, v1, zm]]], shade(inS, -0.3), 1.2);
    if (buka) {
      // kubah makanan di atas piring: rak bawah dulu, lalu rak atas; makin banyak stok makin penuh
      const n = o.stok < 4 ? 2 : o.stok < 10 ? 4 : 6, rw = Math.min(0.1, wd * 0.125), top = (z1 - zb) * 0.5 * 0.66;
      const kubah = (m: (c: number) => V3, base: number, i: number) => {
        const a: V3[] = [];
        for (let t = 0; t <= 6; t++) { const p = m(Math.cos((t / 6) * Math.PI) * rw); a.push([p[0], p[1], base + Math.sin((t / 6) * Math.PI) * top]); }
        const l = m(-rw * 1.3), r = m(rw * 1.3);
        return poly(a, MAKANAN[i % MAKANAN.length], 1.1) + line([[l[0], l[1], base], [r[0], r[1], base]], '#FFFFFF', 1.5);
      };
      const rak: [number, number][] = n === 2 ? [[0.3, 0], [0.7, 0]] : n === 4 ? [[0.2, 0], [0.5, 0], [0.8, 0], [0.5, 1]] : [[0.2, 0], [0.5, 0], [0.8, 0], [0.2, 1], [0.5, 1], [0.8, 1]];
      rak.forEach(([f, row], i) => (h += kubah((c) => [u0 + wd * f + c, v1, 0], (row ? zm : zb) + 0.8, i)));
      h += kubah((c) => [u1, (v0 + v1) / 2 + c, 0], zb + 0.8, 3) + (n >= 4 ? kubah((c) => [u1, (v0 + v1) / 2 + c, 0], zm + 0.8, 1) : '');
    }
    h += poly(fy(v1, u0, u1, zb, z1), '#BFE6F5', 1.5, ' fill-opacity=".26"') + poly(fx(u1, v0, v1, zb, z1), '#9FD3E8', 1.5, ' fill-opacity=".3"');
    h += poly(ft(z1, u0 - 0.02, v0 - 0.02, u1 + 0.02, v1 + 0.02), CREAM, 1.5);
    h += segs([[[u0 + wd * 0.1, v1, z1 - 2.6], [u0 + wd * 0.22, v1, zb + 3]]], '#FFFFFF', 1.5, 0.85);
    if (!buka) {
      // papan TUTUP merah bertali, tergantung di kaca depan
      const uc = (u0 + u1) / 2, bw = Math.min(0.38, wd / 2 + 0.03), vs = v1 + 0.03, zc = (zb + z1) / 2 - 0.8, ts = bw < 0.375 ? 4.8 : 5;
      h += segs([[[uc - bw + 0.08, vs, zc + 5], [uc - bw + 0.2, v1, z1]], [[uc + bw - 0.08, vs, zc + 5], [uc + bw - 0.2, v1, z1]]], INK, 1);
      h += poly(fy(vs, uc - bw, uc + bw, zc - 5, zc + 5), '#D8412F', 1.4) + tulis('TUTUP', uc, vs, zc - ts / 2, ts, '#FFFDF7', 1.3);
    }
    return h;
  };
  /** gerobak kayu beroda dua (roda seberang mengintip di bawah bak): gagang dorong & kaki penyangga di kiri */
  const gerobak = (u0: number, u1: number) => {
    const v0 = 0.38, v1 = 1.02, uw = u0 + (u1 - u0) * 0.6, zb = 14.5, zt = 30, R = 12;
    let h = rod([[u0, v0 + 0.07, 27], [u0 - 0.3, v0 + 0.07, 33.5]], WOOD_D, 1.7);
    h += roda(uw, v0 - 0.04, R) + rod([[u0 + 0.08, v0, 0], [u0 + 0.08, v0, zb]], WOOD_D, 1.8);
    h += box(u0, v0, u1, v1, zb, zt, WOOD);
    // papan depan dicat krem bergaris merah, bilah kayu di sisi kanan
    h += poly(fy(v1, u0 + 0.08, u1 - 0.08, zb + 2.6, zt - 2.6), CREAM, 1.2) + flat(fy(v1, u0 + 0.08, u1 - 0.08, zb + 5.6, zb + 9.8), RED);
    h += segs([[[u1, v0 + 0.22, zb], [u1, v0 + 0.22, zt]], [[u1, v0 + 0.43, zb], [u1, v0 + 0.43, zt]]], INK, 0.9, 0.4);
    h += rod([[u0 + 0.08, v1, 0], [u0 + 0.08, v1, zb]], WOOD_D, 1.8) + roda(uw, v1 + 0.04, R);
    h += box(u0 - 0.04, v0 - 0.04, u1 + 0.04, v1 + 0.04, zt, zt + 2.5, PLANK);
    h += rod([[u0, v1 - 0.07, 27], [u0 - 0.3, v1 - 0.07, 33.5], [u0 - 0.3, v0 + 0.07, 33.5]], WOOD_D, 1.7);
    return h;
  };
  const TOP = 32.5;
  let h = '';
  if (tahap === 1) {
    // Gerobak Dorong
    h += bayang(0.22, 0.44, 1.86, 1.16);
    h += gerobak(0.3, 1.7);
    h += panci(0.56, 0.7, TOP);
    h += etalase(0.88, 0.46, 1.64, 0.94, TOP, 19);
    h += lentera(1.38, 0.62, TOP + 19);
  } else if (tahap === 2) {
    // Gerobak Beratap: tenda bergaris, lentera gantung di sudut tenda, bangku bulat
    const u0 = 0.86, u1 = 2.08, ra = 0.76, rb = 2.18, va = 0.26, vb = 1.14, zB = 68.5, zF = 61.5, N = 7;
    const zr = (v: number) => zB + ((zF - zB) * (v - va)) / (vb - va);
    h += bayang(0.76, 0.4, 2.24, 1.2) + bayang(0.12, 1.06, 0.5, 1.4);
    // bangku bulat berkaki tiga
    h += rod([[0.2, 1.16, 0], [0.24, 1.18, 11]], WOOD_D, 1.5) + rod([[0.4, 1.16, 0], [0.36, 1.18, 11]], WOOD_D, 1.5) + rod([[0.3, 1.34, 0], [0.3, 1.28, 11]], WOOD_D, 1.5) + tabung(0.3, 1.22, 11, 14, 0.17, PLANK);
    h += gerobak(u0, u1);
    h += rod([[u0 + 0.04, 0.42, TOP], [u0 + 0.04, 0.42, zr(0.42)]], WOOD_D, 1.7) + rod([[u1 - 0.04, 0.42, TOP], [u1 - 0.04, 0.42, zr(0.42)]], WOOD_D, 1.7);
    h += panci(u0 + 0.14, 0.84, TOP, 0.12);
    h += etalase(u0 + 0.46, 0.46, u1 - 0.1, 0.94, TOP, 19);
    h += rod([[u0 + 0.04, 0.98, TOP], [u0 + 0.04, 0.98, zr(0.98)]], WOOD_D, 1.7) + rod([[u1 - 0.04, 0.98, TOP], [u1 - 0.04, 0.98, zr(0.98)]], WOOD_D, 1.7);
    // tenda: lajur merah-krem, rumbai bergelombang di tepi depan & kanan
    for (let i = 0; i < N; i++) { const a = ra + ((rb - ra) * i) / N, b = ra + ((rb - ra) * (i + 1)) / N; h += poly([[a, va, zB], [b, va, zB], [b, vb, zF], [a, vb, zF]], i % 2 ? CREAM : RED, 1.1); }
    for (let i = 0; i < 4; i++) { const a = va + ((vb - va) * i) / 4, b = va + ((vb - va) * (i + 1)) / 4, m = (a + b) / 2; h += poly([[rb, a, zr(a)], [rb, b, zr(b)], [rb, b, zr(b) - 4], [rb, m, zr(m) - 7.6], [rb, a, zr(a) - 4]], shade(i % 2 ? RED : CREAM, -0.24), 1.2); }
    for (let i = 0; i < N; i++) { const a = ra + ((rb - ra) * i) / N, b = ra + ((rb - ra) * (i + 1)) / N; h += poly([[a, vb, zF], [b, vb, zF], [b, vb, zF - 4], [(a + b) / 2, vb, zF - 7.6], [a, vb, zF - 4]], shade(i % 2 ? CREAM : RED, -0.08), 1.2); }
    h += poly([[ra, va, zB], [rb, va, zB], [rb, vb, zF], [ra, vb, zF]], 'none', 1.8);
    h += lentera(ra + 0.04, vb + 0.02, 42.5, 2.4);
  } else {
    // Kedai Kecil: warung papan beratap genteng (bubungan searah v, muka segitiga menghadap pembeli), bangku panjang.
    // Lereng atap kiri nyaris sejajar arah pandang (tidak tampak): tepi kirinya menjauh dari rumah seiring naik.
    const u0 = 0.56, u1 = 2.14, v0 = -0.08, v1 = 0.86, zc = 27, zw = 56, e0 = 0.45, e1 = 2.24, ur = 1.345, zr = 84, rv0 = -0.2, rv1 = 0.98;
    const WALL = '#CC9257', [, wl, wr] = C3(WALL), dalam = night ? '#FFDF94' : '#6E4A2E', GABLE = '#FBE7BF';
    h += bayang(u0 - 0.08, v0 + 0.06, u1 + 0.1, v1 + 0.2) + bayang(0.48, 1.24, 2.02, 1.58) + bayang(-0.16, 0.7, 0.32, 1.12);
    // dinding kanan berjendela & dalam warung (tampak lewat bukaan depan)
    h += poly(fx(u1, v0, v1, 0, zw), wr) + segs([0.16, 0.4, 0.64].map((v) => [[u1, v, 0], [u1, v, zw]] as [V3, V3]), INK, 0.9, 0.35);
    h += poly(fx(u1, 0.2, 0.6, 24.5, 44.5), CREAM, 1.3) + poly(fx(u1, 0.245, 0.555, 27.4, 41.6), night ? '#FFE27A' : '#5E7FA8', 1.1) + segs([[[u1, 0.4, 27.4], [u1, 0.4, 41.6]], [[u1, 0.245, 34.5], [u1, 0.555, 34.5]]], CREAM, 1.3);
    h += poly(fy(v1, u0, u1, zc, zw), dalam, 1.4);
    if (night) h += flat(fy(v1, u0 + 0.1, u1 - 0.1, zc + 3, zc + 16), '#FFF3C2', ' opacity=".6"');
    else h += segs([[[u0 + 0.1, v1, 47], [u1 - 0.1, v1, 47]]], '#4E331F', 1.4) + [0.98, 1.12, 1.26].map((d, i) => poly(fy(v1, u0 + d, u0 + d + 0.09, 47.6, 53), MAKANAN[i], 0.9)).join('');
    // dinding depan bawah, tiang sudut, meja layan
    h += poly(fy(v1, u0, u1, 0, zc), wl) + segs([0.26, 0.52, 0.78, 1.04, 1.3].map((d) => [[u0 + d, v1, 0], [u0 + d, v1, zc]] as [V3, V3]), INK, 0.9, 0.35);
    h += flat(fy(v1, u0 + 0.06, u1 - 0.06, 7, 11.5), RED) + flat(fy(v1, u0 + 0.06, u1 - 0.06, 13.5, 15.5), CREAM);
    h += poly(fy(v1, u0, u0 + 0.1, zc, zw), shade(WOOD_D, 0.1), 1.4) + poly(fy(v1, u1 - 0.1, u1, zc, zw), shade(WOOD_D, 0.1), 1.4);
    h += box(u0 - 0.04, 0.56, u1 + 0.04, 0.98, zc, zc + 3, PLANK);
    // etalase di kiri-tengah, panci kuah di kanan (uapnya naik di samping papan nama, tidak menutupinya)
    h += etalase(0.74, 0.58, 1.46, 0.94, zc + 3, 18);
    h += panci(1.79, 0.8, zc + 3, 0.125);
    // atap: sisi kanan bergenteng, lis tepi, muka segitiga berpapan, bubungan
    const su = (t: number) => ur + (e1 - ur) * t, sz = (t: number) => zr + (zw - zr) * t;
    h += poly([[ur, rv0, zr], [e1, rv0, zw], [e1, rv1, zw], [ur, rv1, zr]], ROOF, 1.7);
    const tiles: [V3, V3][] = [];
    for (let r = 0; r < 5; r++) {
      const t0 = r / 5, t1 = (r + 1) / 5;
      if (r) tiles.push([[su(t0), rv0, sz(t0)], [su(t0), rv1, sz(t0)]]);
      for (let v = rv0 + (r % 2 ? 0.2 : 0.1); v < rv1 - 0.02; v += 0.2) tiles.push([[su(t0), v, sz(t0)], [su(t1), v, sz(t1)]]);
    }
    h += segs(tiles, shade(ROOF, -0.34), 1, 0.9);
    h += poly(fx(e1, rv0, rv1, zw - 3.4, zw), shade(ROOF, -0.34), 1.3);
    h += poly([[e0, rv1, zw], [e1, rv1, zw], [ur, rv1, zr]], GABLE, 1.5);
    h += segs([[[0.8, rv1, zw], [0.8, rv1, zw + 8]], [[ur, rv1, 72], [ur, rv1, zr - 4]], [[1.89, rv1, zw], [1.89, rv1, zw + 8]]], shade(GABLE, -0.25), 1);
    h += rod([[e0 - 0.03, rv1, zw - 1], [ur, rv1, zr + 0.4], [e1 + 0.03, rv1, zw - 1]], shade(ROOF, -0.18), 2.6);
    h += rod([[ur, rv0, zr + 0.8], [ur, rv1, zr + 0.8]], shade(ROOF, 0.16), 2.2);
    // papan nama polos
    h += poly(fy(rv1 + 0.02, ur - 0.43, ur + 0.43, 58.6, 69.2), '#FFFDF7', 1.5) + tulis('KEDAI', ur, rv1 + 0.02, 61.1, 5.5, '#5A3418', 1.4);
    h += lentera(e0 + 0.1, rv1 + 0.02, 39, 3);
    // peti sayur di kiri-depan warung
    h += box(-0.12, 0.74, 0.26, 1.08, 0, 12, PLANK, 1.4) + segs([[[-0.12, 1.08, 6], [0.26, 1.08, 6]], [[0.26, 0.74, 6], [0.26, 1.08, 6]]], INK, 0.9, 0.45);
    h += flat(ft(12, -0.09, 0.77, 0.23, 1.05), '#5E3F27') + disc(-0.02, 0.85, 13, 0.075, '#E0583F', 1) + disc(0.15, 0.84, 13, 0.075, '#7CC57D', 1) + disc(-0.02, 0.98, 13, 0.075, '#F2994A', 1) + disc(0.15, 0.98, 13.4, 0.08, '#E0583F', 1) + disc(0.07, 0.91, 14.8, 0.07, '#7CC57D', 1);
    // bangku panjang
    h += box(0.6, 1.3, 0.7, 1.5, 0, 12.5, WOOD_D, 1.3) + box(1.8, 1.3, 1.9, 1.5, 0, 12.5, WOOD_D, 1.3) + box(0.5, 1.26, 1.98, 1.54, 12.5, 15.5, PLANK);
  }
  const pad = 2.5 * s * k;
  return { h: `<g class="yd-kedai yd-kedai-t${tahap} ${buka ? 'yd-kedai-buka' : 'yd-kedai-tutup'}">${h}${uap}${glow}</g>`, box: [bb[0] - pad, bb[1] - pad, bb[2] + pad, bb[3] + pad] as [number, number, number, number] };
}

YARD_EXTRA.kedai = (g, x, y, tahap, o) => kedaiDraw(g, x, y, tahap, { stok: o?.stok ?? 0, night: !!o?.night }).h;

/** gerobak / kedai untuk panel & kartu (SVG utuh). tahap 1 = gerobak dorong, 2 = gerobak beratap, 3 = kedai kecil */
export function gerobakSVG(tahap: number, o: { stok?: number; night?: boolean } = {}): string {
  const t = 34;
  const g: IsoLite = { s: t / 32, iso: (x: number, y: number) => [(x - y) * t, ((x + y) * t) / 2] };
  const d = kedaiDraw(g, 0, 0, tahap, { stok: o.stok ?? 12, night: !!o.night }, 1.25);
  const [x0, y0, x1, y1] = d.box;
  // kotak pembatas sama untuk semua keadaan (stok & malam) supaya panel tidak bergeser; pendar luar lentera & uap
  // yang sedang naik boleh sedikit keluar kotak (overflow terlihat), jadi kotaknya tetap rapat ke gambar
  return `<svg viewBox="${f1(x0)} ${f1(y0)} ${f1(x1 - x0)} ${f1(y1 - y0)}" style="overflow:visible" aria-hidden="true">${d.h}</svg>`;
}
