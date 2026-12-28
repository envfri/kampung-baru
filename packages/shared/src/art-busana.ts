// Gambar paket konten 31 "Busana": 16 pakaian koin baru di Butik Benang. Tiga setel padu-padan yang senada dengan
// ruangan baru (Senam Pagi › Ruang Olahraga, Montir Cilik › Garasi Bengkel, Kutu Buku › Ruang Belajar) dan empat
// aksesori lepas untuk teras, taman & ruang makan. Orisinal: garis INK, isian datar, warna bisa diganti dari admin.
//
// Koordinat = ruang pet (renderPet): kaki di (0,0), badan x -46..46, y -78..-6, mata di y -46, mulut y -41..-26.
// Baju (slot body) mulai dari garis leher (y -24 di tengah, y -34 di sisi) dan dipotong bentuk badan oleh renderer;
// kaki pet menutup y -13 ke bawah, jadi saku & hiasan baju ada di y -30..-13. Aksesori tidak pernah menutup mata/mulut.
// Barang "dibawa" (hand) ada di sisi kanan x 30..65 supaya tetap di dalam bingkai pet (PET_VIEWBOX, x ≤ 66).
// ID clipPath memakai awalan kbs31-*; bentuknya tidak bergantung warna, jadi ganda di satu halaman tidak masalah.
import { INK, shade, registerWear, type WearDef } from './art';

const r1 = (v: number) => Math.round(v * 10) / 10;
const SW = (w = 2.6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
/** leher bulat baju (sama dengan baju Butik): y -24 di tengah, y -34 di sisi badan */
const NECK = 'M-62 -42Q0 -6 62 -42';
const TEE = `${NECK}V8H-62Z`;
/** leher V berkerah: terbuka sampai y -15 */
const VNECK = 'M-62 -42Q-30 -30 -11 -27L0 -15L11 -27Q30 -30 62 -42';
const VTEE = `${VNECK}V8H-62Z`;
const within = (id: string, d: string, inner: string) => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
/** garis berwarna berbingkai tinta (tali, gagang, pipa) */
const tube = (d: string, col: string, w: number, ink = 2.8) =>
  `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${r1(w + ink)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** lengan pendek yang mengintip dari belakang badan (body.back), manset berwarna */
const sleeves = (fill: string, cuff: string, extra = '') =>
  [-1, 1].map((k) => `<g transform="scale(${k} 1)"><path d="M38 -33Q56 -34 55 -21Q52 -14 40 -16Z" fill="${fill}" ${SW(2.6)}/><path d="M54.2 -25.5Q51 -16 45 -15.4" fill="none" stroke="${cuff}" stroke-width="3.4" stroke-linecap="round"/>${extra}</g>`).join('');
/** kerah kemeja: dua lidah runcing di atas leher V */
const lapels = (fill: string) =>
  [-1, 1].map((k) => `<path d="M${k * 34} -32.5Q${k * 20} -27.5 ${k * 11} -27L${k * 1} -15.5L${k * 8} -14Q${k * 16} -19 ${k * 34} -26Z" fill="${fill}" ${SW(2.2)}/>`).join('');
const button = (x: number, y: number, fill: string, r = 1.8) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="${INK}" stroke-width="1.2"/>`;
/** tetes air kecil */
const drop = (x: number, y: number, k = 1) => `<path d="M${x} ${y}q${r1(-2.6 * k)} ${r1(4.4 * k)} 0 ${r1(6.4 * k)}q${r1(2.6 * k)} ${r1(-2 * k)} 0 ${r1(-6.4 * k)}Z" fill="#8FD0F0" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/>`;
/** bunga lima kelopak */
const flower = (x: number, y: number, r: number, petal: string, mid: string, sw = 1.1) =>
  `<g transform="translate(${x} ${y})">${[0, 72, 144, 216, 288].map((a) => `<ellipse cx="0" cy="${r1(-r * 0.62)}" rx="${r1(r * 0.42)}" ry="${r1(r * 0.6)}" transform="rotate(${a})" fill="${petal}" stroke="${INK}" stroke-width="${sw}"/>`).join('')}<circle r="${r1(r * 0.34)}" fill="${mid}" stroke="${INK}" stroke-width="${r1(sw * 0.8)}"/></g>`;
/** roda gigi kecil (lencana bengkel) */
function cog(x: number, y: number, r: number, fill: string, hole: string) {
  let d = '';
  const n = 8;
  for (let i = 0; i < n * 2; i++) {
    const a0 = ((i - 0.5) / (n * 2)) * Math.PI * 2, a1 = ((i + 0.5) / (n * 2)) * Math.PI * 2, rr = i % 2 ? r : r * 0.74;
    d += `${i ? 'L' : 'M'}${r1(x + Math.cos(a0) * rr)} ${r1(y + Math.sin(a0) * rr)}L${r1(x + Math.cos(a1) * rr)} ${r1(y + Math.sin(a1) * rr)}`;
  }
  return `<path d="${d}Z" fill="${fill}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><circle cx="${x}" cy="${y}" r="${r1(r * 0.34)}" fill="${hole}" stroke="${INK}" stroke-width="1"/>`;
}

const BUSANA_WEAR: Record<string, WearDef> = {
  /* ================================================================ */
  /* Setel "Senam Pagi" (Ruang Olahraga)                               */
  /* ================================================================ */

  /* jaket training: kerah tegak, ritsleting, dua garis di sisi badan, lambang matahari terbit */
  jakettraining: {
    label: 'Jaket training', slot: 'body', colors: { main: '#27A39B', accent: '#FFFDF7', trim: '#F2C230' },
    draw: (c) => {
      let side = '';
      for (const k of [-1, 1]) side += `<path d="M${k * 42} -39Q${k * 42.5} -24 ${k * 31} -7M${k * 36.4} -38Q${k * 36.9} -24 ${k * 25.4} -8" fill="none" stroke="${c.accent}" stroke-width="2.6"/>`;
      let o = within('kbs31-jaket', TEE, `<rect x="-62" y="-50" width="124" height="60" fill="${c.main}"/>${side}`);
      // ritsleting
      o += `<path d="M0 -22V6" stroke="${INK}" stroke-width="3.8"/><path d="M0 -22V6" stroke="${shade(c.accent, -0.1)}" stroke-width="1.8" stroke-dasharray="1.5 1.5"/>`;
      // kerah tegak bergaris
      o += `<path d="${NECK}L62 -36Q0 0 -62 -36Z" fill="${shade(c.main, -0.2)}" ${SW(2.2)}/><path d="M-62 -39Q0 -3 62 -39" fill="none" stroke="${c.accent}" stroke-width="1.6"/>`;
      o += `<path d="M0 -24.6V-17.4" stroke="${INK}" stroke-width="1.8"/><rect x="-2.2" y="-17.8" width="4.4" height="5.8" rx="1.7" fill="${c.trim}" ${SW(1.3)}/>`;
      // lambang matahari terbit di dada
      o += `<path d="M-29 -17.6l-1.5 -1.2M-24.4 -19.4v-1.4M-19.8 -17.6l1.5 -1.2" stroke="${c.trim}" stroke-width="1.5" stroke-linecap="round"/>`;
      o += `<path d="M-27.8 -14.4A3.4 3.4 0 0 1 -21 -14.4Z" fill="${c.trim}" ${SW(1.2)}/>`;
      return o;
    },
    back: (c) => sleeves(c.main, c.accent),
  },

  /* ikat kepala handuk: pita tebal bergaris tiga, ujungnya mengikuti lengkung kepala */
  ikatsenam: {
    label: 'Ikat kepala senam', slot: 'head', colors: { main: '#FFFDF7', accent: '#27A39B', trim: '#F2C230' },
    draw: (c) => {
      const band = 'M-32.2 -66.8Q0 -80.4 32.2 -66.8L39.6 -55.6Q0 -67.2 -39.6 -55.6Z';
      return `<path d="${band}" fill="${c.main}"/>` +
        within('kbs31-ikat', band, `<path d="M-44 -58Q0 -75.4 44 -58" fill="none" stroke="${c.accent}" stroke-width="3.8"/><path d="M-44 -54.8Q0 -72.2 44 -54.8M-44 -61.2Q0 -78.6 44 -61.2" fill="none" stroke="${c.trim}" stroke-width="1.3"/>`) +
        `<path d="${band}" fill="none" ${SW(2.8)}/>`;
    },
  },

  /* handuk kecil dikalungkan: melingkar dari belakang leher, kedua ujungnya menjuntai di dada, bergaris & berumbai */
  handukleher: {
    label: 'Handuk leher', slot: 'neck', colors: { main: '#FFFDF7', accent: '#27A39B' },
    draw: (c) => {
      let o = '';
      for (const k of [-1, 1]) {
        const yb = k < 0 ? -4.8 : -8; // ujung kiri sedikit lebih panjang
        const d = `M${k * 44.6} -38.4Q${k * 26} -27.6 ${k * 5} -25.2Q${k * 2.2} -25 ${k * 2.4} -22L${k * 3} ${yb}Q${k * 9.5} ${yb + 2.2} ${k * 16} ${yb - 0.4}L${k * 15.4} -17.6Q${k * 15.6} -20.2 ${k * 19} -21.2Q${k * 33} -25.4 ${k * 44.6} -33.2Z`;
        let fr = '';
        for (let i = 0; i < 5; i++) fr += `M${k * (4.4 + i * 2.7)} ${r1(yb + 1 + Math.sin((i / 4) * Math.PI) * 1.2)}v3`;
        o += `<path d="${fr}" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/><path d="${fr}" stroke="${c.main}" stroke-width="1.2" stroke-linecap="round"/>`;
        o += `<path d="${d}" fill="${c.main}" ${SW(2.4)}/>`;
        o += `<path d="M${k * 3.4} ${yb - 7.6}Q${k * 9.5} ${yb - 5.8} ${k * 15.4} ${yb - 8}" fill="none" stroke="${c.accent}" stroke-width="2.8"/><path d="M${k * 3.4} ${yb - 3.6}Q${k * 9.5} ${yb - 1.8} ${k * 15.6} ${yb - 4.2}" fill="none" stroke="${c.accent}" stroke-width="1.3"/>`;
        // lipatan di tekukan
        o += `<path d="M${k * 15.2} -18.4Q${k * 9} -21 ${k * 4.2} -23.4" fill="none" stroke="${shade(c.main, -0.2)}" stroke-width="1.4" stroke-linecap="round"/>`;
      }
      return o;
    },
  },

  /* barbel mini: dua piringan warna & gagang, diangkat di samping */
  barbelgenggam: {
    label: 'Barbel mini', slot: 'hand', colors: { main: '#E86A52', accent: '#C9D1DC' },
    draw: (c) => {
      const plate = (x: number, w: number, h: number, fill: string) => `<rect x="${x}" y="${-h / 2}" width="${w}" height="${h}" rx="2.6" fill="${fill}" ${SW(2.2)}/>`;
      return `<path d="M47.4 -73.4l-1.8 -4M54.6 -75.6l0.4 -4.4M61.6 -72.4l2.4 -3.6" stroke="${c.main}" stroke-width="2" stroke-linecap="round"/>` +
        `<g transform="translate(50.4 -47) rotate(-68)">` +
        `<rect x="-17" y="-2.6" width="34" height="5.2" rx="2" fill="${c.accent}" ${SW(2)}/>` +
        plate(-19.5, 4, 12, shade(c.main, -0.18)) + plate(-15.8, 7.4, 20, c.main) + plate(15.5, 4, 12, shade(c.main, -0.18)) + plate(8.4, 7.4, 20, c.main) +
        `<path d="M-13.6 -6.4v5M10.6 -6.4v5" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>` +
        `<path d="M-4.6 -2.6v5.2M-1.6 -2.6v5.2M1.4 -2.6v5.2M4.4 -2.6v5.2" stroke="${shade(c.accent, -0.3)}" stroke-width="1"/></g>`;
    },
  },

  /* ================================================================ */
  /* Setel "Montir Cilik" (Garasi Bengkel)                             */
  /* ================================================================ */

  /* wearpack: kerah, ritsleting, saku berlidah jingga, label nama, noda oli; kain lap menjuntai di pinggul */
  wearpackmontir: {
    label: 'Wearpack montir', slot: 'body', colors: { main: '#3F5F8A', accent: '#F28C28', patch: '#FFFDF7' },
    draw: (c) => {
      let o = `<path d="${VTEE}" fill="${c.main}"/>`;
      // jahitan bahu & noda oli
      o += `<path d="M-62 -36.6Q-36 -27 -20 -24.4M62 -36.6Q36 -27 20 -24.4" fill="none" stroke="${shade(c.main, 0.28)}" stroke-width="1.1" stroke-dasharray="2.2 1.8"/>`;
      o += `<path d="M34 -19q3 -2.4 5 0.4q2.6 1.2 0.6 3.8q-2.6 2.2 -4.8 0.2q-3 -1.6 -0.8 -4.4Z" fill="${INK}" opacity=".34"/><circle cx="39.6" cy="-12" r="1.2" fill="${INK}" opacity=".34"/>`;
      o += `<path d="${VNECK}" fill="none" ${SW(2.6)} stroke-linecap="round"/>`;
      // ritsleting dari leher V ke bawah
      o += `<path d="M0 -15V6" stroke="${INK}" stroke-width="3.8"/><path d="M0 -15V6" stroke="${shade(c.patch, -0.14)}" stroke-width="1.8" stroke-dasharray="1.5 1.5"/><rect x="-2.2" y="-15.4" width="4.4" height="5.6" rx="1.7" fill="${c.accent}" ${SW(1.3)}/>`;
      // saku dada berlidah jingga (kiri layar)
      o += `<path d="M-31 -22.4H-17.6V-13.4Q-24.3 -11.4 -31 -13.4Z" fill="${shade(c.main, -0.12)}" ${SW(1.7)}/><path d="M-31.6 -22.6H-17V-18.6Q-24.3 -16.6 -31.6 -18.6Z" fill="${c.accent}" ${SW(1.6)}/>`;
      // label nama (kanan layar)
      o += `<g transform="rotate(8 24.4 -19)"><rect x="17.4" y="-22.6" width="14" height="7.4" rx="2.4" fill="${c.patch}" ${SW(1.5)}/><path d="M20.4 -18.9h5.2" stroke="${c.accent}" stroke-width="1.8" stroke-linecap="round"/><circle cx="28.4" cy="-18.9" r="1.1" fill="${c.main}"/></g>`;
      return o + lapels(shade(c.main, -0.16));
    },
    over: () => `<path d="M-41 -15.4L-47.6 -1.2L-41.4 1L-36.8 -5.6L-34.6 -14Z" fill="#E0583F" ${SW(2)}/><path d="M-43.6 -4.4l2.6 1M-40.6 -10l2.4 0.8" stroke="#FFFDF7" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="-38" cy="-15" rx="4.6" ry="2.6" fill="${INK}"/>`,
    back: (c) => sleeves(c.main, c.accent),
  },

  /* topi kerja: kubah berpanel, pet melengkung ke depan, lencana roda gigi */
  topimontir: {
    label: 'Topi montir', slot: 'head', colors: { main: '#3F5F8A', accent: '#F28C28' },
    draw: (c) => {
      let o = `<path d="M-33 -68Q-36 -102 0 -102Q36 -102 33 -68Q0 -76 -33 -68Z" fill="${c.main}" ${SW(3)}/>`;
      o += `<path d="M-16 -99Q-21 -86 -21 -72M16 -99Q21 -86 21 -72" fill="none" stroke="${shade(c.main, -0.22)}" stroke-width="1.5"/>`;
      o += `<circle cx="0" cy="-102.4" r="3.2" fill="${c.accent}" ${SW(1.8)}/>`;
      // pet (lidah topi) mengarah ke depan
      o += `<path d="M-33.6 -69Q0 -78.6 33.6 -69Q25 -57 0 -56Q-25 -57 -33.6 -69Z" fill="${c.accent}" ${SW(2.8)}/>`;
      o += `<path d="M-25.6 -65.6Q0 -73 25.6 -65.6" fill="none" stroke="${shade(c.accent, -0.26)}" stroke-width="1.5" stroke-linecap="round"/>`;
      return o + cog(0, -86.6, 8.4, '#E6EDF2', c.main);
    },
  },

  /* kacamata pelindung: satu lensa bening lebar, bingkai jingga, tali karet */
  kacamatabengkel: {
    label: 'Kacamata bengkel', slot: 'face', colors: { main: '#F28C28', accent: '#BFE3F5' },
    draw: (c) => {
      const lens = 'M-27.4 -52.6Q-27.6 -57.4 -22.6 -57.4H22.6Q27.6 -57.4 27.4 -52.6L26.2 -43.6Q25.2 -37.2 18.6 -37.2H9.4Q5 -37.2 2.6 -40.8Q0 -43.6 -2.6 -40.8Q-5 -37.2 -9.4 -37.2H-18.6Q-25.2 -37.2 -26.2 -43.6Z';
      return tube('M-43 -49.6H-27M27 -49.6H43', shade(c.main, -0.3), 4.2, 2.4) +
        `<path d="${lens}" fill="${c.accent}" fill-opacity=".3" ${SW(2.6)}/>` +
        `<path d="M-23 -54.6H23" stroke="${c.main}" stroke-width="3.4" stroke-linecap="round"/>` +
        `<path d="M-24.6 -51.4L-23.6 -44Q-22.8 -39.9 -18.4 -39.9H-9.6Q-6.4 -39.9 -4.6 -42.6M24.6 -51.4L23.6 -44Q22.8 -39.9 18.4 -39.9H9.6Q6.4 -39.9 4.6 -42.6" fill="none" stroke="${c.main}" stroke-width="1.7" stroke-linecap="round"/>` +
        `<path d="M-20.6 -49.6l3.6 -3.4M-15.8 -49.2l2.2 -2.1M9.6 -49.6l3.6 -3.4" stroke="#FFFFFF" stroke-width="1.7" stroke-linecap="round" opacity=".9"/>`;
    },
  },

  /* kunci inggris: kepala berahang miring dengan roda penyetel bergerigi, gagang berbalut karet jingga */
  kunciinggris: {
    label: 'Kunci inggris', slot: 'hand', colors: { main: '#C9D1DC', accent: '#F28C28' },
    draw: (c) =>
      `<g transform="translate(43.6 -19) rotate(6)">` +
      `<path d="M-3.6 -44L-3.2 -3.4Q0 1 3.2 -3.4L3.6 -44Z" fill="${c.main}" ${SW(2.4)}/>` +
      `<path d="M-3.9 -25H3.9L3.5 -4Q0 0.4 -3.5 -4Z" fill="${c.accent}" ${SW(2)}/><path d="M-3.4 -20h6.8M-3.4 -15h6.8M-3.4 -10h6.8" stroke="${shade(c.accent, -0.3)}" stroke-width="1.2"/>` +
      `<circle cx="0" cy="-33" r="1.5" fill="${shade(c.main, -0.34)}"/>` +
      // kepala: rahang terbuka miring ke kanan atas, roda penyetel di bawahnya
      `<g transform="rotate(32 0 -54)"><path d="M-4.6 -64.4A11.4 11.4 0 1 0 4.6 -64.4L4.6 -56.4Q0 -53 -4.6 -56.4Z" fill="${c.main}" ${SW(2.6)}/>` +
      `<rect x="-4.4" y="-51.6" width="8.8" height="4.6" rx="1.4" fill="${shade(c.main, -0.3)}" ${SW(1.3)}/><path d="M-2.2 -51.2v3.8M0 -51.2v3.8M2.2 -51.2v3.8" stroke="${INK}" stroke-width=".9"/>` +
      `<path d="M-8.4 -59.6q-1.8 2.6 -1.8 5.8" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".85"/></g></g>`,
  },

  /* ================================================================ */
  /* Setel "Kutu Buku" (Ruang Belajar)                                 */
  /* ================================================================ */

  /* kardigan rajut terbuka di atas kemeja berkerah & dasi pita, saku berisi pensil */
  kardiganbuku: {
    label: 'Kardigan kutu buku', slot: 'body', colors: { main: '#9A4B63', accent: '#F2C230', shirt: '#FFF6E0' },
    draw: (c) => {
      const E = (k: number) => `M${k * 62} -42Q${k * 34} -30 ${k * 18} -27.4Q${k * 7.4} -21 ${k * 6} 8`;
      const rib = shade(c.main, 0.3);
      let knit = '';
      for (let y = -32, r = 0; y <= -8; y += 6, r++) for (let x = -44 + (r % 2) * 4; x <= 44; x += 8) if (Math.abs(x) > 12) knit += `M${x - 2} ${y - 1.6}L${x} ${y + 1}L${x + 2} ${y - 1.6}`;
      // kemeja: kerah, garis kancing, dasi pita
      let o = `<path d="${TEE}" fill="${c.shirt}"/><path d="M0 -15V6" stroke="${shade(c.shirt, -0.22)}" stroke-width="1.3"/><circle cx="0" cy="-11.4" r="1.1" fill="${INK}"/><circle cx="0" cy="-7.4" r="1.1" fill="${INK}"/>` + lapels(c.shirt);
      o += `<path d="M0 -20.4L-5.4 -23.8V-17ZM0 -20.4L5.4 -23.8V-17Z" fill="${c.accent}" ${SW(1.4)}/><circle cx="0" cy="-20.4" r="1.7" fill="${shade(c.accent, -0.22)}" stroke="${INK}" stroke-width="1.1"/>`;
      // dua sisi kardigan + lis rib di tepinya
      o += within('kbs31-kardigan', `${E(-1)}H-62Z${E(1)}H62Z`, `<rect x="-62" y="-50" width="124" height="60" fill="${c.main}"/><path d="${knit}" fill="none" stroke="${shade(c.main, -0.16)}" stroke-width="1" stroke-linejoin="round"/>`);
      for (const k of [-1, 1]) o += `<path d="${E(k)}" fill="none" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="${E(k)}" fill="none" stroke="${rib}" stroke-width="3.4" stroke-linejoin="round"/>`;
      o += button(7.4, -15.4, c.accent, 1.5) + button(6.6, -10, c.accent, 1.5);
      // saku dengan pensil & pembatas buku
      o += `<path d="M22.4 -26.6L24.6 -15" stroke="${INK}" stroke-width="4.2" stroke-linecap="round"/><path d="M22.4 -26.6L24.6 -15" stroke="${c.accent}" stroke-width="2.2" stroke-linecap="round"/><path d="M22.1 -27.8l0.5 2.4" stroke="#F49AB6" stroke-width="2.2" stroke-linecap="round"/>`;
      o += `<path d="M27.4 -24.6h3.4v8h-3.4Z" fill="#7FC4E8" ${SW(1.2)}/>`;
      o += `<path d="M18.4 -20.6H32.4V-12.6Q25.4 -10.6 18.4 -12.6Z" fill="${shade(c.main, -0.14)}" ${SW(1.7)}/><path d="M18.4 -18H32.4" stroke="${rib}" stroke-width="1.2"/>`;
      return o;
    },
    back: (c) => sleeves(c.main, shade(c.main, 0.3)),
  },

  /* kacamata baca: bingkai kotak membulat, tali manik menjuntai ke leher */
  kacamatabaca: {
    label: 'Kacamata baca', slot: 'face', colors: { main: '#8A5A36', accent: '#F2C230' },
    draw: (c) => {
      let o = '';
      for (const k of [-1, 1]) {
        const cord = `M${k * 26.6} -47Q${k * 40.5} -45 ${k * 39.4} -34Q${k * 38.6} -28.6 ${k * 34.6} -26`;
        o += `<path d="${cord}" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/><path d="${cord}" fill="none" stroke="${c.accent}" stroke-width="1.7" stroke-linecap="round" stroke-dasharray="0.2 3"/>`;
      }
      o += `<path d="M-5 -47.6q5 -3.6 10 0" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="M-5 -47.6q5 -3.6 10 0" fill="none" stroke="${c.main}" stroke-width="2.2" stroke-linecap="round"/>`;
      for (const k of [-1, 1]) {
        o += `<rect x="${k * 15.6 - 10.6}" y="-55.4" width="21.2" height="18.2" rx="5.6" fill="#FFFFFF" fill-opacity=".26" stroke="${INK}" stroke-width="4.8"/><rect x="${k * 15.6 - 10.6}" y="-55.4" width="21.2" height="18.2" rx="5.6" fill="none" stroke="${c.main}" stroke-width="2.4"/>`;
        o += `<path d="M${k * 15.6 - 6.4} -50.4q1.4 -2 3.8 -2.4" fill="none" stroke="#FFFFFF" stroke-width="1.5" stroke-linecap="round" opacity=".9"/>`;
      }
      return o;
    },
  },

  /* tudung buku: buku cerita terbuka ditelungkupkan di kepala seperti atap, pita pembatas menjuntai */
  tudungbuku: {
    label: 'Tudung buku', slot: 'head', colors: { main: '#D94F4F', accent: '#F2C230', page: '#FFF6E0' },
    draw: (c) => {
      // titik di sampul: u sepanjang punggung buku › tepi luar, v dari tepi depan › tepi belakang
      const pt = (k: number, u: number, v: number) => `${r1(k * 43 * u - k * 5 * u * v)} ${r1(-96 + 25 * u - (12 + 2 * u) * v)}`;
      let o = '';
      // pita pembatas menjuntai dari sela halaman
      o += `<path d="M22.6 -80L26.4 -61.4L22.8 -64.4L20.2 -60L17.4 -78Z" fill="${c.accent}" ${SW(1.8)}/>`;
      for (const k of [-1, 1]) {
        // tebal halaman di bawah tepi depan sampul
        o += `<path d="M0 -96.4L${k * 41.6} -72.2L${k * 40} -66.4L0 -89.6Z" fill="${c.page}" ${SW(2.2)}/><path d="M${k * 3} -92.4L${k * 40.6} -70.2M${k * 3} -90.6L${k * 40.2} -68.4" stroke="${shade(c.page, -0.2)}" stroke-width=".9"/>`;
        // sampul
        o += `<path d="M${pt(k, 0, 1)}L${pt(k, 1, 1)}L${pt(k, 1, 0)}L${pt(k, 0, 0)}Z" fill="${k < 0 ? c.main : shade(c.main, -0.1)}" ${SW(2.8)}/>`;
      }
      // label judul di sampul kiri, bintang emas di sampul kanan
      o += `<path d="M${pt(-1, 0.3, 0.74)}L${pt(-1, 0.8, 0.74)}L${pt(-1, 0.8, 0.26)}L${pt(-1, 0.3, 0.26)}Z" fill="${c.page}" ${SW(1.3)}/><path d="M${pt(-1, 0.38, 0.5)}L${pt(-1, 0.72, 0.5)}" stroke="${shade(c.main, -0.1)}" stroke-width="1.5" stroke-linecap="round"/>`;
      o += `<path d="M24 -89.4l1.7 3.5 3.8 0.5-2.8 2.7 0.7 3.8-3.4-1.8-3.4 1.8 0.7-3.8-2.8-2.7 3.8-0.5Z" fill="${c.accent}" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round" transform="rotate(30 24 -84)"/>`;
      // punggung buku
      o += `<path d="M0 -108V-96" stroke="${INK}" stroke-width="6.6" stroke-linecap="round"/><path d="M0 -108V-96" stroke="${shade(c.main, -0.28)}" stroke-width="3.4" stroke-linecap="round"/>`;
      return o;
    },
  },

  /* setumpuk buku (empat, warna-warni) diikat sabuk, apel merah di atasnya */
  bukujinjing: {
    label: 'Setumpuk buku', slot: 'hand', colors: { main: '#4F86C6', accent: '#8A5A36', page: '#FFF6E0' },
    draw: (c) => {
      const book = (x: number, y: number, w: number, h: number, fill: string) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="1.8" fill="${fill}" ${SW(2.2)}/><path d="M${r1(x + w - 5.4)} ${r1(y + 1.9)}h3.6v${r1(h - 3.8)}h-3.6" fill="${c.page}" stroke="${INK}" stroke-width="1"/><path d="M${r1(x + 3.4)} ${r1(y + 1.2)}v${r1(h - 2.4)}" stroke="${shade(fill, -0.26)}" stroke-width="1.3"/>`;
      return `<g transform="translate(-1.8 0) rotate(-4 50 -30)">` +
        book(35.6, -32, 28.6, 11, '#E9B44C') + book(37.8, -42.4, 25.4, 10.4, c.main) + book(36, -52.6, 28, 10.2, '#5FB36A') + book(38.4, -62.2, 24.4, 9.6, '#B58BD9') +
        // sabuk pengikat & gesper
        `<path d="M48 -62.8V-20.4" stroke="${INK}" stroke-width="5.4"/><path d="M48 -62.8V-20.4" stroke="${c.accent}" stroke-width="2.8"/><rect x="45" y="-45.2" width="6" height="5.6" rx="1.2" fill="${c.page}" ${SW(1.3)}/>` +
        // apel merah
        `<g transform="translate(-0.6 -11.6)"><path d="M50.4 -61.6Q44 -64.6 43.2 -58Q43 -52 48 -50.6Q50.4 -51.6 52.8 -50.6Q57.8 -52 57.6 -58Q56.8 -64.6 50.4 -61.6Z" fill="#E0583F" ${SW(2)}/><path d="M50.4 -61.4Q50.2 -65 52.6 -66.4" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round"/><path d="M52.4 -65.4Q56.6 -68 58 -64.4Q54.6 -62.6 52.4 -65.4Z" fill="#5FB36A" ${SW(1.2)}/><path d="M46 -58.4q0.4 -2 2 -2.6" fill="none" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" opacity=".85"/></g></g>`;
    },
  },

  /* ================================================================ */
  /* Aksesori lepas: teras, taman, ruang makan                         */
  /* ================================================================ */

  /* topi anyaman pandan bertepi lebar, pita & bunga kamboja */
  topipandan: {
    label: 'Topi anyaman pandan', slot: 'head', colors: { main: '#EBCB86', accent: '#E86A52', bunga: '#FFFDF7' },
    draw: (c) => {
      const brim = 'M-52 -66Q-46 -78 -24 -79Q0 -81 24 -79Q46 -78 52 -66Q40 -58.6 20 -60Q0 -62.6 -20 -60Q-40 -58.6 -52 -66Z';
      const crown = 'M-28 -74Q-31 -103 0 -103Q31 -103 28 -74Q0 -80 -28 -74Z';
      let wv = '';
      for (let i = -8; i <= 8; i++) wv += `M${i * 8} -106L${i * 8 + 26} -56M${i * 8} -106L${i * 8 - 26} -56`;
      const weave = `<path d="${wv}" stroke="${shade(c.main, -0.2)}" stroke-width="1.1"/>`;
      return `<path d="${brim}" fill="${shade(c.main, -0.07)}"/>` + within('kbs31-pandan-b', brim, weave) + `<path d="${brim}" fill="none" ${SW(3)}/>` +
        `<path d="${crown}" fill="${c.main}"/>` + within('kbs31-pandan-c', crown, weave) + `<path d="${crown}" fill="none" ${SW(3)}/>` +
        // pita
        `<path d="M-28.6 -80.6Q0 -86.6 28.6 -80.6L28 -74Q0 -80 -28 -74Z" fill="${c.accent}" ${SW(2.2)}/>` +
        `<path d="M-19 -83.4L-27 -68.4L-21.6 -67.6L-18.4 -73Z" fill="${c.accent}" ${SW(1.8)}/>` +
        flower(-19, -82, 7.4, c.bunga, '#F2C230');
    },
  },

  /* celemek berkebun: kanvas hijau, saku kulit lebar berisi sekop kecil & tunas */
  celemekkebun: {
    label: 'Celemek berkebun', slot: 'body', colors: { main: '#7FA65A', accent: '#C98B4A', sekop: '#D9DEE6' },
    draw: (c) => {
      const bib = 'M-22 -27.4Q0 -24.4 22 -27.4L23 -19.4Q40 -16.4 62 -22.6V8H-62V-22.6Q-40 -16.4 -23 -19.4Z';
      let o = '';
      // tali bahu
      for (const k of [-1, 1]) o += tube(`M${k * 19} -27Q${k * 32} -31.6 ${k * 44} -35.6`, c.accent, 2.6, 2.6);
      o += `<path d="${bib}" fill="${c.main}"/><path d="M-19.6 -24.4Q0 -21.6 19.6 -24.4" fill="none" stroke="${shade(c.main, -0.22)}" stroke-width="1.2" stroke-dasharray="2.4 1.8"/><path d="${bib}" fill="none" ${SW(2.4)} stroke-linecap="round"/>`;
      // sekop kecil: bilah mengilap mencuat dari saku
      o += `<path d="M-17 -16.6Q-17.8 -23.6 -12.4 -28.6Q-7 -23.6 -7.8 -16.6Z" fill="${c.sekop}" ${SW(1.7)}/><path d="M-12.4 -25.8V-17" stroke="${shade(c.sekop, -0.26)}" stroke-width="1.2"/>`;
      // tunas berdaun dua
      o += `<path d="M11.6 -16Q12 -19.4 11.4 -22" fill="none" stroke="${INK}" stroke-width="3.4" stroke-linecap="round"/><path d="M11.6 -16Q12 -19.4 11.4 -22" fill="none" stroke="#3E8E4E" stroke-width="1.6" stroke-linecap="round"/>`;
      o += `<path d="M11.4 -21.6Q5 -26.6 4 -19.6Q7.8 -17 11.4 -21.2Z" fill="#8FD67F" ${SW(1.4)}/><path d="M11.6 -22.2Q17.6 -28.4 20 -21.2Q16 -17.8 11.6 -21.8Z" fill="#5DB36A" ${SW(1.4)}/>`;
      // saku lebar dari kulit, berjahit
      o += `<path d="M-20 -18Q0 -15.4 20 -18V6H-20Z" fill="${c.accent}" ${SW(2)}/><path d="M-18 -14.8Q0 -12.4 18 -14.8" fill="none" stroke="${shade(c.accent, 0.4)}" stroke-width="1.1" stroke-dasharray="2 1.6"/><path d="M0 -16.6V6" stroke="${shade(c.accent, -0.28)}" stroke-width="1.4"/>`;
      return o;
    },
  },

  /* serbet makan: kain putih bertepi kotak-kotak merah diikat di leher, sulaman sendok & garpu */
  serbetmakan: {
    label: 'Serbet makan', slot: 'neck', colors: { main: '#FFFDF7', accent: '#E0583F' },
    draw: (c) => {
      const cloth = 'M-15 -25.8Q0 -21.6 15 -25.8Q19.6 -15 21.2 -6.4Q15.8 -2.6 10.6 -5.2Q5.4 -1.4 0 -4.4Q-5.4 -1.4 -10.6 -5.2Q-15.8 -2.6 -21.2 -6.4Q-19.6 -15 -15 -25.8Z';
      let o = '', grid = '';
      // tali pengikat ke belakang leher
      for (const k of [-1, 1]) o += tube(`M${k * 14} -25.8Q${k * 28} -28.6 ${k * 41} -34`, c.accent, 1.8, 2.2);
      for (let x = -20; x <= 20; x += 4) grid += `M${x} -13V0`;
      o += `<path d="${cloth}" fill="${c.main}"/>`;
      o += within('kbs31-serbet', cloth, `<path d="M-26 -12.4Q0 -8.4 26 -12.4V2H-26Z" fill="${c.accent}" opacity=".2"/><path d="${grid}M-26 -12.4Q0 -8.4 26 -12.4M-26 -8.4Q0 -4.4 26 -8.4" fill="none" stroke="${c.accent}" stroke-width="1.3"/>`);
      // lipatan atas (terselip)
      o += `<path d="M-15 -25.8Q0 -21.6 15 -25.8L13.6 -22Q0 -18.4 -13.6 -22Z" fill="${shade(c.main, -0.1)}" ${SW(1.6)}/>`;
      // sulaman garpu & sendok
      o += `<path d="M-4.4 -13.4V-16.6M-6 -19.6v2q0 1.2 1.6 1.2q1.6 0 1.6 -1.2v-2M-4.4 -19.6v2.6" fill="none" stroke="${c.accent}" stroke-width="1.2" stroke-linecap="round"/>`;
      o += `<path d="M4.4 -13.4V-16" stroke="${c.accent}" stroke-width="1.2" stroke-linecap="round"/><ellipse cx="4.4" cy="-17.8" rx="1.8" ry="2.2" fill="${c.accent}"/>`;
      return o + `<path d="${cloth}" fill="none" ${SW(2.4)}/>`;
    },
  },

  /* gembor mini: penyiram tanaman mengerucut, corong panjang berkepala lubang-lubang, tetes air */
  gemborjinjing: {
    label: 'Gembor mini', slot: 'hand', colors: { main: '#7FC4E8', accent: '#F2C230' },
    draw: (c) =>
      // gagang lengkung (di belakang badan gembor)
      tube('M39.6 -47Q38.6 -60 45.4 -60Q52.2 -60 51.2 -47', shade(c.main, -0.24), 2.8, 2.6) +
      // corong panjang
      `<path d="M48.9 -29.9L57.9 -51.6L61.3 -50.4L54.5 -27.9Z" fill="${c.main}" ${SW(2.2)}/>` +
      // badan mengerucut ke atas
      `<path d="M38.4 -47H52.4L54.4 -24.4Q43.7 -20.6 33 -24.4Z" fill="${c.main}" ${SW(2.6)}/>` +
      `<path d="M37.6 -42.8H52.8" stroke="${shade(c.main, -0.24)}" stroke-width="1.6"/><path d="M37.2 -38.6L36 -27.4" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" opacity=".75"/>` +
      `<ellipse cx="45.4" cy="-47" rx="7" ry="2.3" fill="${shade(c.main, -0.32)}" ${SW(2)}/>` +
      flower(44.6, -33, 5.4, '#FFFDF7', c.accent, 0.9) +
      // kepala corong & tetes air
      `<g transform="rotate(19.7 60 -52.4)"><ellipse cx="60" cy="-52.4" rx="4.8" ry="2.5" fill="${c.accent}" ${SW(1.8)}/><circle cx="58" cy="-52.4" r=".7" fill="${INK}"/><circle cx="60" cy="-52.4" r=".7" fill="${INK}"/><circle cx="62" cy="-52.4" r=".7" fill="${INK}"/></g>` +
      drop(62.8, -47.2, 0.8) + drop(59.8, -41, 0.66) + drop(63.6, -37.4, 0.6),
  },
};

registerWear(BUSANA_WEAR);

/** kunci gambar paket konten 31 (untuk uji): semua pakaian, per setel padu-padan */
export const BUSANA_ART = {
  wear: Object.keys(BUSANA_WEAR),
  senam: ['jakettraining', 'ikatsenam', 'handukleher', 'barbelgenggam'],
  montir: ['wearpackmontir', 'topimontir', 'kacamatabengkel', 'kunciinggris'],
  kutubuku: ['kardiganbuku', 'kacamatabaca', 'tudungbuku', 'bukujinjing'],
  lepas: ['topipandan', 'celemekkebun', 'serbetmakan', 'gemborjinjing'],
};
