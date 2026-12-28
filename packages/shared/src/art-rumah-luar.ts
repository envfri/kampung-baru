// Gambar paket konten 28 "Rumah Luar": dua ruangan luar yang dibeli dengan koin di Toko Bangunan (Teras Depan &
// Taman Belakang), 25 mebel halaman, dan dua lantai khusus ruangan itu. Orisinal: garis INK, isian datar, warna bisa
// diganti dari admin. Tanpa merek & tanpa simbol keagamaan: rotan, bambu, gerabah, batu kali, tanaman pekarangan.
//
// 4 arah: mebel bersusun memakai "scene" (SCENE_KIT, art-toko3.ts) sehingga urutan tumpuk benar dari depan maupun
// belakang; benda bulat (pot, lampu, tempayan) digambar simetris; hiasan yang hanya ada di satu sisi (air terjun,
// kasur kursi malas, lubang tungku) dicek dengan g.back atau memakai g.quadY. Tulisan keset tetap terbaca di keempat
// arah (floorText). Kelas gerak yang dipakai sudah ada di game: blink, flicker, swim, water, swing, canopy.
import {
  INK, P, shade, registerArt, registerSurfaces, C3, f1, at3, rk, inkLine, thinLine, wisp, hull, prism, ovalTub, lathe, flatE, frontArc, glowC, shadowE, flame,
  type IsoCtx, type FurnDef, type FloorPattern, registerRoomLooks,
} from './art';
import { SCENE_KIT } from './art-toko3';

const { scene, faces, rect } = SCENE_KIT;
type Pt = number[];

const ROTAN = '#C9954F';
const KAYU = '#9A6B43';
const BAMBU = '#D9B26A';
const GERABAH = '#C66B3D';
const DAUN = '#3F8A4E';
const DAUN2 = '#62AE62';
const BATU = '#B9B3A4';
const KRIM = '#F4EBD8';
const TALI = '#7A5A36';

/* ------------------------------------------------------------------ */
/* Bantuan kecil                                                         */
/* ------------------------------------------------------------------ */

const f2 = (v: number) => Math.round(v * 100) / 100;
const f3 = (v: number) => Math.round(v * 1000) / 1000;
const seg = (a: Pt, b: Pt) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`;
const pathD = (pts: Pt[], close = true) => `M${P(pts).replace(/ /g, 'L')}${close ? 'Z' : ''}`;
const lerp = (a: Pt, b: Pt, t: number): Pt => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
/** <g> di titik layar (x, y) dengan skala k: gambar "papan" (tanaman) yang selalu menghadap kamera */
const atXY = (x: number, y: number, k: number, inner: string) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${f2(k)})">${inner}</g>`;
/** elips bertepi tinta (daun, kelopak, kerikil) */
const el = (x: number, y: number, rx: number, ry: number, rot: number, fill: string, sw = 1.1) =>
  `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(rx)}" ry="${f1(ry)}"${rot ? ` transform="rotate(${f1(rot)} ${f1(x)} ${f1(y)})"` : ''} fill="${fill}"${sw ? ` stroke="${INK}" stroke-width="${f1(sw)}"` : ''}/>`;
/** garis lengkung tertutup yang halus lewat titik-titik (batu, semak) */
function blob(pts: Pt[]) {
  const n = pts.length, mid = (a: Pt, b: Pt) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const m0 = mid(pts[n - 1], pts[0]);
  let d = `M${f1(m0[0])} ${f1(m0[1])}`;
  for (let i = 0; i < n; i++) { const m = mid(pts[i], pts[(i + 1) % n]); d += `Q${f1(pts[i][0])} ${f1(pts[i][1])} ${f1(m[0])} ${f1(m[1])}`; }
  return d + 'Z';
}
/** batu bulat tak beraturan (titik layar: dasar batu di x, y; lebar 2·rx, tinggi 2·ry) */
function rock(x: number, y: number, rx: number, ry: number, s: number, col: string, seed = 0) {
  const pts: Pt[] = [];
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 2 * Math.PI, k = 0.88 + 0.12 * Math.sin(seed * 1.7 + i * 2.3); pts.push([x + Math.cos(a) * rx * k, y - ry + Math.sin(a) * ry * k]); }
  return `<path d="${blob(pts)}" fill="${col}" stroke="${INK}" stroke-width="${f1(1.3 * s)}" stroke-linejoin="round"/>`
    + `<path d="M${f1(x - rx * 0.5)} ${f1(y - ry * 1.5)}q${f1(rx * 0.35)} ${f1(-ry * 0.28)} ${f1(rx * 0.8)} ${f1(-ry * 0.04)}" fill="none" stroke="${shade(col, 0.35)}" stroke-width="${f1(1.6 * s)}" stroke-linecap="round"/>`
    + `<path d="M${f1(x + rx * 0.1)} ${f1(y - ry * 0.25)}q${f1(rx * 0.3)} ${f1(-ry * 0.1)} ${f1(rx * 0.5)} ${f1(-ry * 0.42)}" fill="none" stroke="${shade(col, -0.28)}" stroke-width="${f1(1 * s)}" stroke-linecap="round"/>`;
}
/** lumut di puncak batu (dipanggil setelah rock dengan ukuran yang sama) */
const moss = (x: number, y: number, rx: number, ry: number, s: number, col = '#6DA05A') =>
  `<path d="M${f1(x - rx * 0.62)} ${f1(y - ry * 1.62)}Q${f1(x - rx * 0.3)} ${f1(y - ry * 2.08)} ${f1(x + rx * 0.18)} ${f1(y - ry * 1.96)}Q${f1(x + rx * 0.62)} ${f1(y - ry * 1.9)} ${f1(x + rx * 0.7)} ${f1(y - ry * 1.5)}Q${f1(x + rx * 0.3)} ${f1(y - ry * 1.72)} ${f1(x + rx * 0.1)} ${f1(y - ry * 1.52)}Q${f1(x - rx * 0.24)} ${f1(y - ry * 1.74)} ${f1(x - rx * 0.62)} ${f1(y - ry * 1.62)}Z" fill="${col}" stroke="${INK}" stroke-width="${f1(0.9 * s)}" stroke-linejoin="round"/>`;
/** rumput liar kecil (tiga helai) di titik layar */
const tuft = (x: number, y: number, s: number, col = '#4F9A4A') =>
  `<path d="M${f1(x - 3 * s)} ${f1(y)}l${f1(-1.5 * s)} ${f1(-6 * s)}M${f1(x)} ${f1(y)}v${f1(-8 * s)}M${f1(x + 3 * s)} ${f1(y)}l${f1(1.8 * s)} ${f1(-6 * s)}" stroke="${col}" stroke-width="${f1(1.5 * s)}" stroke-linecap="round" fill="none"/>`;

/**
 * Sisi tegak alas segi-banyak yang menghadap kamera (logika sama dengan prism): fungsi titik (t sepanjang sisi, z) &
 * titik ujung alasnya, untuk corak di sisi itu (susunan bata, lumut).
 */
function seenSides(g: IsoCtx, base: number[][], z0: number) {
  const lo = base.map(([u, v]) => at3(g, u, v, z0));
  const n = lo.length, cx = lo.reduce((a, p) => a + p[0], 0) / n, cy = lo.reduce((a, p) => a + p[1], 0) / n;
  const out: { at: (t: number, z: number) => Pt; a: number[]; b: number[] }[] = [];
  for (let i = 0; i < n; i++) {
    const a = lo[i], b = lo[(i + 1) % n];
    let nx = b[1] - a[1], ny = a[0] - b[0];
    if (nx * ((a[0] + b[0]) / 2 - cx) + ny * ((a[1] + b[1]) / 2 - cy) < 0) { nx = -nx; ny = -ny; }
    if (ny > 1e-6) {
      const A0 = base[i], B0 = base[(i + 1) % n];
      out.push({ at: (t, z) => at3(g, A0[0] + (B0[0] - A0[0]) * t, A0[1] + (B0[1] - A0[1]) * t, z), a: A0, b: B0 });
    }
  }
  return out;
}

/** pot bulat (bubut): alas lebih kecil, bibir tebal, tanah di atasnya */
function pot(g: IsoCtx, cu: number, cv: number, r: number, h: number, col: string, z0 = 0, soil = '#5A3A22') {
  const zr = z0 + h * 0.76;
  return lathe(g, cu, cv, [[z0, r * 0.66], [z0 + 1.5, r * 0.7], [zr, r * 0.94], [zr, r * 1.07], [z0 + h, r * 1.07]], col, 1.4)
    + frontArc(g, cu, cv, zr, r * 1.05, shade(col, -0.3), 1.3)
    + flatE(g, cu, cv, z0 + h, r * 1.07, shade(col, 0.14), 1.3) + flatE(g, cu, cv, z0 + h, r * 0.86, soil, 0.9);
}
/** rusuk tegak di sisi depan benda bubut (anyaman, ruas): titik layar dari profil [[z px, jari-jari petak], ...] */
function ribs(cx: number, cy: number, s: number, k: number, prof: number[][], n: number) {
  let d = '';
  for (let i = 1; i < n; i++) { const t = (Math.PI * i) / n; d += pathD(prof.map(([z, r]) => [cx + r * k * Math.cos(t), cy - z * s + r * k * 0.5 * Math.sin(t)]), false); }
  return d;
}
/** kubah (tudung jamur): elips alas setinggi z0, puncak h px di atasnya */
function dome(g: IsoCtx, cu: number, cv: number, z0: number, r: number, h: number, fill: string, sw = 1.4) {
  const [cx, cy] = at3(g, cu, cv, z0), R = r * rk(g), H = h * g.s;
  return `<path d="M${f1(cx - R)} ${f1(cy)}C${f1(cx - R)} ${f1(cy - H * 1.32)} ${f1(cx + R)} ${f1(cy - H * 1.32)} ${f1(cx + R)} ${f1(cy)}A${f1(R)} ${f1(R / 2)} 0 0 1 ${f1(cx - R)} ${f1(cy)}Z" fill="${fill}" stroke="${INK}" stroke-width="${f1(sw * g.s)}" stroke-linejoin="round"/>`;
}

/**
 * Tulisan rebah di lantai, dipusatkan di petak (cu, cv). Garis dasar mengikuti sumbu panjang benda; arah baca & arah
 * "bawah" huruf dipilih dari hasil akhirnya di layar, jadi tetap terbaca dari kiri ke kanan di keempat arah perabot
 * (tampak belakang: g.iso dicerminkan; putar seperempat: gambar dicermin, g.flip).
 */
function floorText(g: IsoCtx, cu: number, cv: number, lines: string[], size: number, fill: string, fit: number) {
  const o = g.iso(cu, cv), pu = g.iso(cu + 1, cv), pv = g.iso(cu, cv + 1), fx = g.flip ? -1 : 1;
  let B = [pu[0] - o[0], pu[1] - o[1]], D = [pv[0] - o[0], pv[1] - o[1]];
  if (B[0] * fx < 0) B = [-B[0], -B[1]];
  if (D[1] < 0) D = [-D[0], -D[1]];
  const nb = Math.hypot(B[0], B[1]), nd = Math.hypot(D[0], D[1]);
  const m = [B[0] / nb, B[1] / nb, D[0] / nd, D[1] / nd].map(f3).join(' ');
  return lines.map((t, i) =>
    `<text transform="matrix(${m} ${f1(o[0])} ${f1(o[1])})" y="${f1((i - (lines.length - 1) / 2) * size)}" dy=".35em" text-anchor="middle" font-family="'Baloo 2',system-ui,sans-serif" font-weight="800" font-size="${f1(size)}" fill="${fill}" data-fit="${f1(fit)}">${t}</text>`).join('');
}

/* ------------------------------------------------------------------ */
/* Tanaman (px lokal: pangkal di 0,0, tumbuh ke atas = y negatif)        */
/* ------------------------------------------------------------------ */

/** daun keladi: hati lancip, tepi hijau, tengah merah muda berurat */
function keladiLeaf(x: number, y: number, r: number, rot: number, edge: string, mid: string) {
  return `<g transform="translate(${x} ${y}) rotate(${rot})"><path d="M0 0C${f1(r * 1.05)} ${f1(-r * 0.2)} ${f1(r * 0.9)} ${f1(-r * 1.35)} 0 ${f1(-r * 1.95)}C${f1(-r * 0.9)} ${f1(-r * 1.35)} ${f1(-r * 1.05)} ${f1(-r * 0.2)} 0 0Z" fill="${edge}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/>`
    + `<path d="M0 ${f1(-r * 0.22)}C${f1(r * 0.6)} ${f1(-r * 0.4)} ${f1(r * 0.5)} ${f1(-r * 1.15)} 0 ${f1(-r * 1.6)}C${f1(-r * 0.5)} ${f1(-r * 1.15)} ${f1(-r * 0.6)} ${f1(-r * 0.4)} 0 ${f1(-r * 0.22)}Z" fill="${mid}"/>`
    + `<path d="M0 ${f1(-r * 0.1)}V${f1(-r * 1.72)}M0 ${f1(-r * 0.62)}l${f1(r * 0.36)} ${f1(-r * 0.28)}M0 ${f1(-r * 0.62)}l${f1(-r * 0.36)} ${f1(-r * 0.28)}M0 ${f1(-r * 1.04)}l${f1(r * 0.3)} ${f1(-r * 0.24)}M0 ${f1(-r * 1.04)}l${f1(-r * 0.3)} ${f1(-r * 0.24)}" fill="none" stroke="${shade(mid, -0.32)}" stroke-width=".9" stroke-linecap="round"/></g>`;
}
/** rumpun keladi di atas pot (tinggi ±66) */
function keladiLocal(edge: string, mid: string) {
  const L: [number, number, number, number][] = [[0, -34, 14, 0], [-15, -26, 13, -34], [15, -27, 13, 36], [-25, -11, 12, -72], [25, -12, 12, 70], [-8, -10, 11, -16], [10, -9, 11, 22]];
  let stems = '', leaves = '';
  for (const [lx, ly, r, rot] of L) {
    stems += `M0 0Q${f1(lx * 0.3)} ${f1(ly * 0.8)} ${lx} ${ly}`;
    leaves += keladiLeaf(lx, ly, r, rot, edge, mid);
  }
  return `<path d="${stems}" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/><path d="${stems}" fill="none" stroke="${shade(edge, 0.25)}" stroke-width="1.6" stroke-linecap="round"/>${leaves}`;
}
/** bunga kertas (bugenvil): semak melengkung, daun hijau & gerombol kelopak tipis (tinggi ±62) */
function bugenvilLocal(bract: string) {
  let o = `<path d="M0 0Q-4 -20 -16 -34M0 0Q3 -24 12 -44M0 0Q10 -12 24 -22M0 0Q-12 -10 -26 -16" fill="none" stroke="${INK}" stroke-width="3.6" stroke-linecap="round"/><path d="M0 0Q-4 -20 -16 -34M0 0Q3 -24 12 -44M0 0Q10 -12 24 -22M0 0Q-12 -10 -26 -16" fill="none" stroke="#7A5A36" stroke-width="1.8" stroke-linecap="round"/>`;
  const leaves: number[][] = [[-22, -22, 8, -30, 0], [-9, -17, 8, 40, 1], [6, -22, 8, -50, 0], [20, -14, 8, 25, 1], [-28, -10, 7, -60, 1], [28, -26, 7, 60, 0], [-14, -40, 8, -20, 1], [2, -40, 8, 70, 0], [17, -38, 8, 30, 1], [-3, -52, 7, -40, 0], [10, -54, 7, 20, 1], [-24, -32, 7, 40, 0]];
  for (const [lx, ly, r, rot, dk] of leaves) o += el(lx, ly, r, r * 0.52, rot, dk ? DAUN : DAUN2, 1.1);
  const clus: number[][] = [[-18, -30, 5.4, 0], [-28, -18, 4.8, 30], [-4, -28, 5, 60], [12, -30, 5.4, 20], [25, -20, 5, 80], [-9, -48, 5.4, 45], [8, -48, 5, 10], [16, -58, 4.6, 70], [1, -60, 4.6, 30], [30, -32, 4.4, 50], [-20, -8, 4.4, 15], [14, -10, 4.6, 65]];
  for (const [fx, fy, r, rot] of clus) {
    for (let i = 0; i < 3; i++) { const a = ((rot + i * 120) * Math.PI) / 180; o += el(fx + Math.cos(a) * r * 0.5, fy + Math.sin(a) * r * 0.5, r * 0.72, r * 0.5, rot + i * 120, i ? bract : shade(bract, 0.2), 0.8); }
    o += `<circle cx="${fx}" cy="${fy}" r="${f1(r * 0.2)}" fill="#FFF6C9"/>`;
  }
  return o;
}
/** pucuk merah: semak lonjong berdaun rapat, daun tua hijau di bawah & pucuk muda merah di bagian atas (tinggi ±80) */
function pucukLocal(green: string, red: string) {
  const CY = -40, RX = 19, RY = 31;
  const egg = (a: number): Pt => { const r = 1 + 0.04 * Math.sin(a * 5 + 1); return [RX * Math.cos(a) * (1 + 0.18 * Math.sin(a)) * r, CY + RY * Math.sin(a) * r]; };
  const body: Pt[] = [];
  for (let i = 0; i < 18; i++) body.push(egg((i / 18) * 2 * Math.PI));
  let o = `<path d="M0 0V-12" stroke="${INK}" stroke-width="5" stroke-linecap="round"/><path d="M0 0V-12" stroke="#7A5A36" stroke-width="2.8" stroke-linecap="round"/>`;
  o += `<path d="${blob(body)}" fill="${shade(green, -0.14)}" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/>`;
  // daun-daun kecil dari bawah ke atas: makin ke atas makin merah, mengipas ke luar
  const rows = 10;
  for (let r = 0; r < rows; r++) {
    const t = r / (rows - 1), yy = -13 - t * 62, sy = Math.max(-0.97, Math.min(0.97, (yy - CY) / RY)), hw = Math.max(3, RX * Math.sqrt(1 - sy * sy) * (1 + 0.18 * sy)) + 1.5;
    const n = Math.max(1, Math.round(hw / 4.4));
    for (let i = -n; i <= n; i++) {
      if ((i + r) % 2) continue;
      const xx = (i / Math.max(1, n)) * hw, k = r * 7 + i * 3 + 40;
      const col = t > 0.72 ? (k % 3 ? red : shade(red, 0.22)) : t > 0.5 ? (k % 2 ? red : shade(green, 0.18)) : k % 3 ? green : shade(green, 0.2);
      o += el(xx, yy, 2.5, 5.2, (xx / hw) * 46, col, 0.8);
    }
  }
  return o + el(0, CY - RY - 9, 2.3, 5, 0, shade(red, 0.22), 0.8);
}
/** pelepah palem melengkung: tulang daun dari (x0, y0) dan anak daun di kiri-kanannya (garis tebal bertepi tinta, ringan) */
function frond(x0: number, y0: number, dx: number, dy: number, droop: number, col: string) {
  const at = (t: number): Pt => [x0 + dx * t, y0 + dy * t + droop * t * t];
  let lf = '';
  for (let i = 1; i <= 7; i++) {
    const t = 0.16 + i * 0.12, p = at(t), q = at(t + 0.02), ang = Math.atan2(q[1] - p[1], q[0] - p[0]), len = 9.4 - i * 0.7;
    for (const sd of [-1, 1]) { const a = ang + sd * 1.08; lf += `M${f1(p[0])} ${f1(p[1])}l${f1(Math.cos(a) * len)} ${f1(Math.sin(a) * len)}`; }
  }
  const e = at(1), c1 = at(0.5), mid = [2 * c1[0] - (x0 + e[0]) / 2, 2 * c1[1] - (y0 + e[1]) / 2];
  const rib = `M${f1(x0)} ${f1(y0)}Q${f1(mid[0])} ${f1(mid[1])} ${f1(e[0])} ${f1(e[1])}`;
  return `<path d="${rib}${lf}" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="${lf}" fill="none" stroke="${col}" stroke-width="2.8" stroke-linecap="round"/><path d="${rib}" fill="none" stroke="${shade(col, 0.4)}" stroke-width="1.2" stroke-linecap="round"/>`;
}
/** palem kuning: batang-batang kuning beruas & pelepah menjuntai (tinggi ±82) */
function palemLocal(col: string, cane: string) {
  const C: [number, number, number][] = [[-7, -3, -40], [0, 1, -50], [7, 4, -38], [-3, -9, -28], [4, 10, -26]];
  let back = '', canes = '', front = '';
  C.forEach(([x0, lean, top], i) => {
    const d = `M${x0} 0Q${x0 + lean * 0.2} ${top * 0.6} ${x0 + lean} ${top}`;
    canes += `<path d="${d}" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${cane}" stroke-width="2.8" stroke-linecap="round"/><path d="${d}" fill="none" stroke="${shade(cane, -0.3)}" stroke-width="2.8" stroke-dasharray=".9 8"/>`;
    const tx = x0 + lean, sd = i % 2 ? 1 : -1;
    back += frond(tx, top, sd * 26, -22, 16, shade(col, -0.12)) + frond(tx, top, -sd * 12, -30, 8, shade(col, -0.12));
    front += frond(tx, top, -sd * 30, -8, 20, col) + (i < 3 ? frond(tx, top, sd * 20, -4, 22, col) : '');
  });
  return back + canes + front;
}
/** lidah buaya: daun tebal lancip berbintik */
function aloeLocal(col: string) {
  let o = '';
  for (const [rot, len] of [[-64, 17], [62, 17], [-36, 21], [34, 21], [-12, 24], [12, 23]]) {
    o += `<g transform="rotate(${rot})"><path d="M-3.6 0Q-4 ${-len * 0.6} 0 ${-len}Q4 ${-len * 0.6} 3.6 0Z" fill="${Math.abs(rot) > 40 ? shade(col, -0.12) : col}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M0 -3V${-len * 0.7}" stroke="${shade(col, 0.3)}" stroke-width=".9" stroke-dasharray="1 2.6" stroke-linecap="round"/></g>`;
  }
  return o;
}
/** bunga kecil berkelopak bundar (geranium / krisan mini) di gerombol daun */
function bungaLocal(petal: string, n = 4) {
  let o = '';
  for (const [lx, ly, rot] of [[-9, -5, -40], [9, -5, 40], [-4, -9, -10], [5, -10, 20], [0, -4, 0]]) o += el(lx, ly, 6.4, 3.8, rot, lx * ly > 0 ? DAUN2 : DAUN, 1);
  const F: [number, number][] = [[-7, -13], [6, -14], [0, -19], [-12, -7], [12, -8]];
  for (const [fx, fy] of F.slice(0, n)) {
    for (let i = 0; i < 5; i++) { const a = (i * 72 * Math.PI) / 180; o += `<circle cx="${f1(fx + Math.cos(a) * 2.5)}" cy="${f1(fy + Math.sin(a) * 2.5)}" r="2.3" fill="${petal}" stroke="${INK}" stroke-width=".7"/>`; }
    o += `<circle cx="${fx}" cy="${fy}" r="1.5" fill="#F7C548"/>`;
  }
  return o;
}

/* ------------------------------------------------------------------ */
/* Teras Depan                                                           */
/* ------------------------------------------------------------------ */

const TERAS: Record<string, FurnDef> = {
  teraskursi: {
    label: 'Kursi rotan teras',
    colors: { main: ROTAN, accent: '#4F9A8C' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2, R = 0.37, dk = shade(c.main, -0.3);
      for (const [a, b] of [[-0.26, -0.26], [0.2, -0.26], [-0.26, 0.2], [0.2, 0.2]]) S.box(cu + a, cv + b, 0, 0.06, 0.06, 7, C3(shade(c.main, -0.25)), '', 1.1);
      // sandaran melengkung setengah lingkaran (sisi belakang), merendah ke arah lengan
      {
        const N = 18, lo: Pt[] = [], hi: Pt[] = [];
        for (let k = 0; k <= N; k++) {
          const t = k / N, a = Math.PI * (1 + t), top = 29 + 15 * Math.sin(Math.PI * t) ** 0.9;
          lo.push(at3(g, cu + R * Math.cos(a), cv + R * Math.sin(a), 16)); hi.push(at3(g, cu + R * Math.cos(a), cv + R * Math.sin(a), top));
        }
        // tiap ruas menghadap kamera dengan sisi luar (cembung) atau sisi dalam (cekung): digambar terpisah, yang jauh dulu
        const cy0 = at3(g, cu, cv, 16)[1], out = (k: number) => (lo[k][1] + lo[k + 1][1]) / 2 > cy0;
        let sw = 0;
        while (sw < N && out(sw) === out(0)) sw++;
        const part = (a: number, b: number) => g.poly([...lo.slice(a, b + 1), ...hi.slice(a, b + 1).reverse()], out(a) ? shade(c.main, -0.08) : shade(c.main, 0.2), 1.3);
        let h = sw >= N ? part(0, N) : out(0) ? part(sw, N) + part(0, sw) : part(0, sw) + part(sw, N);
        let wv = '';
        for (let k = 1; k < N; k++) wv += seg(lo[k], lerp(lo[k], hi[k], 0.92));
        wv += pathD(lo.map((p, k) => lerp(p, hi[k], 0.5)), false);
        h += `<path d="${wv}" fill="none" stroke="${dk}" stroke-width="${f1(0.8 * s)}" opacity=".7"/>` + inkLine(hi, shade(c.main, -0.14), 2.4, s);
        S.add(cu - R, cv - R, cu + R, cv - 0.02, 16, 45, h);
      }
      // dudukan bundar beranyam & bantal
      {
        const t = ovalTub(g, cu, cv, R, R, 7, 9, C3(c.main), 1.4);
        let h = t.side, wv = '';
        for (let k = 0; k + 2 < t.arc.length; k += 2) wv += seg(t.lo[t.arc[k]], t.hi[t.arc[k + 2]]) + seg(t.hi[t.arc[k]], t.lo[t.arc[k + 2]]);
        h += `<path d="${wv}" stroke="${dk}" stroke-width="${f1(0.8 * s)}" opacity=".7"/>` + t.top;
        const cs = ovalTub(g, cu, cv, R - 0.07, R - 0.07, 16, 4, C3(c.accent), 1.2);
        h += cs.side + cs.top;
        const [bx, by] = at3(g, cu, cv, 20);
        h += `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(1.7 * s)}" fill="${shade(c.accent, -0.3)}"/><path d="M${f1(bx - 9 * s)} ${f1(by)}q${f1(4.5 * s)} ${f1(2 * s)} ${f1(9 * s)} 0q${f1(4.5 * s)} ${f1(-2 * s)} ${f1(9 * s)} 0" fill="none" stroke="${shade(c.accent, -0.2)}" stroke-width="${f1(0.9 * s)}"/>`;
        S.add(cu - R, cv - 0.02, cu + R, cv + R, 7, 20, h);
      }
      return S.out();
    },
  },
  terasmeja: {
    label: 'Meja teh rotan',
    colors: { main: ROTAN, accent: '#3F8F6E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2, T = 26, k = rk(g), dk = shade(c.main, -0.3);
      // kaki bundar beranyam (jam pasir) & daun meja berlapis kaca
      {
        const [cx, cy] = g.iso(cu, cv), prof = [[0, 0.31], [3, 0.31], [12, 0.17], [T - 5, 0.31], [T - 3, 0.31]];
        let h = shadowE(cx, cy, 0.4 * k, 0.2 * k) + lathe(g, cu, cv, prof, c.main, 1.4);
        h += `<path d="${ribs(cx, cy, s, k, prof, 9)}" fill="none" stroke="${dk}" stroke-width="${f1(0.9 * s)}" opacity=".7"/>`;
        for (const [z, r] of [[3, 0.31], [12, 0.17], [T - 5, 0.31]]) h += frontArc(g, cu, cv, z, r, dk, 1.5);
        const top = ovalTub(g, cu, cv, 0.43, 0.43, T - 3, 3, C3(shade(c.main, -0.1)), 1.4);
        h += top.side + top.top + flatE(g, cu, cv, T + 0.05, 0.36, '#E3F2F4', 1, ' opacity=".92"');
        const [tx, ty] = at3(g, cu, cv, T);
        h += `<path d="M${f1(tx - 0.26 * k)} ${f1(ty - 2 * s)}q${f1(0.08 * k)} ${f1(-0.06 * k)} ${f1(0.2 * k)} ${f1(-0.05 * k)}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.4 * s)}" stroke-linecap="round" opacity=".85"/>`;
        S.add(cu - 0.43, cv - 0.43, cu + 0.43, cv + 0.43, 0, T, h);
      }
      const Z = T + 0.3;
      // teko blirik (enamel hijau berbintik putih)
      {
        const tu = cu - 0.1, tv = cv - 0.12, r = 0.115, [px, py] = at3(g, tu, tv, Z), R = r * k;
        let h = inkLine([at3(g, tu + r * 0.8, tv, Z + 5), at3(g, tu + r * 1.5, tv, Z + 8), at3(g, tu + r * 1.8, tv, Z + 12)], c.accent, 2.4, s);
        h += lathe(g, tu, tv, [[Z, r * 0.7], [Z + 3, r], [Z + 9, r], [Z + 12, r * 0.62]], c.accent, 1.3);
        for (let i = 0; i < 9; i++) h += `<circle cx="${f1(px + (((i * 5) % 9) / 8 - 0.5) * R * 1.5)}" cy="${f1(py - (2.6 + ((i * 7) % 5) * 1.8) * s)}" r="${f1(0.8 * s)}" fill="#FFFFFF" opacity=".85"/>`;
        h += flatE(g, tu, tv, Z + 12, r * 0.62, shade(c.accent, 0.14), 1.1) + flatE(g, tu, tv, Z + 13.2, 0.024, INK, 0);
        const a = at3(g, tu - r * 0.62, tv, Z + 11), b = at3(g, tu + r * 0.62, tv, Z + 11), m = at3(g, tu, tv, Z + 23);
        const arc = `M${f1(a[0])} ${f1(a[1])}Q${f1(m[0])} ${f1(m[1])} ${f1(b[0])} ${f1(b[1])}`;
        h += `<path d="${arc}" fill="none" stroke="${INK}" stroke-width="${f1(2.6 * s)}" stroke-linecap="round"/><path d="${arc}" fill="none" stroke="#9AA3B5" stroke-width="${f1(1.1 * s)}" stroke-linecap="round"/>`;
        S.add(tu - r, tv - r, tu + r, tv + r, Z, Z + 20, h);
      }
      // dua cangkir teh & sepiring pisang goreng
      for (const [du, dv] of [[0.21, -0.1], [-0.2, 0.17]]) {
        const u2 = cu + du, v2 = cv + dv;
        S.add(u2 - 0.06, v2 - 0.06, u2 + 0.06, v2 + 0.06, Z, Z + 6, lathe(g, u2, v2, [[Z, 0.035], [Z + 5, 0.058]], '#FFFDF7', 1.1) + flatE(g, u2, v2, Z + 5, 0.058, '#FFFDF7', 1) + flatE(g, u2, v2, Z + 4.7, 0.043, '#B5652B', 0));
      }
      {
        const pu = cu + 0.1, pv = cv + 0.18, [px, py] = at3(g, pu, pv, Z + 1.6);
        let h = flatE(g, pu, pv, Z, 0.15, '#FFFFFF', 1.1) + flatE(g, pu, pv, Z + 0.3, 0.1, '#EFE9DC', 0);
        for (const [dx, dy, rot] of [[-3, -0.6, -18], [3, 0.6, 12], [0, -2.6, 4]]) h += `<rect x="${f1(px + (dx - 4.5) * s)}" y="${f1(py + (dy - 1.8) * s)}" width="${f1(9 * s)}" height="${f1(3.6 * s)}" rx="${f1(1.8 * s)}" transform="rotate(${rot} ${f1(px + dx * s)} ${f1(py + dy * s)})" fill="#E8B04B" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`;
        S.add(pu - 0.15, pv - 0.15, pu + 0.15, pv + 0.15, Z, Z + 4, h);
      }
      return S.out();
    },
  },
  teraslincak: {
    label: 'Lincak bambu',
    colors: { main: BAMBU, accent: '#A8573A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), bam = C3(c.main), dk = C3(shade(c.main, -0.22)), Z = 18;
      const u0 = 0.06, u1 = w - 0.06, v0 = 0.12, v1 = d - 0.1;
      for (const u of [u0, u1 - 0.09]) for (const v of [v0, v1 - 0.09]) S.box(x + u, y + v, 0, 0.09, 0.09, Z - 4, dk, '', 1.2);
      for (const v of [v0 + 0.02, v1 - 0.07]) S.box(x + u0 + 0.09, y + v, 5, u1 - u0 - 0.18, 0.05, 3, dk, '', 1);
      // dudukan bilah bambu
      let slats = '';
      for (let v = v0 + 0.08; v < v1 - 0.03; v += 0.085) slats += seg(A(u0 + 0.02, v, Z), A(u1 - 0.02, v, Z));
      S.box(x + u0 - 0.02, y + v0 - 0.02, Z - 4, u1 - u0 + 0.04, v1 - v0 + 0.04, 4, bam, `<path d="${slats}" stroke="${shade(c.main, -0.28)}" stroke-width="${f1(0.9 * s)}"/>`);
      // sandaran: dua tiang, dua palang, jeruji
      for (const u of [u0, u1 - 0.08]) S.box(x + u, y + v0, Z, 0.08, 0.08, 31, bam, '', 1.1);
      for (let u = u0 + 0.22; u < u1 - 0.2; u += 0.2) S.box(x + u, y + v0 + 0.022, Z, 0.036, 0.036, 26, dk, '', 0.9);
      for (const z of [Z + 12, Z + 25]) S.box(x + u0 + 0.08, y + v0 + 0.012, z, u1 - u0 - 0.16, 0.056, 3.6, bam, '', 1.1);
      // lengan di dua ujung
      for (const u of [u0, u1 - 0.08]) { S.box(x + u, y + v1 - 0.09, Z, 0.08, 0.08, 13, bam, '', 1.1); S.box(x + u + 0.01, y + v0 + 0.08, Z + 13, 0.06, v1 - v0 - 0.08, 3.4, bam, '', 1.1); }
      // guling bergaris & kain batik terlipat
      {
        const gu = 0.36, a = A(gu, v0 + 0.24, Z + 5.5), b = A(gu, v1 - 0.16, Z + 5.5);
        let h = inkLine([a, b], KRIM, 9.5, s);
        for (const t of [0.12, 0.88]) { const p = lerp(a, b, t); h += `<path d="${seg([p[0] - 3.4 * s, p[1] - 3.4 * s], [p[0] + 3.4 * s, p[1] + 3.4 * s])}" stroke="${c.accent}" stroke-width="${f1(1.5 * s)}" stroke-linecap="round"/>`; }
        for (const t of [0.34, 0.5, 0.66]) { const p = lerp(a, b, t); h += `<path d="${seg([p[0] - 3.2 * s, p[1] - 3.2 * s], [p[0] + 3.2 * s, p[1] + 3.2 * s])}" stroke="${shade(c.accent, 0.35)}" stroke-width="${f1(1 * s)}" stroke-linecap="round"/>`; }
        S.add(x + gu - 0.09, y + v0 + 0.18, x + gu + 0.09, y + v1 - 0.1, Z, Z + 11, h);
        const ku = w - 0.66, kv = v0 + 0.22, kw = 0.42, kd = v1 - v0 - 0.34;
        let mot = '';
        for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const p = A(ku + 0.08 + i * 0.13, kv + 0.1 + j * 0.16, Z + 3.4); mot += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(1.5 * s)}" fill="${KRIM}"/>`; }
        S.box(x + ku, y + kv, Z, kw, kd, 3.2, C3(c.accent), mot + `<path d="${seg(A(ku, kv + kd / 2, Z + 3.3), A(ku + kw, kv + kd / 2, Z + 3.3))}" stroke="${shade(c.accent, -0.3)}" stroke-width="${f1(0.9 * s)}"/>`, 1.1);
      }
      return S.out();
    },
  },
  teraspotgantung: {
    label: 'Tiang pot gantung',
    colors: { main: KAYU, accent: GERABAH },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2, k = rk(g), wood = C3(c.main), ft = C3(shade(c.main, -0.15)), H = 90;
      S.box(cu - 0.3, cv - 0.05, 0, 0.6, 0.1, 4, ft, '', 1.1);
      S.box(cu - 0.05, cv - 0.3, 0, 0.1, 0.6, 4, ft, '', 1.1);
      S.box(cu - 0.045, cv - 0.045, 4, 0.09, 0.09, H - 4, wood, '', 1.2);
      S.box(cu - 0.44, cv - 0.035, H - 8, 0.88, 0.07, 4, wood, '', 1.1);
      const hang = (du: number, zp: number, kind: 'sulur' | 'pakis') => {
        const pu = cu + du, r = 0.135, R = r * k, top = at3(g, pu, cv, H - 8), [px, py] = at3(g, pu, cv, zp + 11);
        let h = '';
        for (const dx of [-1, 1]) h += thinLine([top, [px + dx * R * 0.96, py]], TALI, 1.1 * s);
        let up = '', down = '';
        if (kind === 'sulur') {
          // sirih gading: daun hati di atas pot, sulur berdaun menjuntai
          for (const [dx, dy, rot] of [[-8, -4, -40], [8, -4, 40], [0, -8, 0], [-3, -2, -15], [5, -2, 20]]) up += el(px + dx * s, py + dy * s, 5.2 * s, 3.3 * s, rot, dx < 0 ? DAUN : DAUN2, 0.9 * s);
          for (const [dx, len, sway] of [[-9, 30, -5], [-1, 40, 3], [8, 27, 6], [12, 17, 2]]) {
            const pts: Pt[] = [];
            for (let t = 0; t <= 6; t++) pts.push([px + (dx + Math.sin(t * 0.9) * sway * 0.4 + (sway * t) / 12) * s, py + (2 + (len * t) / 6) * s]);
            down += thinLine(pts, DAUN, 1.4 * s);
            pts.slice(1).forEach((p, i) => (down += el(p[0] + (i % 2 ? 2.8 : -2.8) * s, p[1], 3.4 * s, 2.4 * s, i % 2 ? 30 : -30, i % 3 ? DAUN2 : '#A6D68A', 0.8 * s)));
          }
        } else {
          // pakis: daun melengkung ke segala arah, ujungnya merunduk
          [[-168, 19], [-12, 19], [-140, 24], [-40, 24], [-112, 23], [-68, 23], [-90, 20]].forEach(([ang, len], i) => {
            const a = (ang * Math.PI) / 180, ex = px + Math.cos(a) * len * s, ey = py - 2 * s + (Math.sin(a) * len * 0.75 + 12 * Math.cos(a) ** 2) * s;
            const mx = px + Math.cos(a) * len * 0.5 * s, my = py - 2 * s + Math.sin(a) * len * 0.95 * s;
            const dd = `M${f1(px)} ${f1(py - 1 * s)}Q${f1(mx)} ${f1(my)} ${f1(ex)} ${f1(ey)}`;
            up += `<path d="${dd}" fill="none" stroke="${INK}" stroke-width="${f1(5 * s)}" stroke-linecap="round"/><path d="${dd}" fill="none" stroke="${i % 2 ? DAUN : DAUN2}" stroke-width="${f1(3.2 * s)}" stroke-linecap="round" stroke-dasharray="${f1(2.2 * s)} ${f1(1 * s)}"/>`;
          });
        }
        h += pot(g, pu, cv, r, 11, c.accent, zp) + up + down;
        S.add(pu - r, cv - r, pu + r, cv + r, zp - 30, H - 8, h);
      };
      hang(-0.31, 38, 'sulur');
      hang(0.31, 54, 'pakis');
      return S.out();
    },
  },
  teraslampu: {
    label: 'Lampu teras bola',
    colors: { main: '#3B3F55', accent: '#FFE7A0' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g);
      let o = shadowE(cx, cy, 0.26 * k, 0.13 * k);
      o += lathe(g, cu, cv, [[0, 0.2], [3, 0.2], [6, 0.11], [10, 0.07], [13, 0.042], [58, 0.034], [60, 0.07], [62, 0.07], [64, 0.1], [66, 0.1]], c.main, 1.4);
      for (const [z, r] of [[3, 0.2], [34, 0.045], [60, 0.07]]) o += frontArc(g, cu, cv, z, r, shade(c.main, 0.3), 1.2);
      // ikal besi tempa di kiri & kanan tiang
      const [qx, qy] = at3(g, cu, cv, 50);
      for (const sd of [-1, 1]) {
        const dd = `M${f1(qx)} ${f1(qy + 8 * s)}q${f1(sd * 9 * s)} ${f1(-2 * s)} ${f1(sd * 9 * s)} ${f1(-9 * s)}q0 ${f1(-5 * s)} ${f1(sd * -4.4 * s)} ${f1(-5 * s)}q${f1(sd * -3.4 * s)} 0 ${f1(sd * -3 * s)} ${f1(3.2 * s)}`;
        o += `<path d="${dd}" fill="none" stroke="${INK}" stroke-width="${f1(3 * s)}" stroke-linecap="round"/><path d="${dd}" fill="none" stroke="${shade(c.main, 0.18)}" stroke-width="${f1(1.3 * s)}" stroke-linecap="round"/>`;
      }
      // bola kaca susu menyala
      const [bx, by] = at3(g, cu, cv, 79), R = 13.5 * s;
      o += glowC(bx, by, 28 * s, c.accent, 0.36, 'blink');
      o += `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(R)}" fill="#FFF8E2" stroke="${INK}" stroke-width="${f1(1.5 * s)}"/><circle cx="${f1(bx)}" cy="${f1(by + 1 * s)}" r="${f1(R * 0.62)}" fill="${c.accent}" opacity=".85"/>`;
      o += `<path d="M${f1(bx - R * 0.62)} ${f1(by - R * 0.3)}q${f1(R * 0.12)} ${f1(-R * 0.42)} ${f1(R * 0.5)} ${f1(-R * 0.52)}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.6 * s)}" stroke-linecap="round"/>`;
      // tutup & kuncup di puncak
      o += `<path d="M${f1(bx - 5 * s)} ${f1(by - R + 1.4 * s)}L${f1(bx - 3.4 * s)} ${f1(by - R - 3.4 * s)}H${f1(bx + 3.4 * s)}L${f1(bx + 5 * s)} ${f1(by - R + 1.4 * s)}Z" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1.2 * s)}" stroke-linejoin="round"/><circle cx="${f1(bx)}" cy="${f1(by - R - 5.4 * s)}" r="${f1(2.1 * s)}" fill="${shade(c.main, 0.2)}" stroke="${INK}" stroke-width="${f1(1 * s)}"/>`;
      return o;
    },
  },
  terasraksepatu: {
    label: 'Rak sepatu teras',
    colors: { main: '#B98552', accent: '#3F7FBF' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), wood = C3(c.main), dk = C3(shade(c.main, -0.2));
      const u0 = 0.1, u1 = 0.9, v0 = 0.26, v1 = 0.74, TH = 2.5, Zs = [4, 18, 32], sv = v0 + 0.08;
      for (const u of [u0, u1 - 0.05]) S.box(x + u, y + v0, 0, 0.05, v1 - v0, 37, dk, '', 1.2);
      for (const z of Zs) S.box(x + u0 + 0.05, y + v0 + 0.01, z, u1 - u0 - 0.1, v1 - v0 - 0.02, TH, wood, '', 1.1);
      const shoe = (u: number, z: number, col: string, sole = '#FFFDF7') => {
        S.box(x + u, y + sv, z, 0.11, 0.29, 1.6, C3(sole), '', 0.8);
        S.box(x + u, y + sv, z + 1.6, 0.11, 0.17, 4.6, C3(col), '', 0.9);
        S.box(x + u, y + sv + 0.17, z + 1.6, 0.11, 0.12, 2.6, C3(col), '', 0.9);
      };
      const boot = (u: number, z: number, col: string) => {
        S.box(x + u, y + sv, z, 0.11, 0.29, 1.6, C3(shade(col, -0.3)), '', 0.8);
        S.box(x + u, y + sv, z + 1.6, 0.11, 0.15, 12, C3(col), '', 0.9);
        S.box(x + u, y + sv + 0.15, z + 1.6, 0.11, 0.14, 4.2, C3(col), '', 0.9);
      };
      const sandal = (u: number, z: number, col: string) => {
        const strap = thinLine([A(u + 0.012, sv + 0.13, z + 2.4), A(u + 0.055, sv + 0.23, z + 2.4), A(u + 0.098, sv + 0.13, z + 2.4)], '#FFFDF7', 1.4 * s);
        S.box(x + u, y + sv, z, 0.11, 0.29, 2.2, C3(col), strap, 0.9);
      };
      const top = Zs[2] + TH, mid = Zs[1] + TH, bot = Zs[0] + TH;
      boot(0.19, top, '#F2C230'); boot(0.33, top, '#F2C230');
      shoe(0.19, mid, '#D9455C'); shoe(0.33, mid, '#D9455C');
      sandal(0.57, mid, c.accent); sandal(0.71, mid, c.accent);
      sandal(0.19, bot, '#F28CA8'); sandal(0.33, bot, '#F28CA8');
      shoe(0.57, bot, '#7A4A2A', '#3B2A22'); shoe(0.71, bot, '#7A4A2A', '#3B2A22');
      // kaktus mungil berbunga di rak atas
      {
        const pu = x + 0.68, pv = y + 0.5, [px, py] = at3(g, pu, pv, top + 8);
        const h = pot(g, pu, pv, 0.085, 8, GERABAH, top)
          + `<ellipse cx="${f1(px)}" cy="${f1(py - 6 * s)}" rx="${f1(5 * s)}" ry="${f1(7 * s)}" fill="#5DA862" stroke="${INK}" stroke-width="${f1(1.1 * s)}"/><path d="M${f1(px - 2 * s)} ${f1(py - 11 * s)}v${f1(9 * s)}M${f1(px + 2 * s)} ${f1(py - 11 * s)}v${f1(9 * s)}" stroke="${shade('#5DA862', -0.25)}" stroke-width="${f1(0.8 * s)}"/><circle cx="${f1(px + 1 * s)}" cy="${f1(py - 13.4 * s)}" r="${f1(2.4 * s)}" fill="#F28CA8" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`;
        S.add(pu - 0.09, pv - 0.09, pu + 0.09, pv + 0.09, top, top + 24, h);
      }
      return S.out();
    },
  },
  teraskeset: {
    label: 'Keset Selamat Datang',
    colors: { main: '#C79A56', accent: '#7A3B2E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, hw = w / 2 - 0.08, hd = d / 2 - 0.1;
      // persegi bersudut bulat di lantai
      const rr = (a: number, b: number, r: number) => {
        const pts: Pt[] = [];
        for (const [sx, sy, a0] of [[1, -1, -90], [1, 1, 0], [-1, 1, 90], [-1, -1, 180]])
          for (let i = 0; i <= 4; i++) { const t = ((a0 + i * 22.5) * Math.PI) / 180; pts.push(at3(g, cu + sx * (a - r) + Math.cos(t) * r, cv + sy * (b - r) + Math.sin(t) * r, 0)); }
        return pts;
      };
      let o = g.poly(rr(hw, hd, 0.1), c.main, 1.5);
      // serat sabut: garis-garis pendek
      let fib = '';
      for (let i = 0; i < 26; i++) { const u = cu - hw + 0.1 + ((i * 0.377) % 1) * (2 * hw - 0.2), v = cv - hd + 0.06 + ((i * 0.618) % 1) * (2 * hd - 0.12); fib += seg(at3(g, u, v, 0), at3(g, u + 0.05, v + 0.012, 0)); }
      o += `<path d="${fib}" stroke="${shade(c.main, -0.2)}" stroke-width="${f1(1 * s)}" stroke-linecap="round" opacity=".8"/>`;
      o += `<polygon points="${P(rr(hw - 0.07, hd - 0.07, 0.06))}" fill="none" stroke="${c.accent}" stroke-width="${f1(1.5 * s)}" stroke-linejoin="round" stroke-dasharray="${f1(3.4 * s)} ${f1(2 * s)}"/>`;
      // daun kecil di dua ujung
      for (const sd of [-1, 1]) {
        const p = at3(g, cu + sd * (hw - 0.15), cv, 0);
        o += el(p[0], p[1] - 1.9 * s, 3.8 * s, 1.7 * s, 28, '#4F8A4E', 0.7 * s) + el(p[0], p[1] + 1.9 * s, 3.8 * s, 1.7 * s, -28, '#6DA05A', 0.7 * s);
      }
      return o + floorText(g, cu, cv, ['SELAMAT', 'DATANG'], 9 * s, c.accent, (2 * hw - 0.54) * 35.7 * s);
    },
  },
  teraslonceng: {
    label: 'Lonceng angin bambu',
    colors: { main: KAYU, accent: BAMBU },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2, wood = C3(c.main), A = (u: number, v: number, z: number) => at3(g, u, v, z);
      S.box(cu - 0.38, cv - 0.18, 0, 0.5, 0.36, 4, C3(shade(c.main, -0.15)), '', 1.2);
      S.box(cu - 0.3, cv - 0.045, 4, 0.09, 0.09, 84, wood, '', 1.2);
      {
        const pu = cu + 0.14, hook = A(pu, cv, 87), arm: Pt[] = [];
        for (let t = 0; t <= 8; t++) { const f = t / 8; arm.push(A(cu - 0.255 + (pu - cu + 0.255) * f, cv, 88 + 9 * Math.sin(Math.PI * f) - 1 * f)); }
        const cy0 = g.iso(pu, cv)[1];
        let back = '', front = '';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * 2 * Math.PI + 0.4, tu = pu + 0.095 * Math.cos(a), tv = cv + 0.095 * Math.sin(a), len = 20 + ((i * 7) % 5) * 4;
          const p0 = A(tu, tv, 72), p1 = A(tu, tv, 72 - len);
          const tube = thinLine([A(tu, tv, 77), p0], TALI, 0.8 * s) + inkLine([p0, p1], c.accent, 3.2, s)
            + `<path d="${seg([p0[0] - 1.6 * s, p0[1] + 6 * s], [p0[0] + 1.6 * s, p0[1] + 6 * s])}" stroke="${shade(c.accent, -0.38)}" stroke-width="${f1(0.9 * s)}"/>`;
          if (g.iso(tu, tv)[1] < cy0) back += tube; else front += tube;
        }
        // pemukul bundar & daun angin di tengah
        const clap = A(pu, cv, 58), sail = A(pu, cv, 37);
        const mid = thinLine([A(pu, cv, 77), sail], TALI, 0.9 * s)
          + `<ellipse cx="${f1(clap[0])}" cy="${f1(clap[1])}" rx="${f1(4 * s)}" ry="${f1(2.2 * s)}" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1 * s)}"/>`
          + `<path d="M${f1(sail[0])} ${f1(sail[1])}q${f1(6.4 * s)} ${f1(6 * s)} 0 ${f1(14 * s)}q${f1(-6.4 * s)} ${f1(-8 * s)} 0 ${f1(-14 * s)}Z" fill="#E0583F" stroke="${INK}" stroke-width="${f1(1.1 * s)}" stroke-linejoin="round"/>`;
        const chime = thinLine([hook, A(pu, cv, 78)], TALI, 1.1 * s) + back + mid + front
          + flatE(g, pu, cv, 77, 0.125, shade(c.main, 0.1), 1.2) + flatE(g, pu, cv, 78.4, 0.03, INK, 0);
        S.add(cu - 0.26, cv - 0.12, cu + 0.27, cv + 0.12, 30, 98, inkLine(arm, c.main, 2.8, s) + `<g class="swing" style="transform-origin:${f1(hook[0])}px ${f1(hook[1])}px;animation-duration:2.8s">${chime}</g>`);
      }
      return S.out();
    },
  },
  teraskeladi: {
    label: 'Pot keladi besar',
    colors: { main: '#3E8E9E', accent: '#F28CA8' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g), H = 27;
      let o = shadowE(cx, cy + 1 * s, 0.36 * k, 0.18 * k) + pot(g, cu, cv, 0.3, H, c.main);
      // glasir: garis gelombang di badan pot
      const wave: Pt[] = [];
      for (let i = 0; i <= 12; i++) { const t = (Math.PI * (i + 0.5)) / 13; wave.push([cx + 0.25 * k * Math.cos(t), cy - (9 + (i % 2) * 3.4) * s + 0.125 * k * Math.sin(t)]); }
      o += thinLine(wave, shade(c.main, 0.38), 1.3 * s);
      return o + `<g class="canopy">${atXY(cx, cy - H * s, s, keladiLocal('#4F9A57', c.accent))}</g>`;
    },
  },
  terasayunan: {
    label: 'Ayunan sofa berkanopi',
    colors: { main: '#F4F1E8', accent: '#D9574A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), HB = 86, iron = c.main, wood = C3(KAYU);
      // rangka A di dua sisi & palang atas
      for (const u of [0.1, w - 0.1]) {
        let h = '';
        for (const v of [0.08, d - 0.08]) { const p = A(u, v, 0); h += `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="${f1(4.4 * s)}" ry="${f1(2.2 * s)}" fill="${shade(iron, -0.3)}" stroke="${INK}" stroke-width="${f1(1 * s)}"/>` + inkLine([p, A(u, 0.5, HB)], iron, 3, s); }
        h += inkLine([A(u, 0.31, 46), A(u, d - 0.31, 46)], iron, 2, s);
        S.add(x + u - 0.03, y + 0.08, x + u + 0.03, y + d - 0.08, 0, HB, h);
      }
      S.add(x + 0.1, y + 0.47, x + w - 0.1, y + 0.53, HB - 2, HB + 2, inkLine([A(0.06, 0.5, HB), A(w - 0.06, 0.5, HB)], iron, 3.4, s));
      // bangku gantung: rantai, dudukan, sandaran berjeruji, lengan, bantal
      {
        const u0 = 0.34, u1 = w - 0.34, v0 = 0.3, v1 = 0.76, ZS = 12, B = scene(g);
        B.box(x + u0, y + v0, ZS, u1 - u0, v1 - v0, 4, wood);
        // jeruji sandaran: di sisi yang menghadap kamera (depan: di balik bantal; belakang: seluruh papan)
        let sl = '';
        for (let u = u0 + 0.14; u < u1 - 0.06; u += 0.14) sl += seg(A(u, g.back ? v0 : v0 + 0.07, ZS + 8), A(u, g.back ? v0 : v0 + 0.07, ZS + 28));
        B.box(x + u0, y + v0, ZS + 4, u1 - u0, 0.07, 27, wood, sl ? `<path d="${sl}" stroke="${shade(KAYU, -0.35)}" stroke-width="${f1(1 * s)}"/>` : '');
        for (const u of [u0, u1 - 0.06]) { B.box(x + u, y + v1 - 0.07, ZS + 4, 0.06, 0.06, 10, wood, '', 1.1); B.box(x + u, y + v0 + 0.07, ZS + 14, 0.06, v1 - v0 - 0.07, 3, wood, '', 1.1); }
        // bantal dudukan bergaris & dua bantal sandaran
        let st = '';
        for (let u = u0 + 0.22; u < u1 - 0.1; u += 0.16) st += seg(A(u, v0 + 0.1, ZS + 8.1), A(u, v1 - 0.03, ZS + 8.1));
        B.box(x + u0 + 0.07, y + v0 + 0.08, ZS + 4, u1 - u0 - 0.14, v1 - v0 - 0.1, 4, C3(KRIM), `<path d="${st}" stroke="${c.accent}" stroke-width="${f1(1.6 * s)}" opacity=".85"/>`, 1.2);
        const pw = (u1 - u0 - 0.2) / 2;
        for (const u of [u0 + 0.09, u0 + 0.11 + pw]) B.box(x + u, y + v0 + 0.08, ZS + 8, pw - 0.02, 0.08, 17, C3(c.accent), '', 1.2);
        let ch = '';
        for (const u of [u0 + 0.03, u1 - 0.03]) ch += thinLine([A(u, 0.5, HB), A(u, v0 + 0.03, ZS + 31)], '#8C96A8', 1.2 * s) + thinLine([A(u, 0.5, HB), A(u, v1 - 0.04, ZS + 17)], '#8C96A8', 1.2 * s);
        S.add(x + u0, y + v0, x + u1, y + v1, ZS, HB - 3, g.back ? B.out() + ch : ch + B.out());
      }
      // kanopi kain bergaris, tepinya berombak
      {
        const zr = HB + 17, ze = HB + 5, N = Math.round(w * 5);
        const stripes = (pts: Pt[]) => {
          const [r0, r1, e1, e0] = pts;
          let band = '', val = '';
          for (let i = 0; i < N; i++) {
            const t0 = i / N, t1 = (i + 1) / N, a = lerp(e0, e1, t0), b = lerp(e0, e1, t1);
            if (i % 2 === 0) band += pathD([lerp(r0, r1, t0), lerp(r0, r1, t1), b, a]);
            val += `<path d="M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}Q${f1((a[0] + b[0]) / 2)} ${f1((a[1] + b[1]) / 2 + 9 * s)} ${f1(a[0])} ${f1(a[1])}Z" fill="${i % 2 ? KRIM : c.accent}" stroke="${INK}" stroke-width="${f1(1 * s)}" stroke-linejoin="round"/>`;
          }
          return `<path d="${band}" fill="${c.accent}"/><polygon points="${P(pts)}" fill="none" stroke="${INK}" stroke-width="${f1(1.5 * s)}" stroke-linejoin="round"/>${val}`;
        };
        const roof = faces(g, [
          { pts: [[x, y + 0.5, zr], [x + w, y + 0.5, zr], [x + w, y, ze], [x, y, ze]], n: [0, -1], c3: C3(KRIM), extra: stripes },
          { pts: [[x, y + 0.5, zr], [x + w, y + 0.5, zr], [x + w, y + d, ze], [x, y + d, ze]], n: [0, 1], c3: C3(KRIM), extra: stripes },
        ], 1.5);
        S.add(x, y, x + w, y + d, HB + 3, zr + 2, `<g class="canopy">${roof}</g>`);
      }
      return S.out();
    },
  },
};

/* ------------------------------------------------------------------ */
/* Taman Belakang                                                        */
/* ------------------------------------------------------------------ */

/** ikan koi dari atas: badan putih bercak jingga, menghadap +x */
const koiKu = (s: number, base: string, spot: string) =>
  `<g><path d="M${f1(-8 * s)} 0l${f1(-7 * s)} ${f1(-5 * s)}q${f1(2 * s)} ${f1(5 * s)} 0 ${f1(10 * s)}Z" fill="${base}" stroke="${INK}" stroke-width="${f1(1 * s)}" stroke-linejoin="round"/><ellipse rx="${f1(9.5 * s)}" ry="${f1(4.2 * s)}" fill="${base}" stroke="${INK}" stroke-width="${f1(1.1 * s)}"/><ellipse cx="${f1(-2 * s)}" cy="${f1(-0.6 * s)}" rx="${f1(3.6 * s)}" ry="${f1(2.6 * s)}" fill="${spot}"/><ellipse cx="${f1(4.6 * s)}" cy="${f1(0.4 * s)}" rx="${f1(2.2 * s)}" ry="${f1(1.8 * s)}" fill="${spot}"/><circle cx="${f1(7 * s)}" cy="${f1(-1.2 * s)}" r="${f1(0.8 * s)}" fill="${INK}"/></g>`;
/** teratai mekar (titik layar: pangkal di x, y) */
function lotus(x: number, y: number, r: number, s: number, col: string) {
  let o = '';
  for (const [dx, a] of [[-0.9, -38], [0.9, 38], [-0.45, -18], [0.45, 18], [0, 0]] as [number, number][]) o += el(x + dx * r, y - r * 0.75, r * 0.36, r * 0.82, a, a ? col : shade(col, 0.25), 0.9 * s);
  return o + `<circle cx="${f1(x)}" cy="${f1(y - r * 0.3)}" r="${f1(r * 0.2)}" fill="#F7C548"/>`;
}
/** daun teratai bertakik */
const pad = (p: Pt, r: number, s: number, col = '#4FA36A') => `<path d="M${f1(p[0])} ${f1(p[1])}l${f1(r * s)} ${f1(-1.7 * s)}a${f1(r * s)} ${f1(r * s * 0.5)} 0 1 1 0 ${f1(3.4 * s)}Z" fill="${col}" stroke="${INK}" stroke-width="${f1(1 * s)}" stroke-linejoin="round"/>`;

const TAMAN: Record<string, FurnDef> = {
  tamangazebo: {
    label: 'Gazebo joglo',
    colors: { main: '#8A5A36', accent: '#C8653C' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const wood = C3(c.main), dk = C3(shade(c.main, -0.2)), stone = C3('#CFC8B6');
      const P0 = 0.1, P1 = 1.9, Z = 10, HP = 84, PW = 0.11;
      // umpak batu & lantai papan
      S.box(x + 0.03, y + 0.03, 0, 1.94, 1.94, 6, stone);
      let planks = '';
      for (let v = P0 + 0.2; v < P1 - 0.05; v += 0.2) planks += seg(A(P0 + 0.02, v, Z), A(P1 - 0.02, v, Z));
      S.box(x + P0, y + P0, 6, P1 - P0, P1 - P0, 4, C3(shade(c.main, 0.22)), `<path d="${planks}" stroke="${shade(c.main, -0.12)}" stroke-width="${f1(0.9 * s)}"/>`);
      // pagar rendah di dua sisi belakang
      for (let t = 0.32; t < 1.6; t += 0.26) { S.box(x + P0 + t, y + P0 + 0.025, Z, 0.05, 0.05, 22, dk, '', 1); S.box(x + P0 + 0.025, y + P0 + t, Z, 0.05, 0.05, 22, dk, '', 1); }
      S.box(x + P0 + PW, y + P0 + 0.015, Z + 22, P1 - P0 - 2 * PW, 0.07, 3.4, wood, '', 1.1);
      S.box(x + P0 + 0.015, y + P0 + PW, Z + 22, 0.07, P1 - P0 - 2 * PW, 3.4, wood, '', 1.1);
      // bangku siku berbantal di sudut belakang
      const cush = C3('#E9C46A');
      S.box(x + P0 + 0.44, y + P0 + 0.11, Z, P1 - P0 - 0.6, 0.3, 8, dk);
      S.box(x + P0 + 0.46, y + P0 + 0.13, Z + 8, P1 - P0 - 0.64, 0.26, 3, cush, '', 1.2);
      S.box(x + P0 + 0.11, y + P0 + 0.11, Z, 0.3, P1 - P0 - 0.27, 8, dk);
      S.box(x + P0 + 0.13, y + P0 + 0.13, Z + 8, 0.26, P1 - P0 - 0.31, 3, cush, '', 1.2);
      // empat tiang berumpak & berkepala
      for (const [u, v] of [[P0, P0], [P1 - PW, P0], [P0, P1 - PW], [P1 - PW, P1 - PW]]) {
        const deco = prism(g, rect(x + u - 0.02, y + v - 0.02, PW + 0.04, PW + 0.04), Z, 5, stone, 1.1) + prism(g, rect(x + u - 0.025, y + v - 0.025, PW + 0.05, PW + 0.05), HP - 5, 5, dk, 1.1);
        S.box(x + u, y + v, Z, PW, PW, HP - Z, wood, deco);
      }
      // dua lampion kertas di tepi atap depan
      for (const [u, v] of [[1, P1 - 0.04], [P1 - 0.04, 1]]) {
        const [px, py] = A(u, v, HP - 15);
        const h = thinLine([A(u, v, HP), [px, py - 7 * s]], INK, 1 * s) + glowC(px, py, 13 * s, '#FFE7A0', 0.4, 'blink')
          + `<ellipse cx="${f1(px)}" cy="${f1(py)}" rx="${f1(6 * s)}" ry="${f1(7 * s)}" fill="#FFE27A" stroke="${INK}" stroke-width="${f1(1.2 * s)}"/><path d="M${f1(px - 3 * s)} ${f1(py - 6 * s)}q${f1(-2.4 * s)} ${f1(6 * s)} 0 ${f1(12 * s)}M${f1(px + 3 * s)} ${f1(py - 6 * s)}q${f1(2.4 * s)} ${f1(6 * s)} 0 ${f1(12 * s)}" fill="none" stroke="#E9A23B" stroke-width="${f1(0.9 * s)}"/>`
          + `<rect x="${f1(px - 3.4 * s)}" y="${f1(py - 8.6 * s)}" width="${f1(6.8 * s)}" height="${f1(2.6 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/><rect x="${f1(px - 3.4 * s)}" y="${f1(py + 6 * s)}" width="${f1(6.8 * s)}" height="${f1(2.6 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/>`;
        S.add(x + u - 0.05, y + v - 0.05, x + u + 0.05, y + v + 0.05, HP - 25, HP, h);
      }
      // atap joglo dua tingkat bergenteng (tembus pandang bila ada pet di dalamnya)
      {
        const ze = HP + 4, zm = HP + 27, zt = HP + 56, M0 = 0.5, M1 = 1.5, R0 = 0.82, R1 = 1.18, gen = C3(c.accent);
        const X = (u: number, v: number, z: number) => [x + u, y + v, z];
        const tiles = (rows: number, cols: number) => (pts: Pt[]) => {
          let l = '';
          if (pts.length === 4) {
            const [a, b, cc, dd] = pts;
            for (let r = 1; r < rows; r++) l += seg(lerp(a, dd, r / rows), lerp(b, cc, r / rows));
            for (let q = 1; q < cols; q++) l += seg(lerp(a, b, q / cols), lerp(dd, cc, q / cols));
          } else {
            const [a, b, t] = pts;
            for (let r = 1; r < rows; r++) l += seg(lerp(a, t, r / rows), lerp(b, t, r / rows));
            for (let q = 1; q < cols; q++) { const e = lerp(a, b, q / cols); l += seg(e, lerp(e, t, 0.8)); }
          }
          return `<path d="${l}" fill="none" stroke="${shade(c.accent, -0.3)}" stroke-width="${f1(0.9 * s)}"/>`;
        };
        let roof = prism(g, rect(x, y, 2, 2), ze - 4, 4, C3(shade(c.main, -0.25)), 1.4);
        roof += faces(g, [
          { pts: [X(0, 0, ze), X(2, 0, ze), X(M1, M0, zm), X(M0, M0, zm)], n: [0, -1], c3: gen, extra: tiles(3, 9) },
          { pts: [X(2, 0, ze), X(2, 2, ze), X(M1, M1, zm), X(M1, M0, zm)], n: [1, 0], c3: gen, extra: tiles(3, 9) },
          { pts: [X(2, 2, ze), X(0, 2, ze), X(M0, M1, zm), X(M1, M1, zm)], n: [0, 1], c3: gen, extra: tiles(3, 9) },
          { pts: [X(0, 2, ze), X(0, 0, ze), X(M0, M0, zm), X(M0, M1, zm)], n: [-1, 0], c3: gen, extra: tiles(3, 9) },
        ], 1.5);
        roof += faces(g, [
          { pts: [X(M0, M0, zm), X(M1, M0, zm), X(R1, 1, zt), X(R0, 1, zt)], n: [0, -1], c3: gen, extra: tiles(4, 6) },
          { pts: [X(M1, M0, zm), X(M1, M1, zm), X(R1, 1, zt)], n: [1, 0], c3: gen, extra: tiles(4, 5) },
          { pts: [X(M1, M1, zm), X(M0, M1, zm), X(R0, 1, zt), X(R1, 1, zt)], n: [0, 1], c3: gen, extra: tiles(4, 6) },
          { pts: [X(M0, M1, zm), X(M0, M0, zm), X(R0, 1, zt)], n: [-1, 0], c3: gen, extra: tiles(4, 5) },
        ], 1.5);
        // bubungan & ukiran ujungnya
        roof += inkLine([A(R0 - 0.03, 1, zt + 1), A(R1 + 0.03, 1, zt + 1)], shade(c.accent, -0.22), 3, s);
        for (const [u, sd] of [[R0 - 0.03, -1], [R1 + 0.03, 1]]) { const p = A(u, 1, zt + 1), q = A(u + sd * 0.08, 1, zt + 9); roof += inkLine([p, [(p[0] + q[0]) / 2, p[1] - 1 * s], q], '#E9C46A', 1.8, s); }
        S.add(x, y, x + 2, y + 2, ze - 4, zt + 10, `<g class="canopy">${roof}</g>`);
      }
      return S.out();
    },
  },
  tamankolam: {
    label: 'Kolam koi air terjun',
    colors: { main: '#A9A39A', accent: '#3E97B8' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2, H = 9, k = rk(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const sup = (hx: number, hy: number, n = 44) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 2 * Math.PI, co = Math.cos(a), si = Math.sin(a); return [cu + hx * Math.sign(co) * Math.abs(co) ** 0.62, cv + hy * Math.sign(si) * Math.abs(si) ** 0.62]; });
      const hx = w / 2 - 0.08, hy = d / 2 - 0.08;
      // kolam: bibir batu alam, air, koi, teratai
      {
        const rim = sup(hx, hy), [cx, cy] = g.iso(cu, cv), ccy = cy;
        let h = shadowE(cx, cy + 2 * s, hx * k * 1.04, hy * k * 0.54) + prism(g, rim, 0, H, C3(c.main), 1.5);
        const lo = rim.map(([u, v]) => at3(g, u, v, 0)), hi = rim.map(([u, v]) => at3(g, u, v, H));
        let ln = '';
        rim.forEach((_, i) => { if (i % 3 === 0 && lo[i][1] >= ccy - 1) ln += seg(lo[i], hi[i]); });
        h += `<path d="${ln}" stroke="${shade(c.main, -0.3)}" stroke-width="${f1(0.9 * s)}"/>`;
        const inner = sup(hx - 0.18, hy - 0.18).map(([u, v]) => at3(g, u, v, H));
        h += g.poly(inner, c.accent, 1.2);
        // dinding dalam yang jauh (pita gelap di tepi air)
        let iL = 0, iR = 0;
        inner.forEach((p, i) => { if (p[0] < inner[iL][0]) iL = i; if (p[0] > inner[iR][0]) iR = i; });
        const walk = (a: number, b: number, dir: number) => { const out = [a]; for (let i = a; i !== b; ) { i = (i + dir + inner.length) % inner.length; out.push(i); } return out; };
        let far = walk(iL, iR, 1);
        if (far.reduce((t, i) => t + inner[i][1], 0) / far.length > ccy - H * s) far = walk(iL, iR, -1);
        h += g.poly([...far.map((i) => inner[i]), ...far.slice().reverse().map((i) => [inner[i][0], inner[i][1] + 4.5 * s])], shade(c.accent, -0.32), 0) + thinLine(far.map((i) => inner[i]), INK, 1.2 * s);
        // sambungan batu di bibir kolam
        let cap = '';
        for (let i = 0; i < rim.length; i += 4) cap += seg(hi[i], inner[i]);
        h += `<path d="${cap}" stroke="${shade(c.main, -0.24)}" stroke-width="${f1(0.9 * s)}"/>`;
        const W = (a: number, b: number) => at3(g, cu + a * (hx - 0.24), cv + b * (hy - 0.24), H);
        for (const [a, b] of [[0.25, 0.5], [0.5, -0.2], [-0.45, 0.2]]) { const p = W(a, b); h += `<path d="M${f1(p[0] - 7 * s)} ${f1(p[1])}q${f1(7 * s)} ${f1(3 * s)} ${f1(14 * s)} 0" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.3 * s)}" opacity=".7"/>`; }
        // koi berenang melingkar (kelas swim)
        const [wx, wy] = at3(g, cu, cv, H), Rk = Math.min(hx, hy) * k * 0.4;
        h += `<g transform="translate(${f1(wx)} ${f1(wy)}) scale(1 .5)"><g class="swim" style="transform-origin:0px 0px">`;
        h += `<g transform="translate(${f1(Rk)} 0) rotate(90)">${koiKu(s, '#FFFDF7', '#F2994A')}</g><g transform="translate(${f1(-Rk * 0.74)} ${f1(Rk * 0.74)}) rotate(-45)">${koiKu(s, '#F2994A', '#FFFDF7')}</g><g transform="translate(${f1(-Rk * 0.42)} ${f1(-Rk * 0.92)}) rotate(205)">${koiKu(s, '#FFFDF7', '#E0583F')}</g><g transform="translate(${f1(Rk * 0.5)} ${f1(-Rk * 0.35)}) rotate(150) scale(.8)">${koiKu(s, '#F7C548', '#FFFDF7')}</g></g></g>`;
        // daun & bunga teratai
        for (const [a, b, r] of [[0.62, 0.52, 9], [0.36, 0.78, 7], [0.78, 0.2, 6.5], [-0.72, 0.5, 8]]) h += pad(W(a, b), r, s);
        { const p = W(0.6, 0.5); h += lotus(p[0] - 2 * s, p[1] - 0.5 * s, 7.4 * s, s, '#FF9EB5'); }
        { const p = W(-0.7, 0.48); h += lotus(p[0] - 1 * s, p[1] - 0.5 * s, 5.6 * s, s, '#FFFDF7'); }
        // katak kecil di daun teratai
        { const p = W(0.36, 0.78), fx = p[0] + 6 * s, fy = p[1] - 1.5 * s; h += `<ellipse cx="${f1(fx)}" cy="${f1(fy)}" rx="${f1(3.8 * s)}" ry="${f1(2.8 * s)}" fill="#8CC56E" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/><circle cx="${f1(fx - 1.9 * s)}" cy="${f1(fy - 2.6 * s)}" r="${f1(1.5 * s)}" fill="#8CC56E" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/><circle cx="${f1(fx + 1.9 * s)}" cy="${f1(fy - 2.6 * s)}" r="${f1(1.5 * s)}" fill="#8CC56E" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/><circle cx="${f1(fx - 1.9 * s)}" cy="${f1(fy - 2.7 * s)}" r="${f1(0.6 * s)}" fill="${INK}"/><circle cx="${f1(fx + 1.9 * s)}" cy="${f1(fy - 2.7 * s)}" r="${f1(0.6 * s)}" fill="${INK}"/>`; }
        S.add(cu - hx, cv - hy, cu + hx, cv + hy, 0, H, h);
      }
      // air terjun batu bertingkat di sudut belakang
      {
        // [u, v, setengah lebar, setengah tinggi, benih, berlumut]
        const R: number[][] = [[0.18, 0.18, 19, 31, 1, 1], [0.5, 0.13, 15, 21, 2, 1], [0.13, 0.5, 15, 22, 3, 1], [0.4, 0.4, 16, 16, 4, 0], [0.66, 0.31, 11, 10, 5, 0], [0.31, 0.66, 11, 10.4, 6, 0], [0.76, 0.13, 8.4, 7.4, 7, 1], [0.13, 0.76, 8.4, 7.8, 8, 0]];
        const cols = [shade(c.main, -0.1), c.main, shade(c.main, 0.08), shade(c.main, -0.04)];
        const drawRocks = (list: number[][]) => list.map((r) => ({ r, p: A(r[0], r[1], 0) })).sort((a, b) => a.p[1] - b.p[1])
          .map(({ r, p }) => rock(p[0], p[1] + 2 * s, r[2] * s, r[3] * s, s, cols[r[4] % cols.length], r[4]) + (r[5] ? moss(p[0], p[1] + 2 * s, r[2] * s, r[3] * s, s) : '')).join('');
        let h = '';
        if (g.back) h = drawRocks(R);
        else {
          h = drawRocks(R.slice(0, 4));
          // air: dari bibir atas ke undakan, lalu jatuh ke kolam
          const L1 = A(0.32, 0.32, 54), L2 = A(0.46, 0.46, 31), L3 = A(0.52, 0.52, 29), L4 = A(0.64, 0.64, H), ww = 5.8 * s;
          const sheet = [[L1[0] - ww * 0.7, L1[1]], [L1[0] + ww * 0.7, L1[1]], [L2[0] + ww, L2[1]], [L3[0] + ww, L3[1]], [L4[0] + ww * 1.2, L4[1]], [L4[0] - ww * 1.2, L4[1]], [L3[0] - ww, L3[1]], [L2[0] - ww, L2[1]]];
          h += `<polygon points="${P(sheet)}" fill="#BFE6F7" stroke="${INK}" stroke-width="${f1(1.1 * s)}" stroke-linejoin="round"/>`;
          h += `<path class="water" d="${pathD([L1, L2, L3, L4], false)}M${f1(L1[0] - 2.6 * s)} ${f1(L1[1] + 2 * s)}L${f1(L2[0] - 3.4 * s)} ${f1(L2[1])}M${f1(L3[0] + 3.4 * s)} ${f1(L3[1] + 2 * s)}L${f1(L4[0] + 4 * s)} ${f1(L4[1])}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.6 * s)}" stroke-linecap="round" stroke-dasharray="${f1(5 * s)} ${f1(4 * s)}"/>`;
          h += drawRocks(R.slice(4));
          // buih di kaki air terjun
          h += `<ellipse cx="${f1(L4[0])}" cy="${f1(L4[1] + 1 * s)}" rx="${f1(11 * s)}" ry="${f1(4 * s)}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.3 * s)}" opacity=".85"/>`;
          for (const [dx, dy, r] of [[-5, 0, 3], [0, 1.4, 3.6], [5.4, 0.2, 2.8]]) h += `<circle cx="${f1(L4[0] + dx * s)}" cy="${f1(L4[1] + dy * s)}" r="${f1(r * s)}" fill="#FFFFFF" opacity=".9"/>`;
        }
        // pakis di sela batu
        const fp = A(0.5, 0.1, 0), fq = A(0.1, 0.56, 0);
        for (const [p, k2] of [[fp, 1], [fq, 0.9]] as [Pt, number][]) for (const a of [-55, -25, 5, 35]) { const r = (a * Math.PI) / 180; h += el(p[0] + Math.sin(r) * 7 * k2 * s, p[1] - 26 * s - Math.cos(r) * 7 * k2 * s, 2.2 * s, 7 * k2 * s, a, a % 2 ? DAUN : DAUN2, 0.8 * s); }
        S.add(x + 0.02, y + 0.02, x + 0.82, y + 0.82, H, 70, h);
      }
      // rumpun alang-alang & ekor kucing di sudut depan-kiri
      {
        const p = A(0.2, 1.78, 0);
        let h = '';
        for (const [dx, len, bend] of [[-7, 26, -5], [-3, 34, -2], [1, 40, 2], [5, 30, 5], [9, 22, 7]]) h += `<path d="M${f1(p[0] + dx * s)} ${f1(p[1])}q${f1(bend * 0.3 * s)} ${f1(-len * 0.6 * s)} ${f1(bend * s)} ${f1(-len * s)}" fill="none" stroke="${INK}" stroke-width="${f1(3 * s)}" stroke-linecap="round"/><path d="M${f1(p[0] + dx * s)} ${f1(p[1])}q${f1(bend * 0.3 * s)} ${f1(-len * 0.6 * s)} ${f1(bend * s)} ${f1(-len * s)}" fill="none" stroke="${dx % 2 ? DAUN2 : DAUN}" stroke-width="${f1(1.6 * s)}" stroke-linecap="round"/>`;
        for (const [dx, top] of [[-1, 40], [4, 31]]) h += `<rect x="${f1(p[0] + (dx - 1.8) * s)}" y="${f1(p[1] - (top + 6) * s)}" width="${f1(3.6 * s)}" height="${f1(10 * s)}" rx="${f1(1.8 * s)}" fill="#7A4A2A" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/>`;
        S.add(x + 0.12, y + 1.7, x + 0.28, y + 1.86, 0, 46, h);
      }
      return S.out();
    },
  },
  tamanpanggangan: {
    label: 'Panggangan bata',
    colors: { main: '#B5573A', accent: '#F2994A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), H = 25;
      const u0 = 0.15, u1 = 0.85, v0 = 0.2, v1 = 0.8, base = rect(x + u0, y + v0, u1 - u0, v1 - v0);
      // badan bata: susunan bata di sisi yang terlihat, lubang kayu bakar di depan
      let ln = '';
      for (const side of seenSides(g, base, 0)) {
        for (const z of [6.2, 12.4, 18.6]) ln += seg(side.at(0, z), side.at(1, z));
        for (let r = 0; r < 4; r++) for (let q = r % 2 ? 0.25 : 0.125; q < 1; q += 0.25) ln += seg(side.at(q, r * 6.2), side.at(q, Math.min(H, (r + 1) * 6.2)));
      }
      const hole = g.quadY(y + v1, x + 0.34, x + 0.66, 0, 14, '#3B2A22', 1.2) + (g.back ? '' : inkLine([A(0.4, v1, 2.6), A(0.6, v1, 2.6)], '#8A5A36', 2.4, s) + inkLine([A(0.44, v1, 6.4), A(0.58, v1, 5.4)], '#A8703F', 2.2, s));
      S.box(x + u0, y + v0, 0, u1 - u0, v1 - v0, H, C3(c.main), `<path d="${ln}" stroke="${shade(c.main, 0.34)}" stroke-width="${f1(0.9 * s)}" opacity=".8"/>` + hole);
      S.box(x + u0 - 0.04, y + v0 - 0.04, H, u1 - u0 + 0.08, v1 - v0 + 0.08, 3, C3(BATU));
      // bak arang membara & jeruji
      {
        const tu0 = u0 + 0.06, tu1 = u1 - 0.06, tv0 = v0 + 0.06, tv1 = v1 - 0.06, Z = H + 3;
        let h = prism(g, rect(x + tu0, y + tv0, tu1 - tu0, tv1 - tv0), Z, 3, C3('#4A4E63'), 1.3);
        h += g.poly([A(tu0 + 0.04, tv0 + 0.04, Z + 3.05), A(tu1 - 0.04, tv0 + 0.04, Z + 3.05), A(tu1 - 0.04, tv1 - 0.04, Z + 3.05), A(tu0 + 0.04, tv1 - 0.04, Z + 3.05)], '#2E2A2E', 1);
        const [gx, gy] = A(0.5, 0.5, Z + 3.1);
        h += `<ellipse class="blink" cx="${f1(gx)}" cy="${f1(gy)}" rx="${f1(15 * s)}" ry="${f1(7 * s)}" fill="${c.accent}" opacity=".8"/><ellipse class="blink" style="animation-delay:-.6s" cx="${f1(gx + 3 * s)}" cy="${f1(gy)}" rx="${f1(7 * s)}" ry="${f1(3.2 * s)}" fill="#FFE27A" opacity=".9"/>`;
        let bars = '';
        for (let u = tu0 + 0.08; u < tu1 - 0.04; u += 0.09) bars += seg(A(u, tv0 + 0.03, Z + 4.4), A(u, tv1 - 0.03, Z + 4.4));
        h += `<path d="${bars}" stroke="${INK}" stroke-width="${f1(1.7 * s)}" stroke-linecap="round"/><path d="${bars}" stroke="#9AA3B5" stroke-width="${f1(0.7 * s)}" stroke-linecap="round"/>`;
        // dua jagung bakar & dua tusuk sate
        const corn = (u: number, v: number, rot: number) => { const [px, py] = A(u, v, Z + 6); return `<g transform="translate(${f1(px)} ${f1(py)}) rotate(${rot}) scale(${f2(s * 0.74)})"><path d="M-10 0q-6 -6 -9 -4q4 2 5 4q-1 2 -5 4q3 2 9 -4Z" fill="#7FB04A" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><rect x="-11" y="-4" width="24" height="8" rx="4" fill="#F2C94C" stroke="${INK}" stroke-width="1.6"/><path d="M-4 -3.8l-1 7.6M3 -3.8l-1 7.6M9 -3.4l-1 6.8" stroke="#8A5A36" stroke-width="1.8"/></g>`; };
        const sate = (u: number, v: number) => { const a = A(u - 0.12, v + 0.02, Z + 5.4), b = A(u + 0.12, v - 0.02, Z + 5.4); let o = thinLine([a, b], '#E9D6A6', 1.4 * s); for (const t of [0.3, 0.5, 0.7]) { const p = lerp(a, b, t); o += `<rect x="${f1(p[0] - 2.4 * s)}" y="${f1(p[1] - 2.2 * s)}" width="${f1(4.8 * s)}" height="${f1(4 * s)}" rx="${f1(1.2 * s)}" fill="#A8622C" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`; } return o; };
        const items = [{ v: 0.4, h: corn(0.36, 0.4, -22) }, { v: 0.62, h: corn(0.44, 0.62, -26) }, { v: 0.36, h: sate(0.66, 0.36) }, { v: 0.56, h: sate(0.68, 0.56) }];
        h += items.sort((p, q) => A(0.5, p.v, 0)[1] - A(0.5, q.v, 0)[1]).map((i) => i.h).join('');
        h += wisp(gx - 6 * s, gy - 8 * s, s, 18, '#FFFFFF', 0.8) + wisp(gx + 8 * s, gy - 10 * s, s, 14, '#FFFFFF', 0.6);
        S.add(x + tu0, y + tv0, x + tu1, y + tv1, Z, Z + 12, h);
      }
      return S.out();
    },
  },
  tamankursimalas: {
    label: 'Kursi malas kayu',
    colors: { main: '#A8703F', accent: '#4F9A8C' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), wood = C3(c.main), dk = C3(shade(c.main, -0.22));
      const v0 = 0.18, v1 = d - 0.18, ZB = 11, uk = 0.74, ut = 0.24, zt = ZB + 42, zk = ZB + 3.5;
      for (const u of [0.3, w - 0.24]) for (const v of [v0 + 0.02, v1 - 0.1]) S.box(x + u, y + v, 0, 0.08, 0.08, ZB, dk, '', 1.1);
      S.box(x + 0.3, y + v0, ZB, uk - 0.3, v1 - v0, 3.5, wood);
      // rangka rebah berbilah & kasur bergaris
      let slats = '';
      for (let u = uk + 0.1; u < w - 0.1; u += 0.1) slats += seg(A(u, v0 + 0.02, zk), A(u, v1 - 0.02, zk));
      S.box(x + uk - 0.04, y + v0, ZB, w - 0.06 - uk + 0.04, v1 - v0, 3.5, wood, `<path d="${slats}" stroke="${shade(c.main, -0.3)}" stroke-width="${f1(0.9 * s)}"/>`);
      let st = '';
      for (let v = v0 + 0.14; v < v1 - 0.08; v += 0.12) st += seg(A(uk + 0.02, v, zk + 3.6), A(w - 0.16, v, zk + 3.6));
      S.box(x + uk, y + v0 + 0.04, zk, w - 0.14 - uk, v1 - v0 - 0.08, 3.5, C3(KRIM), `<path d="${st}" stroke="${c.accent}" stroke-width="${f1(2 * s)}" opacity=".85"/>`, 1.2);
      // sandaran miring: penyangga, papan, kasur bergaris & bantal kepala (kasur hanya terlihat dari depan)
      {
        const zAt = (u: number) => zk + ((uk - u) / (uk - ut)) * (zt - zk);
        const slope = (inset: number, lift: number, t0: number, t1: number) => { const a = ut + (uk - ut) * t0, b = ut + (uk - ut) * t1; return [[x + a, y + v0 + inset, zAt(a) + lift], [x + a, y + v1 - inset, zAt(a) + lift], [x + b, y + v1 - inset, zAt(b) + lift], [x + b, y + v0 + inset, zAt(b) + lift]]; };
        let brace = '';
        for (const v of [v0 + 0.06, v1 - 0.06]) brace += inkLine([A(0.34, v, zk), A(0.4, v, zAt(0.4) - 1)], shade(c.main, -0.22), 2.4, s);
        let panel = faces(g, [{ pts: slope(0, 0, 0, 1), n: [1, 0], c3: wood }], 1.4);
        if (g.back) {
          let sl = '';
          for (const t of [0.2, 0.4, 0.6, 0.8]) { const u = ut + (uk - ut) * t; sl += seg(A(u, v0 + 0.02, zAt(u)), A(u, v1 - 0.02, zAt(u))); }
          panel += `<path d="${sl}" stroke="${shade(c.main, -0.34)}" stroke-width="${f1(0.9 * s)}"/>`;
        } else {
          const cushion = (pts: Pt[]) => { let l = ''; for (let i = 1; i < 5; i++) l += seg(lerp(pts[0], pts[1], i / 5), lerp(pts[3], pts[2], i / 5)); return `<path d="${l}" stroke="${c.accent}" stroke-width="${f1(2 * s)}" opacity=".85"/>`; };
          panel += faces(g, [{ pts: slope(0.04, 3, 0.04, 1), n: [1, 0], c3: C3(KRIM), extra: cushion }], 1.2);
          panel += faces(g, [{ pts: slope(0.1, 6, 0.08, 0.34), n: [1, 0], c3: C3(c.accent) }], 1.2);
        }
        S.add(x + ut, y + v0, x + uk, y + v1, zk, zt + 6, g.back ? panel + brace : brace + panel);
      }
      return S.out();
    },
  },
  tamanbangkubatu: {
    label: 'Bangku batu berlumut',
    colors: { main: BATU, accent: '#6DA05A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), st = C3(c.main), dk = C3(shade(c.main, -0.14));
      const v0 = 0.2, v1 = d - 0.18, ZL = 9, TH = 6.5, slab = rect(x + 0.06, y + v0, w - 0.12, v1 - v0);
      for (const u of [0.2, w - 0.52]) S.box(x + u, y + v0 + 0.06, 0, 0.32, v1 - v0 - 0.12, ZL, dk);
      // lempeng dudukan: retakan, lumut di atas & menetes di sisi
      let top = `<path d="${pathD([A(0.5, v0 + 0.02, ZL + TH), A(0.56, v0 + 0.2, ZL + TH), A(0.5, v0 + 0.34, ZL + TH)], false)}${pathD([A(w - 0.4, v1 - 0.02, ZL + TH), A(w - 0.46, v1 - 0.2, ZL + TH)], false)}" fill="none" stroke="${shade(c.main, -0.34)}" stroke-width="${f1(0.9 * s)}" stroke-linecap="round"/>`;
      for (const [u, v, r] of [[0.24, v0 + 0.14, 0.11], [w - 0.3, v1 - 0.14, 0.13], [w / 2 + 0.2, v0 + 0.1, 0.07], [0.16, v1 - 0.1, 0.06]]) { const p = A(u, v, ZL + TH); top += `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="${f1(r * rk(g))}" ry="${f1(r * rk(g) * 0.5)}" fill="${c.accent}" opacity=".9"/>`; }
      let drip = '';
      for (const side of seenSides(g, slab, ZL)) {
        const n = 9, pts: Pt[] = [side.at(0, ZL + TH)];
        for (let i = 0; i <= n; i++) pts.push(side.at(i / n, ZL + TH - (i % 2 ? 3.6 : 1.4) - (i % 3 === 1 ? 1.4 : 0)));
        pts.push(side.at(1, ZL + TH));
        drip += `<path d="${pathD(pts)}" fill="${c.accent}" opacity=".85"/>`;
      }
      // daun gugur di atas bangku
      const lf = A(w / 2 - 0.2, (v0 + v1) / 2 + 0.04, ZL + TH);
      top += `<path d="M${f1(lf[0] - 5 * s)} ${f1(lf[1] + 1 * s)}Q${f1(lf[0] - 1 * s)} ${f1(lf[1] - 5 * s)} ${f1(lf[0] + 6 * s)} ${f1(lf[1] - 2 * s)}Q${f1(lf[0] + 2 * s)} ${f1(lf[1] + 3 * s)} ${f1(lf[0] - 5 * s)} ${f1(lf[1] + 1 * s)}Z" fill="#E9A23B" stroke="${INK}" stroke-width="${f1(0.9 * s)}" stroke-linejoin="round"/>`;
      S.box(x + 0.06, y + v0, ZL, w - 0.12, v1 - v0, TH, st, drip + top);
      // rumput & bunga liar di kaki bangku
      for (const [u, v, fl] of [[0.1, v1 + 0.06, 1], [w - 0.12, v1 + 0.04, 0], [w / 2, v0 - 0.08, 0]]) {
        const p = A(u, v, 0);
        S.add(x + u - 0.05, y + v - 0.03, x + u + 0.05, y + v + 0.03, 0, 10, tuft(p[0], p[1], s) + (fl ? `<circle cx="${f1(p[0] + 4 * s)}" cy="${f1(p[1] - 8 * s)}" r="${f1(2.2 * s)}" fill="#FFFDF7" stroke="${INK}" stroke-width="${f1(0.7 * s)}"/><circle cx="${f1(p[0] + 4 * s)}" cy="${f1(p[1] - 8 * s)}" r="${f1(0.9 * s)}" fill="#F7C548"/>` : ''));
      }
      return S.out();
    },
  },
  tamanlampubambu: {
    label: 'Lampu taman bambu',
    colors: { main: BAMBU, accent: '#FFE7A0' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g), dk = shade(c.main, -0.36);
      let o = shadowE(cx, cy, 0.26 * k, 0.13 * k);
      // batu kecil & rumput di kaki tiang
      o += rock(cx - 0.17 * k, cy + 1 * s, 6 * s, 3.6 * s, s, BATU, 2) + tuft(cx + 0.19 * k, cy + 1 * s, s);
      o += lathe(g, cu, cv, [[0, 0.075], [46, 0.064]], c.main, 1.4);
      for (const z of [11, 23, 35]) o += frontArc(g, cu, cv, z, 0.071, dk, 1.5);
      // kap anyaman bambu yang menyala
      const prof = [[46, 0.09], [51, 0.2], [59, 0.245], [67, 0.2], [72, 0.1]], [gx, gy] = at3(g, cu, cv, 59);
      o += glowC(gx, gy, 30 * s, c.accent, 0.36, 'blink') + lathe(g, cu, cv, prof, c.accent, 1.4);
      o += `<path d="${ribs(cx, cy, s, k, prof, 8)}" fill="none" stroke="${dk}" stroke-width="${f1(1 * s)}" opacity=".8"/>`;
      for (const [z, r] of [[51, 0.2], [59, 0.245], [67, 0.2]]) o += frontArc(g, cu, cv, z, r, dk, 1.2);
      // tudung ijuk kerucut
      o += lathe(g, cu, cv, [[71, 0.17], [73, 0.17], [84, 0.015]], '#6B4A2E', 1.4);
      const [tx, ty] = at3(g, cu, cv, 73);
      let ij = '';
      for (const dx of [-0.11, -0.05, 0.02, 0.09]) ij += seg([tx + dx * k, ty + 1.5 * s], [tx + dx * k * 0.3, ty - 8 * s]);
      return o + `<path d="${ij}" stroke="${shade('#6B4A2E', 0.3)}" stroke-width="${f1(0.9 * s)}"/>`;
    },
  },
  tamanrakpot: {
    label: 'Rak pot bertingkat',
    colors: { main: '#B98552', accent: GERABAH },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(shade(c.main, 0.12)), dk = C3(shade(c.main, -0.08));
      const tiers: [number, number, number][] = [[0.1, 0.36, 40], [0.37, 0.63, 26], [0.64, 0.9, 12]];
      const plant = (kind: number) => {
        switch (kind % 6) {
          case 0: return bungaLocal('#E0583F', 3);
          case 1: return aloeLocal('#5DA862');
          case 2: return bungaLocal('#F7C548', 4);
          case 3: return `<ellipse cx="0" cy="-8" rx="6.4" ry="8.6" fill="#5DA862" stroke="${INK}" stroke-width="1.2"/><path d="M-2.4 -15v13M2.4 -15v13" stroke="#3F8A4E" stroke-width=".9"/><circle cx="1" cy="-17.4" r="2.6" fill="#F28CA8" stroke="${INK}" stroke-width=".8"/>`;
          case 4: return bungaLocal('#F28CA8', 4);
          default: return bungaLocal('#B79AE8', 3);
        }
      };
      tiers.forEach(([v0, v1, top], ti) => {
        for (const u of [0.07, 0.88]) S.box(x + u, y + v0, 0, 0.05, v1 - v0, top, dk, '', 1.1);
        S.box(x + 0.12, y + v0, top - 3, 0.76, v1 - v0, 3, wood, '', 1.1);
        const us = ti === 0 ? [0.27, 0.5, 0.73] : [0.33, 0.67];
        us.forEach((u, i) => {
          const pu = x + u, pv = y + (v0 + v1) / 2, r = 0.092, [px, py] = at3(g, pu, pv, top + 9);
          S.add(pu - r, pv - r, pu + r, pv + r, top, top + 30, pot(g, pu, pv, r, 9, i % 2 ? shade(c.accent, 0.14) : c.accent, top) + atXY(px, py, s * 0.74, plant(ti * 2 + i)));
        });
      });
      return S.out();
    },
  },
  tamantempayan: {
    label: 'Tempayan teratai',
    colors: { main: '#6B4A3A', accent: '#FF9EB5' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g), Z = 27;
      let o = shadowE(cx, cy + 1 * s, 0.4 * k, 0.2 * k);
      o += lathe(g, cu, cv, [[0, 0.2], [2, 0.23], [12, 0.38], [20, 0.42], [25, 0.4], [25, 0.44], [Z + 1, 0.44]], c.main, 1.4);
      // hiasan glasir: pita & titik-titik
      o += frontArc(g, cu, cv, 20, 0.418, shade(c.main, 0.4), 1.6) + frontArc(g, cu, cv, 16.5, 0.405, shade(c.main, 0.4), 0.9);
      for (let i = 1; i < 8; i++) { const t = (Math.PI * i) / 8; o += `<circle cx="${f1(cx + 0.36 * k * Math.cos(t))}" cy="${f1(cy - 9.5 * s + 0.18 * k * Math.sin(t))}" r="${f1(1.3 * s)}" fill="${shade(c.main, 0.45)}"/>`; }
      o += flatE(g, cu, cv, Z + 1, 0.44, shade(c.main, 0.16), 1.4) + flatE(g, cu, cv, Z + 1, 0.37, '#3E97B8', 1.1);
      const W = (a: number, b: number) => at3(g, cu + a * 0.3, cv + b * 0.3, Z + 1);
      { const p = W(0.2, 0.55); o += `<path d="M${f1(p[0] - 6 * s)} ${f1(p[1])}q${f1(6 * s)} ${f1(2.6 * s)} ${f1(12 * s)} 0" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.2 * s)}" opacity=".75"/>`; }
      // daun & bunga teratai: yang jauh digambar dulu
      const parts: { p: Pt; h: (p: Pt) => string }[] = [
        { p: W(-0.5, -0.35), h: (p) => pad(p, 8, s) }, { p: W(0.45, -0.5), h: (p) => pad(p, 6.5, s, '#5DB36A') }, { p: W(0.55, 0.3), h: (p) => pad(p, 7, s) }, { p: W(-0.4, 0.5), h: (p) => pad(p, 6, s, '#5DB36A') },
        { p: W(-0.1, 0.05), h: (p) => lotus(p[0], p[1], 9.5 * s, s, c.accent) },
        { p: W(0.5, -0.45), h: (p) => thinLine([p, [p[0] + 1 * s, p[1] - 9 * s]], DAUN, 1.4 * s) + el(p[0] + 1 * s, p[1] - 12 * s, 2.6 * s, 4.4 * s, 8, shade(c.accent, -0.06), 0.9 * s) },
      ];
      return o + parts.sort((a, b) => a.p[1] - b.p[1]).map((q) => q.h(q.p)).join('');
    },
  },
  tamanpijakan: {
    label: 'Pijakan kayu bundar',
    colors: { main: '#D9B48A', accent: '#8A5A36' },
    draw(g, x, y, w, d, c) {
      const s = g.s, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const slice = (u: number, v: number, r: number, seed: number) => {
        const ring = (z: number, rr: number) => Array.from({ length: 14 }, (_, i) => { const a = (i / 14) * 2 * Math.PI, kk = 0.93 + 0.07 * Math.sin(seed + i * 1.9); return A(u + rr * kk * Math.cos(a), v + rr * kk * Math.sin(a), z); });
        const top = ring(3.4, r);
        let h = g.poly(hull([...top, ...ring(0, r)]), c.accent, 1.2) + g.poly(top, c.main, 1.2);
        for (const f of [0.72, 0.46, 0.2]) h += `<polygon points="${P(ring(3.4, r * f))}" fill="none" stroke="${shade(c.main, -0.24)}" stroke-width="${f1(0.8 * s)}"/>`;
        return h + `<path d="${seg(A(u, v, 3.4), A(u + r * 0.62, v + r * 0.3, 3.4))}" stroke="${shade(c.main, -0.34)}" stroke-width="${f1(0.8 * s)}" stroke-linecap="round"/>`;
      };
      const L = [[0.3, 0.3, 0.23, 1], [0.7, 0.68, 0.24, 2.4], [0.76, 0.24, 0.12, 4.1]].map(([u, v, r, sd]) => ({ k: A(u, v, 0)[1], h: slice(u, v, r, sd) }));
      let o = L.sort((a, b) => a.k - b.k).map((e) => e.h).join('');
      for (const [u, v] of [[0.24, 0.72], [0.5, 0.48], [0.9, 0.46]]) { const p = A(u, v, 0); o += tuft(p[0], p[1], s * 0.8); }
      return o;
    },
  },
  tamanapiunggun: {
    label: 'Api unggun',
    colors: { main: '#9A9488', accent: '#F2994A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g);
      const stones = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * 2 * Math.PI + 0.3, p = at3(g, cu + 0.36 * Math.cos(a), cv + 0.36 * Math.sin(a), 0); return { p, h: rock(p[0], p[1] + 3 * s, (6.4 + (i % 3)) * s, (4.4 + (i % 2)) * s, s, i % 2 ? c.main : shade(c.main, 0.12), i + 1) }; }).sort((a, b) => a.p[1] - b.p[1]);
      let o = shadowE(cx, cy, 0.44 * k, 0.22 * k) + flatE(g, cu, cv, 0, 0.3, '#3B2A22', 0, ' opacity=".55"');
      o += stones.filter((q) => q.p[1] < cy).map((q) => q.h).join('');
      // cahaya api, kayu bakar bersilang, nyala api, percik
      o += glowC(cx, cy - 16 * s, 30 * s, '#FFD27A', 0.32, 'blink');
      const log = (a: number, len: number, z: number) => {
        const p = at3(g, cu - Math.cos(a) * len, cv - Math.sin(a) * len, 2), q = at3(g, cu + Math.cos(a) * len * 0.5, cv + Math.sin(a) * len * 0.5, z);
        return { k: Math.max(p[1], q[1]), h: inkLine([p, q], '#8A5A36', 5, s) + `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="${f1(2.6 * s)}" ry="${f1(2.2 * s)}" fill="#D9B48A" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>` };
      };
      o += [log(0.2, 0.27, 9), log(2.3, 0.27, 9), log(4.4, 0.27, 9), log(1.2, 0.25, 8)].sort((a, b) => a.k - b.k).map((e) => e.h).join('');
      o += flame(cx - 5 * s, cy - 5 * s, s, 0.8) + flame(cx + 5 * s, cy - 4 * s, s, 0.74) + flame(cx, cy - 6 * s, s, 1.2);
      for (const [dx, dy, i] of [[-9, -34, 0], [7, -40, 1], [-2, -46, 2], [11, -28, 3]]) o += `<circle class="blink" style="animation-delay:-${f2(i * 0.43)}s" cx="${f1(cx + dx * s)}" cy="${f1(cy + dy * s)}" r="${f1(1.4 * s)}" fill="#FFE27A"/>`;
      return o + stones.filter((q) => q.p[1] >= cy).map((q) => q.h).join('');
    },
  },
};

/* ------------------------------------------------------------------ */
/* Tanaman & lampu untuk semua halaman                                   */
/* ------------------------------------------------------------------ */

const UMUM: Record<string, FurnDef> = {
  luarbugenvil: {
    label: 'Pot bunga kertas',
    colors: { main: GERABAH, accent: '#D9479B' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g), H = 26;
      let o = shadowE(cx, cy + 1 * s, 0.34 * k, 0.17 * k) + pot(g, cu, cv, 0.27, H, c.main);
      for (let i = 1; i < 7; i++) { const t = (Math.PI * i) / 7; o += `<circle cx="${f1(cx + 0.215 * k * Math.cos(t))}" cy="${f1(cy - 9 * s + 0.11 * k * Math.sin(t))}" r="${f1(1.3 * s)}" fill="${shade(c.main, 0.3)}"/>`; }
      return o + `<g class="canopy">${atXY(cx, cy - H * s, s, bugenvilLocal(c.accent))}</g>`;
    },
  },
  luarpucukmerah: {
    label: 'Pohon pucuk merah',
    colors: { main: '#4F9A57', accent: '#D94A3A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g), H = 18, r = 0.27;
      // pot semen persegi
      let o = shadowE(cx, cy + 1 * s, 0.4 * k, 0.2 * k) + prism(g, rect(cu - r, cv - r, 2 * r, 2 * r), 0, H - 4, C3('#C9C4B8')) + prism(g, rect(cu - r - 0.03, cv - r - 0.03, 2 * r + 0.06, 2 * r + 0.06), H - 4, 4, C3('#DAD5C9'), 1.3);
      o += g.poly([at3(g, cu - r + 0.04, cv - r + 0.04, H + 0.05), at3(g, cu + r - 0.04, cv - r + 0.04, H + 0.05), at3(g, cu + r - 0.04, cv + r - 0.04, H + 0.05), at3(g, cu - r + 0.04, cv + r - 0.04, H + 0.05)], '#5A3A22', 1);
      return o + `<g class="canopy">${atXY(cx, cy - H * s, s, pucukLocal(c.main, c.accent))}</g>`;
    },
  },
  luarpalem: {
    label: 'Pot palem kuning',
    colors: { main: '#5DA862', accent: '#E2C35A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, [cx, cy] = g.iso(cu, cv), k = rk(g), H = 22, prof = [[0, 0.2], [3, 0.23], [H - 3, 0.29], [H - 3, 0.31], [H, 0.31]], col = '#C9A35A';
      // keranjang anyam
      let o = shadowE(cx, cy + 1 * s, 0.36 * k, 0.18 * k) + lathe(g, cu, cv, prof, col, 1.4);
      o += `<path d="${ribs(cx, cy, s, k, prof.slice(0, 3), 9)}" fill="none" stroke="${shade(col, -0.32)}" stroke-width="${f1(0.9 * s)}" opacity=".8"/>`;
      for (const [z, r] of [[7, 0.243], [13, 0.268], [H - 3, 0.3]]) o += frontArc(g, cu, cv, z, r, shade(col, -0.32), 1.1);
      o += flatE(g, cu, cv, H, 0.31, shade(col, 0.14), 1.3) + flatE(g, cu, cv, H, 0.25, '#5A3A22', 0.9);
      return o + `<g class="canopy">${atXY(cx, cy - H * s, s, palemLocal(c.main, c.accent))}</g>`;
    },
  },
  luarjamur: {
    label: 'Lampu taman jamur',
    colors: { main: '#E0583F', accent: '#FFE7A0' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), k = rk(g);
      const shroom = (u: number, v: number, r: number, hs: number, hc: number, i: number) => {
        const cu = x + u, cv = y + v, [cx, cy] = g.iso(cu, cv), [gx, gy] = at3(g, cu, cv, hs);
        let h = shadowE(cx, cy, r * 0.8 * k, r * 0.4 * k) + lathe(g, cu, cv, [[0, r * 0.42], [hs * 0.5, r * 0.3], [hs, r * 0.36]], KRIM, 1.3);
        h += glowC(gx, gy + 2 * s, r * 1.5 * k, c.accent, 0.4, 'blink').replace('class="blink"', `class="blink" style="animation-delay:-${f2(i * 0.7)}s"`);
        // sisi bawah tudung menyala, lalu tudung merah berbintik
        h += flatE(g, cu, cv, hs, r * 0.96, c.accent, 1.2) + dome(g, cu, cv, hs + 1.2, r, hc, c.main);
        for (const [dx, dy, rr] of [[-0.5, 0.34, 0.15], [0.42, 0.42, 0.13], [-0.05, 0.72, 0.16], [0.62, 0.12, 0.09], [-0.7, 0.08, 0.09]]) h += `<ellipse cx="${f1(gx + dx * r * k)}" cy="${f1(gy - 1.2 * s - dy * hc * s)}" rx="${f1(rr * r * k)}" ry="${f1(rr * r * k * 0.72)}" fill="#FFFDF7"/>`;
        S.add(cu - r, cv - r, cu + r, cv + r, 0, hs + hc, h);
      };
      shroom(0.42, 0.42, 0.3, 23, 17, 0);
      shroom(0.76, 0.7, 0.17, 11, 10, 1);
      const p = at3(g, x + 0.2, y + 0.8, 0);
      S.add(x + 0.15, y + 0.75, x + 0.25, y + 0.85, 0, 9, tuft(p[0], p[1], s));
      return S.out();
    },
  },
  luargerabah: {
    label: 'Trio pot gerabah',
    colors: { main: GERABAH, accent: '#E0583F' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), k = rk(g);
      const one = (u: number, v: number, r: number, hgt: number, col: string, plant: string, ks: number) => {
        const cu = x + u, cv = y + v, [cx, cy] = g.iso(cu, cv), [px, py] = at3(g, cu, cv, hgt);
        S.add(cu - r, cv - r, cu + r, cv + r, 0, hgt + 30, shadowE(cx, cy + 1 * s, r * 1.2 * k, r * 0.6 * k) + pot(g, cu, cv, r, hgt, col) + atXY(px, py, s * ks, plant));
      };
      one(0.36, 0.34, 0.22, 23, c.main, aloeLocal('#5DA862'), 1.2);
      one(0.74, 0.52, 0.16, 16, shade(c.main, 0.14), bungaLocal(c.accent, 5), 0.95);
      one(0.4, 0.78, 0.115, 11, shade(c.main, -0.1), `<ellipse cx="0" cy="-7" rx="6.6" ry="8" fill="#5DA862" stroke="${INK}" stroke-width="1.2"/><path d="M-2.6 -14v12M2.6 -14v12" stroke="#3F8A4E" stroke-width=".9"/><circle cx="0" cy="-16" r="2.6" fill="#F7C548" stroke="${INK}" stroke-width=".8"/>`, 0.86);
      return S.out();
    },
  },
};

registerArt({}, { ...TERAS, ...TAMAN, ...UMUM });

/* ------------------------------------------------------------------ */
/* Lantai khusus ruangan                                                 */
/* ------------------------------------------------------------------ */

const FLOOR_KEYS = ['terastegel', 'tamanrumput'];
const rnd = (t: number) => { const v = Math.sin(t) * 43758.5453; return v - Math.floor(v); };

/**
 * Tegel Teras: tegel terakota 2×2 per petak, nat krem, belah ketupat krem di tengah & segitiga gelap di sudut (jadi
 * belah ketupat bersama tetangga). Rumput Taman: rumput pangkas bergaris (baris berselang terang-gelap), semanggi,
 * bunga aster kecil & kerikil. Satu poligon dasar + beberapa path per petak; tidak menangkap ketukan.
 */
const floorPattern: FloorPattern = (g, floor, i, j, edit) => {
  if (!FLOOR_KEYS.includes(floor.key)) return '';
  const s = g.s, q = (u: number, v: number) => g.iso(i + u, j + v), pe = ' pointer-events="none"', kk = Math.max(0.55, Math.min(1, s));
  const tile = P([q(0, 0), q(1, 0), q(1, 1), q(0, 1)]);
  const quad = (u0: number, v0: number, du: number, dv: number) => pathD([q(u0, v0), q(u0 + du, v0), q(u0 + du, v0 + dv), q(u0, v0 + dv)]);
  const R = (n: number) => rnd(i * 12.9898 + j * 78.233 + n * 37.719);
  if (floor.key === 'terastegel') {
    let o = `<polygon points="${tile}" fill="${floor.main}" stroke="${floor.accent}" stroke-width="${f1(1.2 * kk)}"${pe}/>`;
    o += `<path d="${quad(0, 0, 0.5, 0.5)}${quad(0.5, 0.5, 0.5, 0.5)}" fill="${shade(floor.main, 0.09)}"${pe}/>`;
    if ((i * 5 + j * 3) % 4 === 0) o += `<path d="${quad(0.5, 0, 0.5, 0.5)}" fill="${shade(floor.main, -0.07)}"${pe}/>`;
    o += `<path d="${seg(q(0.5, 0), q(0.5, 1))}${seg(q(0, 0.5), q(1, 0.5))}" stroke="${floor.accent}" stroke-width="${f1(1 * kk)}"${pe}/>`;
    if (edit) return o;
    let cor = '';
    for (const [cu, cv] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const du = cu ? -1 : 1, dv = cv ? -1 : 1; cor += pathD([q(cu, cv), q(cu + du * 0.13, cv), q(cu, cv + dv * 0.13)]); }
    o += `<path d="${cor}" fill="${shade(floor.main, -0.32)}"${pe}/>`;
    return o + `<path d="${pathD([q(0.5, 0.37), q(0.63, 0.5), q(0.5, 0.63), q(0.37, 0.5)])}" fill="${floor.accent}" stroke="${shade(floor.main, -0.3)}" stroke-width="${f1(0.7 * kk)}"${pe}/>`;
  }
  // rumput taman: baris berselang (arah u), garis pangkas halus
  const fill = j % 2 ? floor.main : floor.accent;
  let o = `<polygon points="${tile}" fill="${fill}" stroke="${shade(fill, -0.1)}" stroke-width=".8"${pe}/>`;
  o += `<path d="${seg(q(0.06, 0.3), q(0.94, 0.3))}${seg(q(0.06, 0.72), q(0.94, 0.72))}" stroke="${shade(fill, 0.16)}" stroke-width="${f1(1.1 * kk)}" stroke-linecap="round" opacity=".7"${pe}/>`;
  if (edit) return o;
  const pick = Math.floor(R(1) * 6);
  if (pick === 0) {
    // semanggi berdaun tiga
    const c0 = q(0.25 + R(2) * 0.5, 0.25 + R(3) * 0.5), r = 2.6 * kk;
    let cl = '';
    for (const [dx, dy] of [[0, -1], [-0.9, 0.5], [0.9, 0.5]]) cl += `M${f1(c0[0] + dx * r - r)} ${f1(c0[1] + dy * r * 0.6)}a${f1(r)} ${f1(r * 0.62)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r * 0.62)} 0 1 0 ${f1(-2 * r)} 0Z`;
    o += `<path d="${cl}" fill="${shade(floor.main, -0.2)}"${pe}/>`;
  } else if (pick === 1) {
    // dua aster putih kecil
    for (const n of [4, 6]) { const c0 = q(0.2 + R(n) * 0.6, 0.2 + R(n + 1) * 0.6); o += `<circle cx="${f1(c0[0])}" cy="${f1(c0[1])}" r="${f1(2.3 * kk)}" fill="#FFFDF7" stroke="${shade(floor.main, -0.3)}" stroke-width=".6"${pe}/><circle cx="${f1(c0[0])}" cy="${f1(c0[1])}" r="${f1(0.9 * kk)}" fill="#F7C548"${pe}/>`; }
  } else if (pick === 2) {
    const c0 = q(0.3 + R(8) * 0.4, 0.3 + R(9) * 0.4);
    o += `<path d="M${f1(c0[0] - 4 * kk)} ${f1(c0[1] + 2 * kk)}l${f1(1.6 * kk)} ${f1(-6 * kk)}M${f1(c0[0])} ${f1(c0[1] + 2 * kk)}v${f1(-7.6 * kk)}M${f1(c0[0] + 4 * kk)} ${f1(c0[1] + 2 * kk)}l${f1(-1.6 * kk)} ${f1(-6 * kk)}" stroke="${shade(floor.main, -0.26)}" stroke-width="${f1(1.4 * kk)}" stroke-linecap="round" fill="none"${pe}/>`;
  } else if (pick === 3 && (i + j) % 2) {
    // kerikil putih
    let pb = '';
    for (const n of [10, 12]) { const c0 = q(0.2 + R(n) * 0.6, 0.2 + R(n + 1) * 0.6), r = (1.8 + R(n + 2)) * kk; pb += `M${f1(c0[0] - r)} ${f1(c0[1])}a${f1(r)} ${f1(r * 0.6)} 0 1 0 ${f1(2 * r)} 0a${f1(r)} ${f1(r * 0.6)} 0 1 0 ${f1(-2 * r)} 0Z`; }
    o += `<path d="${pb}" fill="#ECE7DA" stroke="${shade(floor.main, -0.34)}" stroke-width=".6"${pe}/>`;
  }
  return o;
};

registerSurfaces(
  {},
  {
    terastegel: { label: 'Tegel teras terakota', colors: { main: '#C9764E', accent: '#F1DFC0' } },
    tamanrumput: { label: 'Rumput taman pangkas', colors: { main: '#7FC06A', accent: '#8FCB76' } },
  },
  undefined,
  floorPattern,
);

/** kunci gambar paket konten 28 (untuk uji & galeri) */
export const RUMAH_LUAR_ART = { teras: Object.keys(TERAS), taman: Object.keys(TAMAN), umum: Object.keys(UMUM), floor: FLOOR_KEYS };

// ikon toko kedua ruangan luar: lantai khusus & satu mebel khasnya di dalam pagar (bukan rumput polos)
registerRoomLooks({
  terasdepan: { label: 'Teras Depan', colors: { main: '#D9B26A', accent: '#C9764E' }, wall: 'polos', floor: 'terastegel', furn: { key: 'teraskursi', w: 1, d: 1 } },
  tamanbelakang: { label: 'Taman Belakang', colors: { main: '#D9B26A', accent: '#7FC06A' }, wall: 'polos', floor: 'tamanrumput', furn: { key: 'tamantempayan', w: 1, d: 1 } },
});
