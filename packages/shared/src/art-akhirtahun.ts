// Gambar event akhir tahun (paket konten 26): Natal di Kampung & Malam Tahun Baru.
// Orisinal: garis INK, isian datar, seperti gambar lain di kampung. Tanpa tokoh, tanpa simbol keagamaan:
// pohon cemara berhias lampu & bintang, kado terbungkus, syal rajut, toples nastar, terompet kertas, jagung bakar.
// Lampu berkelip memakai kelas kb-kelip (CSS game, diam bila Kurangi animasi); gambar dasarnya sudah satu "frame" yang pas.
import { INK, shade, registerArt, registerWear, natalBulb, ISO_KIT, YARD_EXTRA, type FurnDef, type IsoCtx, type IconDef } from './art';

const { C3 } = ISO_KIT;
const f1 = (v: number) => Math.round(v * 10) / 10;
const f2 = (v: number) => Math.round(v * 100) / 100;
const GOLD = '#F2C94C';
/** warna bungkus kado (dipilih menurut nomor kado supaya tetap sama di semua HP) */
export const KADO_WRAPS: [string, string][] = [
  ['#D64545', '#F2C94C'], ['#2F8A5B', '#F7E7C6'], ['#3F6FBF', '#F2C94C'], ['#F2C94C', '#D64545'],
  ['#9A6FC0', '#FFFFFF'], ['#E7A1C9', '#2F8A5B'], ['#FFFDF7', '#D64545'], ['#E9873A', '#2F8A5B'],
];
const wrapOf = (i: number) => KADO_WRAPS[((i % KADO_WRAPS.length) + KADO_WRAPS.length) % KADO_WRAPS.length];

/* ------------------------------------------------------------------ */
/* Pohon cemara berhias (tampak depan, px lokal: kaki di 0,0, tinggi ±128) */
/* ------------------------------------------------------------------ */

/** tingkat daun cemara: alas bergelombang di y0, puncak di y1, lebar w */
function tier(y0: number, y1: number, w: number, fill: string) {
  const h = w / 2, n = 5, step = w / n;
  let d = `M${f1(-h)} ${f1(y0)}`;
  for (let k = 0; k < n; k++) d += `Q${f1(-h + step * k + step / 2)} ${f1(y0 + 6)} ${f1(-h + step * (k + 1))} ${f1(y0)}`;
  d += `L${f1(h * 0.28)} ${f1(y1 + (y0 - y1) * 0.22)}L0 ${f1(y1)}L${f1(-h * 0.28)} ${f1(y1 + (y0 - y1) * 0.22)}Z`;
  return `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`;
}
/** untaian lampu melengkung di depan satu tingkat */
function swag(xa: number, ya: number, xb: number, yb: number, sag: number, i0: number) {
  const pts: number[][] = [];
  for (let t = 0; t <= 1.001; t += 0.2) {
    const x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + Math.sin(t * Math.PI) * sag;
    pts.push([x, y]);
  }
  let o = `<path d="M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}" fill="none" stroke="${INK}" stroke-width="1.1" opacity=".75"/>`;
  pts.slice(1, -1).forEach((p, k) => {
    const c = ['#E0583F', GOLD, '#7FC4E8', '#E7A1C9', '#FFFDF7'][(i0 + k) % 5];
    o += `<g class="kb-kelip" style="animation-delay:-${f2(((i0 + k) * 0.41) % 1.6)}s"><circle cx="${f1(p[0])}" cy="${f1(p[1] + 2)}" r="5.5" fill="${c}" opacity=".3"/><circle cx="${f1(p[0])}" cy="${f1(p[1] + 2)}" r="2.8" fill="${c}" stroke="${INK}" stroke-width=".9"/></g>`;
  });
  return o;
}
/** bintang lima sudut */
export function starPath(cx: number, cy: number, r: number) {
  let d = '';
  for (let k = 0; k < 10; k++) {
    const a = -Math.PI / 2 + (k * Math.PI) / 5, rr = k % 2 ? r * 0.45 : r;
    d += `${k ? 'L' : 'M'}${f1(cx + Math.cos(a) * rr)} ${f1(cy + Math.sin(a) * rr)}`;
  }
  return d + 'Z';
}
/** pohon cemara berhias (px lokal, kaki di 0,0). snow = salju tipis di ujung daun */
export function natalTreeLocal(c: { main: string; accent: string } = { main: '#2F7D4F', accent: GOLD }, opts: { snow?: boolean; tub?: boolean } = {}) {
  const dk = shade(c.main, -0.18);
  let o = `<ellipse cx="0" cy="0" rx="34" ry="8" fill="${INK}" opacity=".13"/>`;
  // batang & bak kayu
  o += `<rect x="-5" y="-22" width="10" height="14" fill="#7A5232" stroke="${INK}" stroke-width="2"/>`;
  if (opts.tub !== false) o += `<path d="M-15 -14H15L12 0H-12Z" fill="#B5652B" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/><path d="M-14 -9H14" stroke="#F2C94C" stroke-width="2.4"/>`;
  // tiga tingkat daun
  o += tier(-18, -70, 64, dk) + tier(-46, -100, 50, c.main) + tier(-74, -124, 36, shade(c.main, 0.08));
  if (opts.snow) o += `<path d="M-30 -20q4 -3 8 0M14 -21q4 -3 8 0M-22 -48q4 -3 8 0M10 -49q4 -3 8 0M-14 -76q4 -3 7 0M6 -77q4 -3 7 0" stroke="#FFFFFF" stroke-width="3" fill="none" stroke-linecap="round"/>`;
  // hiasan bola
  [[-16, -30, '#D64545'], [14, -36, '#3F6FBF'], [-2, -27, GOLD], [-12, -60, GOLD], [11, -63, '#D64545'], [3, -88, '#3F6FBF'], [-8, -92, '#E7A1C9']]
    .forEach(([x, y, f]) => (o += `<circle cx="${x}" cy="${y}" r="4.2" fill="${f}" stroke="${INK}" stroke-width="1.4"/><circle cx="${+x - 1.4}" cy="${+y - 1.4}" r="1.2" fill="#FFFFFF" opacity=".75"/>`));
  // untaian lampu
  o += swag(-28, -40, 26, -26, 7, 0) + swag(-22, -70, 20, -56, 6, 2) + swag(-14, -98, 13, -86, 4, 4);
  // bintang di puncak
  o += `<g class="kb-kelip" style="animation-delay:-.3s"><circle cx="0" cy="-128" r="13" fill="${c.accent}" opacity=".3"/></g><path d="${starPath(0, -128, 10)}" fill="${c.accent}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
  return o;
}

/* ------------------------------------------------------------------ */
/* Kado terbungkus                                                      */
/* ------------------------------------------------------------------ */

/** kado tampak depan (px lokal, alas di 0,0, lebar ±2w) */
export function kadoLocal(i: number, w = 11, h = 16) {
  const [b, r] = wrapOf(i);
  return `<rect x="${-w}" y="${-h}" width="${2 * w}" height="${h}" rx="1.6" fill="${b}" stroke="${INK}" stroke-width="2"/>` +
    `<rect x="${-w - 2}" y="${-h - 5}" width="${2 * w + 4}" height="6" rx="1.6" fill="${shade(b, 0.12)}" stroke="${INK}" stroke-width="2"/>` +
    `<path d="M-2.2 ${-h - 5}h4.4v${h + 5}h-4.4Z" fill="${r}" stroke="${INK}" stroke-width="1.2"/>` +
    `<path d="M0 ${-h - 5}C-4 ${-h - 12} ${-w + 1} ${-h - 11} ${-w + 3} ${-h - 6}C${-w + 5} ${-h - 4} -3 ${-h - 5} 0 ${-h - 5}C3 ${-h - 5} ${w - 5} ${-h - 4} ${w - 3} ${-h - 6}C${w - 1} ${-h - 11} 4 ${-h - 12} 0 ${-h - 5}Z" fill="${r}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
}
/** satu kado sebagai SVG utuh untuk daftar (viewBox -18 -30 36 32) */
export function kadoSVG(i: number) {
  return `<svg viewBox="-18 -30 36 32" aria-hidden="true">${kadoLocal(i)}</svg>`;
}
/** kado dengan tutup terbuka & kilau (momen Buka kado), px lokal */
export function kadoOpenLocal(i: number) {
  const [b, r] = wrapOf(i), w = 16, h = 22;
  return `<rect x="${-w}" y="${-h}" width="${2 * w}" height="${h}" rx="2" fill="${b}" stroke="${INK}" stroke-width="2.4"/>` +
    `<path d="M-3 ${-h}h6v${h}h-6Z" fill="${r}" stroke="${INK}" stroke-width="1.4"/>` +
    `<g class="kb-tutup"><rect x="${-w - 3}" y="${-h - 8}" width="${2 * w + 6}" height="8" rx="2" fill="${shade(b, 0.12)}" stroke="${INK}" stroke-width="2.4"/><path d="M-3 ${-h - 8}h6v8h-6Z" fill="${r}" stroke="${INK}" stroke-width="1.4"/></g>`;
}

/** Pohon cemara berhias dengan tumpukan kado (tampak depan) untuk lembar Kado: n kado, maksimal 9 tergambar. */
export function natalTreeSVG(n: number) {
  const spots = [[-26, 0], [24, 2], [-6, 6], [42, -2], [-44, -2], [10, 10], [-28, 12], [30, 14], [-10, 16]];
  let o = natalTreeLocal({ main: '#2F7D4F', accent: GOLD }, { snow: true, tub: false });
  spots.slice(0, Math.min(9, n)).sort((a, b) => a[1] - b[1]).forEach(([x, y], i) => {
    const sc = i % 3 === 0 ? 1.1 : i % 3 === 1 ? 0.85 : 0.95;
    o += `<g transform="translate(${x} ${y + 8}) scale(${sc})">${kadoLocal(i)}</g>`;
  });
  return `<svg viewBox="-70 -148 140 172" role="img" aria-label="Pohon cemara berhias${n ? ` dengan ${n} kado` : ''}">${o}</svg>`;
}

/* ------------------------------------------------------------------ */
/* Kalender Kado                                                        */
/* ------------------------------------------------------------------ */

/** gambar kotak kalender (viewBox 0 0 64 64): today = bersinar, open = terbuka, missed = terlewat, locked = belum */
export function kalenderBoxSVG(box: number, state: 'today' | 'open' | 'missed' | 'locked', big = false) {
  const [b0, r0] = wrapOf(box * 3 + 1);
  const dim = state === 'missed' || state === 'locked';
  const b = dim ? (state === 'missed' ? '#C9C2B0' : shade(b0, 0.35)) : b0, r = dim ? '#E9E4D6' : r0;
  const sc = big ? 1.12 : 1;
  let o = '';
  if (state === 'today') o += `<g class="kb-kelip"><circle cx="32" cy="36" r="28" fill="${GOLD}" opacity=".35"/></g>`;
  o += `<g transform="translate(32 54) scale(${sc})">`;
  if (state === 'open') {
    o += `<rect x="-17" y="-24" width="34" height="24" rx="2" fill="${b}" stroke="${INK}" stroke-width="2.2"/><path d="M-3 -24h6v24h-6Z" fill="${r}" stroke="${INK}" stroke-width="1.2"/>`;
    o += `<rect x="-21" y="-38" width="38" height="8" rx="2" transform="rotate(-18 -21 -30)" fill="${shade(b, 0.12)}" stroke="${INK}" stroke-width="2.2"/>`;
    o += `<path d="${starPath(10, -34, 5)}" fill="${GOLD}" stroke="${INK}" stroke-width="1.2"/><path d="${starPath(-6, -42, 3.4)}" fill="#FFFDF7" stroke="${INK}" stroke-width="1"/>`;
  } else {
    o += `<rect x="-17" y="-24" width="34" height="24" rx="2" fill="${b}" stroke="${INK}" stroke-width="2.2"/><rect x="-20" y="-31" width="40" height="8" rx="2" fill="${shade(b, 0.12)}" stroke="${INK}" stroke-width="2.2"/>`;
    o += `<path d="M-3 -31h6v31h-6Z" fill="${r}" stroke="${INK}" stroke-width="1.2"/>`;
    o += `<path d="M0 -31C-5 -40 -15 -39 -12 -33C-10 -30 -4 -31 0 -31C4 -31 10 -30 12 -33C15 -39 5 -40 0 -31Z" fill="${r}" stroke="${INK}" stroke-width="1.6" stroke-linejoin="round"/>`;
    if (state === 'missed') o += `<path d="M-9 -16l18 0" stroke="${INK}" stroke-width="2.4" stroke-linecap="round" opacity=".5"/>`;
  }
  o += `</g>`;
  if (big && state !== 'open') o += `<path d="${starPath(54, 12, 7)}" fill="${GOLD}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`;
  return `<svg viewBox="0 0 64 64" aria-hidden="true">${o}</svg>`;
}

/* ------------------------------------------------------------------ */
/* Mebel & properti alun-alun                                           */
/* ------------------------------------------------------------------ */

/** <g> di titik layar (x, y) dengan skala k */
const atXY = (x: number, y: number, k: number, inner: string) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${f2(k)})">${inner}</g>`;

/** kado isometrik kecil di lantai (u, v = sudut petak; sz = sisi dalam petak; h px) */
function isoKado(g: IsoCtx, u: number, v: number, sz: number, h: number, i: number) {
  const [b, r] = wrapOf(i);
  let o = g.box(u, v, 0, sz, sz, h, C3(b));
  // pita di tutup & sisi depan
  o += g.box(u + sz / 2 - 0.035, v, h, 0.07, sz, 0.6, C3(r)) + g.box(u, v + sz / 2 - 0.035, h, sz, 0.07, 0.6, C3(r));
  o += g.quadY(v + sz, u + sz / 2 - 0.035, u + sz / 2 + 0.035, 0, h, shade(r, -0.1), 0.8) + g.quadX(u + sz, v + sz / 2 - 0.035, v + sz / 2 + 0.035, 0, h, shade(r, -0.25), 0.8);
  const top = g.iso(u + sz / 2, v + sz / 2), s = g.s, ty = top[1] - (h + 0.6) * s;
  o += `<path d="M${f1(top[0])} ${f1(ty)}c${f1(-4 * s)} ${f1(-6 * s)} ${f1(-10 * s)} ${f1(-4 * s)} ${f1(-7 * s)} 0c${f1(2 * s)} ${f1(2 * s)} ${f1(5 * s)} 0 ${f1(7 * s)} 0c${f1(2 * s)} 0 ${f1(5 * s)} ${f1(2 * s)} ${f1(7 * s)} 0c${f1(3 * s)} ${f1(-4 * s)} ${f1(-3 * s)} ${f1(-6 * s)} ${f1(-7 * s)} 0Z" fill="${r}" stroke="${INK}" stroke-width="${f1(1.2 * s)}" stroke-linejoin="round"/>`;
  return o;
}

const FURN_AKHIR: Record<string, FurnDef> = {
  cemarahias: {
    label: 'Pohon cemara berhias',
    colors: { main: '#2F7D4F', accent: GOLD },
    draw(g, x, y, w, d, c) {
      const p = g.iso(x + w / 2, y + d / 2);
      // kanopi tembus pandang bila ada pet / benda di belakangnya (seperti pohon rindang)
      return `<g class="canopy">${atXY(p[0], p[1], g.s * Math.min(w, d) * 0.92, natalTreeLocal({ main: c.main, accent: c.accent }))}</g>`;
    },
  },
  // pohon cemara besar pengganti air mancur di tengah alun-alun saat event Natal (tapak 2×2)
  cemaraalun: {
    label: 'Pohon cemara kampung',
    colors: { main: '#2F7D4F', accent: GOLD },
    draw(g, x, y, w, d, c) {
      const s = g.s, ctr = g.iso(x + w / 2, y + d / 2);
      // alas bundar berpagar rendah & lingkaran lampu
      let o = `<ellipse cx="${f1(ctr[0])}" cy="${f1(ctr[1])}" rx="${f1(58 * s)}" ry="${f1(29 * s)}" fill="#D9D2C3" stroke="${INK}" stroke-width="${f1(2 * s)}"/>`;
      o += `<ellipse cx="${f1(ctr[0])}" cy="${f1(ctr[1] - 4 * s)}" rx="${f1(50 * s)}" ry="${f1(25 * s)}" fill="#EEF4F7" stroke="${INK}" stroke-width="${f1(1.4 * s)}"/>`;
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * Math.PI * 2;
        if (Math.sin(a) < -0.2) continue; // lampu di sisi belakang tertutup pohon
        o += atXY(ctr[0] + Math.cos(a) * 54 * s, ctr[1] + Math.sin(a) * 27 * s - 10 * s, s * 0.8, natalBulb(0, 0, k));
      }
      // tinggi pohon < 200 px; kanopi "hias" hanya tembus pandang bila ada pet/NPC di belakangnya,
      // supaya pohon pusat alun-alun ini tidak terus pudar karena bangku di belakangnya
      o += `<g class="canopy hias">${atXY(ctr[0], ctr[1] - 6 * s, s * 1.28, natalTreeLocal({ main: c.main, accent: c.accent }, { snow: true, tub: false }))}</g>`;
      // kado hias di depan alas
      [[-30, 16, 0], [26, 18, 3], [-4, 24, 5]].forEach(([dx, dy, i]) => (o += atXY(ctr[0] + dx * s, ctr[1] + dy * s, s * 0.9, kadoLocal(i))));
      return o;
    },
  },
  // gerobak jagung bakar (Malam Tahun Baru): hanya tergambar bila p.on (lihat alunEventItems)
  gerobakjagung: {
    label: 'Gerobak jagung bakar',
    colors: { main: '#B5652B', accent: '#FFF4D6' },
    draw(g, x, y, w, d, c, p) {
      if (!p?.on) return '';
      const s = g.s;
      let o = g.box(x + 0.15, y + 0.15, 16, w - 0.3, d - 0.3, 34, C3(c.main));
      for (const u of [0.35, w - 0.35]) { const q = g.iso(x + u, y + d - 0.12); o += `<circle cx="${f1(q[0])}" cy="${f1(q[1] - 10 * s)}" r="${f1(10 * s)}" fill="#3B3F55" stroke="${INK}" stroke-width="${f1(1.6 * s)}"/><circle cx="${f1(q[0])}" cy="${f1(q[1] - 10 * s)}" r="${f1(3 * s)}" fill="#C9A13B"/>`; }
      // panggangan arang di atas gerobak
      o += g.box(x + 0.3, y + 0.25, 50, w - 0.6, d - 0.5, 6, C3('#3B3F55'));
      const g0 = g.iso(x + 0.3, y + 0.25), g1 = g.iso(x + w - 0.3, y + d - 0.25);
      for (let k = 0; k < 5; k++) {
        const t = (k + 0.5) / 5, gx = g0[0] + (g1[0] - g0[0]) * t, gy = g0[1] + (g1[1] - g0[1]) * t - 56 * s;
        o += `<circle cx="${f1(gx)}" cy="${f1(gy + 3 * s)}" r="${f1(3 * s)}" fill="#F2994A" opacity=".8"/>`;
        // jagung: tongkol kuning bergaris bakar, kelobot hijau
        o += `<g transform="translate(${f1(gx)} ${f1(gy)}) rotate(-28) scale(${f2(s)})"><path d="M-10 0q-6 -6 -9 -4q4 2 5 4q-1 2 -5 4q3 2 9 -4Z" fill="#7FB04A" stroke="${INK}" stroke-width="1"/><rect x="-11" y="-3.6" width="23" height="7.2" rx="3.6" fill="#F2C94C" stroke="${INK}" stroke-width="1.3"/><path d="M-4 -3.4l-1 6.8M2 -3.4l-1 6.8M8 -3.2l-1 6.4" stroke="#8A5A36" stroke-width="1.4"/></g>`;
      }
      // asap tipis (diam bila Kurangi animasi)
      const top = g.iso(x + w / 2, y + d / 2);
      o += `<g class="kb-asap"><circle cx="${f1(top[0] - 6 * s)}" cy="${f1(top[1] - 76 * s)}" r="${f1(6 * s)}" fill="#FFFFFF" opacity=".5"/><circle cx="${f1(top[0] + 4 * s)}" cy="${f1(top[1] - 88 * s)}" r="${f1(8 * s)}" fill="#FFFFFF" opacity=".35"/></g>`;
      // papan nama kecil
      const sg = g.iso(x + w / 2, y + d - 0.1);
      o += `<rect x="${f1(sg[0] - 22 * s)}" y="${f1(sg[1] - 44 * s)}" width="${f1(44 * s)}" height="${f1(12 * s)}" rx="${f1(2 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(1.2 * s)}"/><text x="${f1(sg[0])}" y="${f1(sg[1] - 35 * s)}" font-size="${f1(8 * s)}" font-weight="800" text-anchor="middle" fill="${INK}">JAGUNG</text>`;
      return o;
    },
  },
};

/* ------------------------------------------------------------------ */
/* Ikon (64×52)                                                         */
/* ------------------------------------------------------------------ */

const ICON_AKHIR: Record<string, IconDef> = {
  toplesnastar: {
    label: 'Toples nastar', kinds: ['food'], colors: { main: '#D64545', accent: '#E9B949' },
    draw: (c) => {
      let o = `<path d="M18 16H46V44Q46 49 41 49H23Q18 49 18 44Z" fill="#DCEEF6" fill-opacity=".85" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>`;
      [[25, 42], [33, 43], [41, 42], [29, 35], [37, 35], [25, 28], [33, 27], [41, 29]].forEach(([x, y]) => (o += `<circle cx="${x}" cy="${y}" r="4.3" fill="${c.accent}" stroke="${INK}" stroke-width="1.4"/><path d="M${x - 1} ${y - 4}l1 -2 1 2" stroke="#6B4A2B" stroke-width="1.4" fill="none"/>`));
      o += `<path d="M22 18Q20 32 22 44" stroke="#FFFFFF" stroke-width="2" fill="none" opacity=".8" stroke-linecap="round"/>`;
      o += `<rect x="15" y="8" width="34" height="9" rx="3" fill="${c.main}" stroke="${INK}" stroke-width="2.4"/><path d="M16 13H48" stroke="${GOLD}" stroke-width="2"/>`;
      return o;
    },
  },
  jagungbakar: {
    label: 'Jagung bakar', kinds: ['food'], colors: { main: '#F2C94C', accent: '#7FB04A' },
    draw: (c) => {
      // tongkol jagung miring di tusuk bambu: kelobot hijau terkupas di pangkal, biji berderet & garis bakar
      let o = `<g transform="rotate(-32 32 27)">`;
      o += `<path d="M2 27H16" stroke="#C8A06A" stroke-width="4" stroke-linecap="round"/><path d="M2 27H16" stroke="${INK}" stroke-width="1" stroke-opacity=".35"/>`;
      o += `<path d="M20 27Q10 16 6 18Q12 22 15 27Q12 32 6 36Q10 38 20 27Z" fill="${c.accent}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/>`;
      o += `<rect x="16" y="18" width="42" height="18" rx="9" fill="${c.main}" stroke="${INK}" stroke-width="2.4"/>`;
      for (let x = 22; x <= 52; x += 5) for (const y of [22.5, 27, 31.5]) o += `<circle cx="${x}" cy="${y}" r="1.7" fill="#FBE29A"/>`;
      o += `<path d="M27 19L24 35M37 19L34 35M47 19L44 35" stroke="#7A4A26" stroke-width="2.4" stroke-linecap="round" opacity=".85"/>`;
      o += `<path d="M18 23Q14 14 20 10Q22 18 24 20Z" fill="${shade(c.accent, 0.15)}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
      return o + `</g>`;
    },
  },
};

/* ------------------------------------------------------------------ */
/* Aksesori (koordinat pet: kaki di 0,0)                                */
/* ------------------------------------------------------------------ */

registerWear({
  syalnatal: {
    label: 'Syal rajut Natal', slot: 'neck', colors: { main: '#2F8A5B', accent: '#D64545' },
    draw: (c) => {
      let o = `<path d="M-40 -32Q0 -15 40 -32L39 -20Q0 -3 -39 -20Z" fill="${c.main}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>`;
      // pola rajut zig-zag & titik salju
      let z = 'M-36 -26';
      for (let x = -36, k = 0; x <= 36; x += 6, k++) z += `L${x} ${f1(-26 + (1 - (x / 40) ** 2) * 7 + (k % 2 ? 3 : -2))}`;
      o += `<path d="${z}" fill="none" stroke="${c.accent}" stroke-width="2.6" stroke-linejoin="round"/>`;
      o += [-28, -10, 10, 28].map((x) => `<circle cx="${x}" cy="${f1(-21 + (1 - (x / 40) ** 2) * 6)}" r="1.6" fill="#FFFFFF"/>`).join('');
      // ujung syal menjuntai dengan garis & rumbai
      o += `<path d="M-26 -20L-32 6L-20 7L-15 -16Z" fill="${c.main}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/><path d="M-29 -6L-18 -5M-30 0L-19 1" stroke="${c.accent}" stroke-width="3"/>`;
      o += `<path d="M-30 7v5M-26 7v5M-22 7v5" stroke="${c.main}" stroke-width="2.4" stroke-linecap="round"/>`;
      return o;
    },
  },
  terompet: {
    label: 'Terompet kertas', slot: 'hand', colors: { main: '#3F5FBF', accent: GOLD },
    draw: (c) => {
      // kerucut kertas berpilin, ujung tiup di bawah, corong di atas dengan rumbai kertas mengilap
      let o = `<path d="M37 -26L40 -30L66 -82Q60 -94 48 -88Z" fill="${c.main}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`;
      o += `<path d="M42 -36L45 -38M46 -46L51 -49M50 -57L56 -61M54 -68L61 -72M58 -78L64 -82" stroke="${c.accent}" stroke-width="3.2" stroke-linecap="round"/>`;
      o += `<ellipse cx="57" cy="-86" rx="10" ry="5" transform="rotate(-62 57 -86)" fill="${shade(c.main, -0.25)}" stroke="${INK}" stroke-width="2.4"/>`;
      o += [[-8, '#E0583F'], [-3, c.accent], [2, '#FFFFFF'], [7, '#8FD3A7']].map(([dx, col]) => `<path d="M${57 + +dx * 0.88} ${-86 + +dx * 0.47}l${f1(4 + Math.abs(+dx) * 0.2)} -6" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>`).join('');
      o += `<path d="M37 -26L34 -20" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
      return o;
    },
  },
});

// terompet yang sedang ditiup (dipegang di mulut) & jagung bakar di tangan: properti pose alun-alun
const PROPS_AKHIR: Record<string, string> = {
  terompet: `<g class="kb-tiup"><path d="M6 -38L8 -42L56 -60Q60 -46 54 -40Z" fill="#3F5FBF" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M16 -44l1 4M26 -48l2 6M36 -52l3 8M46 -55l3 10" stroke="${GOLD}" stroke-width="3" stroke-linecap="round"/><ellipse cx="56" cy="-50" rx="5" ry="10" transform="rotate(-14 56 -50)" fill="#2E4590" stroke="${INK}" stroke-width="2.2"/><path d="M64 -64l6 -4M66 -52h8M64 -40l6 4" stroke="${INK}" stroke-width="2.2" stroke-linecap="round"/></g>`,
};

registerArt(ICON_AKHIR, FURN_AKHIR, PROPS_AKHIR);

/* ------------------------------------------------------------------ */
/* Pekarangan: cemara Natal + tumpukan kado                             */
/* ------------------------------------------------------------------ */

YARD_EXTRA.cemara = (g, x, y, kado, night) => {
  const ctr = g.iso(x + 0.5, y + 0.5);
  let o = '';
  if (night) o += `<ellipse cx="${f1(ctr[0])}" cy="${f1(ctr[1] - 60 * g.s)}" rx="${f1(56 * g.s)}" ry="${f1(70 * g.s)}" fill="#FFE7A0" opacity=".16"/>`;
  o += atXY(ctr[0], ctr[1], g.s * 1.12, natalTreeLocal({ main: '#2F7D4F', accent: GOLD }));
  // kado di depan pohon (yang di belakang digambar dulu)
  const spots: [number, number, number, number][] = [[0.62, 0.05, 0.34, 11], [0.02, 0.62, 0.3, 9], [0.7, 0.52, 0.3, 13], [0.36, 0.86, 0.28, 8], [0.98, 0.2, 0.26, 10], [0.08, 1.0, 0.26, 12], [0.9, 0.86, 0.24, 9], [1.12, 0.56, 0.26, 8], [0.5, 1.2, 0.24, 10]];
  spots.slice(0, Math.min(9, Math.max(0, kado))).sort((a, b) => a[0] + a[1] - (b[0] + b[1]))
    .forEach(([u, v, sz, h], i) => (o += isoKado(g, x + u, y + v, sz, h, i)));
  return o;
};

/* ------------------------------------------------------------------ */
/* Pohon kado di dalam ruangan (satu petak, di ruangan yang dilihat kamera) */
/* ------------------------------------------------------------------ */

/** letak kado di petak pohon (u, v, ukuran, tinggi): yang di belakang batang digambar sebelum pohon */
const POHON_KADO: [number, number, number, number][] = [
  [0.7, 0.18, 0.26, 10], [0.16, 0.7, 0.24, 9], [0.66, 0.62, 0.28, 12], [0.36, 0.8, 0.22, 8], [0.84, 0.44, 0.2, 9], [0.06, 0.4, 0.2, 8],
];
/** tumpukan kado tanpa pohon (di depan pohon cemara milik pemain): memenuhi petak */
const TUMPUK_KADO: [number, number, number, number][] = [
  [0.1, 0.12, 0.32, 13], [0.56, 0.1, 0.3, 11], [0.12, 0.56, 0.3, 12], [0.56, 0.56, 0.34, 14], [0.36, 0.34, 0.26, 9], [0.8, 0.36, 0.18, 8],
];
YARD_EXTRA.pohon = (g, x, y, kado, badge, tree) => {
  const ctr = g.iso(x + 0.5, y + 0.5), s = g.s;
  const list = tree ? POHON_KADO : TUMPUK_KADO;
  const spots = list.slice(0, Math.min(list.length, Math.max(0, kado))).map((p, i) => [...p, i] as const);
  const back = spots.filter(([u, v, sz]) => u + v + sz < 1.05), front = spots.filter(([u, v, sz]) => u + v + sz >= 1.05).sort((a, b) => a[0] + a[1] - (b[0] + b[1]));
  let o = back.map(([u, v, sz, h, i]) => isoKado(g, x + u, y + v, sz, h, i)).join('');
  // kanopi tembus pandang bila pet / tamu berdiri di belakangnya (seperti cemara hias biasa)
  if (tree) o += `<g class="canopy">${atXY(ctr[0], ctr[1], s * 0.94, natalTreeLocal({ main: '#2F7D4F', accent: GOLD }))}</g>`;
  o += front.map(([u, v, sz, h, i]) => isoKado(g, x + u, y + v, sz, h, i)).join('');
  // tanpa pohon: petak tetap bisa diketuk di seluruh luasnya (lantai di bawah tumpukan kado)
  if (!tree) { const q = [g.iso(x, y), g.iso(x + 1, y), g.iso(x + 1, y + 1), g.iso(x, y + 1)]; o = `<polygon points="${q.map((p) => `${f1(p[0])},${f1(p[1])}`).join(' ')}" fill="#FFFFFF" opacity="0"/>` + o; }
  if (badge > 0) {
    // lencana angka di samping puncak pohon (atau di atas tumpukan kado): ada kado yang menunggu dibuka
    const bx = ctr[0] + (tree ? 30 : 18) * s, by = ctr[1] - (tree ? 118 : 36) * s, t = badge > 99 ? '99+' : String(badge), w = Math.max(20, 8 + t.length * 8) * s;
    o += `<g class="pk-badge"><rect x="${f1(bx - w / 2)}" y="${f1(by - 10 * s)}" width="${f1(w)}" height="${f1(20 * s)}" rx="${f1(10 * s)}" fill="#D64545" stroke="${INK}" stroke-width="${f1(1.6 * s)}"/>`
      + `<text x="${f1(bx)}" y="${f1(by + 4.4 * s)}" text-anchor="middle" font-size="${f1(12.5 * s)}" font-weight="800" fill="#FFFDF7" font-family="inherit">${t}</text></g>`;
  }
  return o;
};
