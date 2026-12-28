// Gambar paket konten 29 (Rumah Dalam): Ruang Makan & Ruang Belajar yang dibeli dengan koin di Toko Bangunan, beserta
// mebel koinnya di Mebel Jati (meja makan bundar putar, kursi makan, lemari makan kasa, tudung saji, bakul nasi, teko
// blirik, bufet, tatakan buah, troli saji; rak buku tinggi bertangga, meja komputer, kursi putar, bola dunia, papan tulis
// beroda, kursi baca, tumpukan buku, rak piala, lampu baca, meja sains; lampu lengkung, tikar pandan, rak sudut, meja pot
// sirih gading, sekat rotan), dua mebel khas ruangan (tumpeng mini & meja lipat lesehan), dan dinding & lantai khusus
// kedua ruangan. Semua orisinal: garis INK, isian datar, warna bisa diganti dari admin, tanpa merek, tulisan, atau
// simbol keagamaan.
//
// 4 arah: seperti art-toko3.ts, tiap mebel dibangun dengan "scene" (bagian berkotak batas, diurutkan belakang → depan),
// jadi tampak belakang (2× & 3× putar) benar tanpa gambar kedua. Hiasan yang hanya ada di sisi depan (pintu, laci, layar
// komputer, coretan kapur, punggung buku) memakai g.quadY atau dicek dengan g.back; coretan kapur dicermin balik dengan
// g.flip supaya angka tidak terbalik. Gerak kecil (uap nasi, kursor layar, gelembung labu) memakai kelas water & blink
// yang sudah ada di CSS game, jadi ikut diam saat Kurangi animasi / prefers-reduced-motion.
//
// Dinding khusus: rak piring hias & kartu huruf diletakkan di dekat plafon (di atas jendela & lukisan) supaya tampil di
// dinding kiri maupun kanan dan tidak pernah terpotong jendela, di ruangan ukuran berapa pun.
import {
  INK, P, shade, registerArt, registerSurfaces, registerRoomLooks, WALL_KIT, C3, f1, at3, rk, inkLine, thinLine, prism, lathe, flatE, frontArc, onY, glowC, shadowE, wisp,
  type IsoCtx, type FurnDef, type WallPattern, type FloorPattern,
} from './art';
import { SCENE_KIT } from './art-toko3';

const { scene, rect, circ } = SCENE_KIT;
type Pt = number[];
type Scene = ReturnType<typeof scene>;

/* ------------------------------------------------------------------ */
/* Bantuan kecil                                                         */
/* ------------------------------------------------------------------ */

const seg = (a: Pt, b: Pt) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`;
const pathD = (pts: Pt[], close = true) => `M${P(pts).replace(/ /g, 'L')}${close ? 'Z' : ''}`;
/** elips di layar (benda kecil yang selalu menghadap kamera: buah, lauk) */
const ell = (cx: number, cy: number, rx: number, ry: number, fill: string, s: number, sw = 1, extra = '') =>
  `<ellipse cx="${f1(cx)}" cy="${f1(cy)}" rx="${f1(rx)}" ry="${f1(ry)}" fill="${fill}"${sw ? ` stroke="${INK}" stroke-width="${f1(sw * s)}"` : ''}${extra}/>`;
const WOOD = '#A8703F';
const CREAM = '#F4EBD8';
const BRASS = '#E9B949';
const BOOK = ['#E0583F', '#3F7FBF', '#F2B632', '#3FA06A', '#9A6FC0', '#F2EEE3', '#E7A1C9', '#4FB3B0'];

/**
 * Sisi tegak alas segi-banyak yang menghadap kamera (logika sama dengan prism): fungsi titik (t sepanjang sisi, z) &
 * titik ujung alasnya, untuk corak di sisi itu (tepi halaman buku, juntai taplak).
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
/** tabung tegak (lathe lurus + tutup atas) sebagai satu bagian scene */
function cyl(S: Scene, g: IsoCtx, cu: number, cv: number, r: number, z0: number, z1: number, fill: string, top = shade(fill, 0.12), extra = '', sw = 1.3) {
  S.add(cu - r, cv - r, cu + r, cv + r, z0, z1, lathe(g, cu, cv, [[z0, r], [z1, r]], fill, sw) + flatE(g, cu, cv, z1, r, top, sw) + extra);
}
/** empat kaki balok di sudut persegi (u0, v0)–(u1, v1) */
function legs4(S: Scene, u0: number, v0: number, u1: number, v1: number, t: number, h: number, c3: string[], z = 0) {
  for (const [a, b] of [[u0, v0], [u1 - t, v0], [u0, v1 - t], [u1 - t, v1 - t]]) S.box(a, b, z, t, t, h, c3, '', 1.2);
}
/** garis sambungan papan tegak di bidang y = Y (sisi belakang lemari) */
function planks(g: IsoCtx, Y: number, u0: number, u1: number, z0: number, z1: number, n: number, col: string) {
  let d = '';
  for (let i = 1; i < n; i++) { const u = u0 + ((u1 - u0) * i) / n; d += seg(at3(g, u, Y, z0), at3(g, u, Y, z1)); }
  return `<path d="${d}" stroke="${col}" stroke-width="${f1(1 * g.s)}" fill="none"/>`;
}
/** gelas teh belimbing (teh cokelat keemasan) sebagai bagian scene */
function glass(S: Scene, g: IsoCtx, cu: number, cv: number, z: number, h = 9, tea = '#C8782F') {
  const r = 0.045;
  S.add(cu - r, cv - r, cu + r, cv + r, z, z + h, lathe(g, cu, cv, [[z, r * 0.8], [z + h, r]], '#EAF6FA', 1) + lathe(g, cu, cv, [[z + 0.6, r * 0.74], [z + h * 0.72, r * 0.9]], tea, 0) + flatE(g, cu, cv, z + h * 0.72, r * 0.9, shade(tea, 0.2), 0) + flatE(g, cu, cv, z + h, r, 'none', 0.9));
}
/** piring putih + isinya (fungsi isi menerima titik tengah piring di layar) */
function plate(S: Scene, g: IsoCtx, cu: number, cv: number, z: number, r: number, food: (px: number, py: number) => string = () => '', rim = '#FFFDF7') {
  const [px, py] = at3(g, cu, cv, z + 1);
  S.add(cu - r, cv - r, cu + r, cv + r, z, z + 5, flatE(g, cu, cv, z + 0.6, r, rim, 1.1) + flatE(g, cu, cv, z + 1, r * 0.68, '#EFE8D8', 0) + food(px, py));
}
/** mangkuk + isi (warna kuah / sambal) */
function bowl(S: Scene, g: IsoCtx, cu: number, cv: number, z: number, r: number, fill: string, isi: string, extra: (px: number, py: number) => string = () => '') {
  const [px, py] = at3(g, cu, cv, z + r * 30);
  S.add(cu - r, cv - r, cu + r, cv + r, z, z + r * 30 + 2, lathe(g, cu, cv, [[z, r * 0.45], [z + r * 12, r * 0.8], [z + r * 30, r]], fill, 1.1) + flatE(g, cu, cv, z + r * 30, r, shade(fill, 0.1), 1) + flatE(g, cu, cv, z + r * 30, r * 0.8, isi, 0) + extra(px, py));
}
/** daun kecil lonjong di layar */
const leaf = (lx: number, ly: number, r: number, a: number, fill: string, s: number, sw = 0.8) =>
  `<ellipse cx="${f1(lx)}" cy="${f1(ly)}" rx="${f1(r * s)}" ry="${f1(r * 0.5 * s)}" transform="rotate(${f1(a)} ${f1(lx)} ${f1(ly)})" fill="${fill}" stroke="${INK}" stroke-width="${f1(sw * s)}"/>`;
/** buah bulat kecil berkilau */
const fruit = (fx: number, fy: number, r: number, fill: string, s: number) =>
  circ(fx, fy, r, fill, s, 1) + `<path d="M${f1(fx - r * 0.45)} ${f1(fy - r * 0.35)}a${f1(r * 0.4)} ${f1(r * 0.3)} 0 0 1 ${f1(r * 0.5)} ${f1(-r * 0.25)}" fill="none" stroke="#FFFFFF" stroke-width="${f1(0.9 * s)}" opacity=".75" stroke-linecap="round"/>`;
/** deretan buku tegak (punggung buku) di bidang depan y = Y, dari u0 sampai u1 di atas papan setinggi z */
function bookRow(g: IsoCtx, Y: number, u0: number, u1: number, z: number, hmax: number, seed: number) {
  let o = '', band = '', u = u0, i = seed;
  for (; u < u1 - 0.035; i++) {
    const bw = 0.042 + ((i * 37) % 4) * 0.011, bh = hmax - ((i * 13) % 5) * 1.6, col = BOOK[(i * 5 + (i >> 2)) % BOOK.length];
    if (u + bw > u1) break;
    // sesekali satu buku bersandar miring
    const lean = (i * 7) % 11 === 3 && u + bw + 0.03 < u1 ? 0.028 : 0;
    o += g.poly([at3(g, u, Y, z), at3(g, u + bw, Y, z), at3(g, u + bw + lean, Y, z + bh), at3(g, u + lean, Y, z + bh)], col, 0.8);
    band += seg(at3(g, u + lean * 0.75, Y, z + bh * 0.75), at3(g, u + bw + lean * 0.75, Y, z + bh * 0.75));
    u += bw + lean + 0.004;
  }
  // pita judul di punggung buku: satu path untuk sebaris
  return o + `<path d="${band}" stroke="#FFFDF7" stroke-width="${f1(0.9 * g.s)}" opacity=".8"/>`;
}
/** buku rebah (balok sampul + tepi halaman krem di sisi pendek yang terlihat) sebagai bagian scene */
function bookFlat(S: Scene, g: IsoCtx, u: number, v: number, z: number, bw: number, bd: number, h: number, col: string) {
  const base = rect(u, v, bw, bd);
  let o = prism(g, base, z, h, C3(col), 1.1);
  for (const side of seenSides(g, base, z)) if (Math.abs(side.a[0] - side.b[0]) < 1e-6) o += g.poly([side.at(0.06, z + h * 0.2), side.at(0.94, z + h * 0.2), side.at(0.94, z + h * 0.8), side.at(0.06, z + h * 0.8)], '#FBF6E9', 0.6);
  S.add(u, v, u + bw, v + bd, z, z + h, o);
}
/** buku terbuka di bidang datar (dua halaman sedikit terangkat di tengah) */
function openBook(S: Scene, g: IsoCtx, u: number, v: number, z: number, bw: number, bd: number, cover: string) {
  const s = g.s, A = (a: number, b: number, zz: number) => at3(g, u + a, v + b, zz), m = bw / 2;
  let o = g.poly([A(0, 0, z + 0.3), A(bw, 0, z + 0.3), A(bw, bd, z + 0.3), A(0, bd, z + 0.3)], cover, 1);
  o += g.poly([A(0.02, 0.02, z + 0.8), A(m, 0.02, z + 2.2), A(m, bd - 0.02, z + 2.2), A(0.02, bd - 0.02, z + 0.8)], '#FFFDF7', 0.9);
  o += g.poly([A(bw - 0.02, 0.02, z + 0.8), A(m, 0.02, z + 2.2), A(m, bd - 0.02, z + 2.2), A(bw - 0.02, bd - 0.02, z + 0.8)], '#FBF6E9', 0.9);
  let ln = '';
  for (const t of [0.3, 0.5, 0.7]) for (const [a0, a1] of [[0.07, m - 0.04], [m + 0.04, bw - 0.07]]) ln += seg(A(a0, bd * t, z + 1.6), A(a1, bd * t, z + 1.6));
  S.add(u, v, u + bw, v + bd, z, z + 2.4, o + `<path d="${ln}" stroke="#9AA7B8" stroke-width="${f1(0.8 * s)}"/>`);
}

/**
 * Huruf & angka kapur (garis sederhana di kotak 4×6): dipakai papan tulis beroda & dinding papan kapur. m memetakan
 * (px ke samping, px ke atas) ke layar; sc = besar huruf.
 */
const GLYPH: Record<string, number[][][]> = {
  '1': [[[1, 4.8], [2.2, 6], [2.2, 0]], [[1, 0], [3.4, 0]]],
  '2': [[[0.2, 4.8], [1.2, 6], [2.9, 6], [3.8, 4.9], [3.6, 3.6], [0.2, 0], [4, 0]]],
  '3': [[[0.3, 6], [3.8, 6], [1.9, 3.6], [3.2, 3.4], [3.9, 2.2], [3.5, 0.7], [2.2, 0], [0.3, 0.6]]],
  '5': [[[3.8, 6], [0.5, 6], [0.4, 3.5], [2.6, 3.7], [3.8, 2.7], [3.7, 1], [2.5, 0], [0.3, 0.4]]],
  '+': [[[0.3, 3], [3.7, 3]], [[2, 1.2], [2, 4.8]]],
  '=': [[[0.4, 3.9], [3.6, 3.9]], [[0.4, 2.1], [3.6, 2.1]]],
  A: [[[0, 0], [2, 6], [4, 0]], [[0.9, 2.2], [3.1, 2.2]]],
  B: [[[0.4, 0], [0.4, 6], [2.8, 6], [3.6, 5], [2.8, 3.3], [0.4, 3.3]], [[2.8, 3.3], [3.9, 1.8], [3, 0], [0.4, 0]]],
  C: [[[3.8, 4.9], [2.8, 6], [1.3, 6], [0.3, 4.8], [0.3, 1.2], [1.3, 0], [2.8, 0], [3.8, 1.1]]],
  bintang: [[[2, 6.2], [2.8, 3.9], [5, 3.8], [3.3, 2.3], [3.9, 0], [2, 1.4], [0.1, 0], [0.7, 2.3], [-1, 3.8], [1.2, 3.9], [2, 6.2]]],
  rumah: [[[0, 0], [0, 3.4], [2.5, 6], [5, 3.4], [5, 0], [0, 0]], [[1.8, 0], [1.8, 2.2], [3.2, 2.2], [3.2, 0]]],
  hati: [[[2, 0.2], [0.1, 2.9], [0.2, 4.6], [1.1, 5.4], [2, 4.5], [2.9, 5.4], [3.8, 4.6], [3.9, 2.9], [2, 0.2]]],
  segitiga: [[[0, 0], [2.2, 4.4], [4.4, 0], [0, 0]]],
  bulat: [[[2, 0], [0.6, 0.6], [0, 2], [0.6, 3.4], [2, 4], [3.4, 3.4], [4, 2], [3.4, 0.6], [2, 0]]],
};
function chalk(m: (hx: number, vy: number) => Pt, text: string[], hx0: number, vy0: number, sc: number, dir = 1) {
  let d = '', hx = hx0;
  for (const ch of text) {
    for (const st of GLYPH[ch] ?? []) d += pathD(st.map(([a, b]) => m(hx + dir * a * sc, vy0 + b * sc)), false);
    hx += dir * (ch.length > 1 ? 7 : 5.6) * sc;
  }
  return d;
}

/* ================================================================== */
/* Ruang Makan                                                          */
/* ================================================================== */

const MAKAN: Record<string, FurnDef> = {
  makanmeja: {
    label: 'Meja makan bundar putar',
    colors: { main: WOOD, accent: '#E9C46A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), k = Math.min(w, d) / 2, K = rk(g) * k, cu = x + w / 2, cv = y + d / 2, R = 0.9 * k, T = 28;
      const dk = shade(c.main, -0.22), [fx, fy] = g.iso(cu, cv);
      S.add(x, y, x + w, y + d, 0, 0, shadowE(fx, fy, 0.86 * K, 0.43 * K));
      // empat kaki bubut & palang silang
      for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const lu = cu + a * 0.5 * k, lv = cv + b * 0.5 * k;
        S.add(lu - 0.08, lv - 0.08, lu + 0.08, lv + 0.08, 0, T - 4, lathe(g, lu, lv, [[0, 0.05], [3, 0.075], [6, 0.05], [T - 9, 0.06], [T - 4, 0.08]], dk, 1.4));
      }
      S.add(cu - 0.5 * k, cv - 0.04, cu + 0.5 * k, cv + 0.04, 7, 10, inkLine([at3(g, cu - 0.5 * k, cv - 0.5 * k, 8.5), at3(g, cu + 0.5 * k, cv + 0.5 * k, 8.5)], dk, 2.4, s) + inkLine([at3(g, cu + 0.5 * k, cv - 0.5 * k, 8.5), at3(g, cu - 0.5 * k, cv + 0.5 * k, 8.5)], dk, 2.4, s));
      // daun meja bundar
      {
        let h = lathe(g, cu, cv, [[T - 4, R - 0.06 * k], [T - 2, R], [T + 1, R]], shade(c.main, -0.08)) + flatE(g, cu, cv, T + 1, R, shade(c.main, 0.16));
        h += flatE(g, cu, cv, T + 1, R - 0.09 * k, 'none', 0, ` stroke="${shade(c.main, -0.1)}" stroke-width="${f1(1 * s)}"`);
        S.add(cu - R, cv - R, cu + R, cv + R, T - 4, T + 1, h);
      }
      const Z = T + 1, ZL = Z + 3.4, rl = 0.47 * k;
      // meja putar di tengah
      {
        let h = lathe(g, cu, cv, [[Z, 0.12 * k], [Z + 2, 0.12 * k]], dk, 1.1) + lathe(g, cu, cv, [[Z + 2, rl], [ZL, rl]], shade(c.accent, -0.12), 1.2) + flatE(g, cu, cv, ZL, rl, c.accent, 1.2);
        h += flatE(g, cu, cv, ZL, rl - 0.05 * k, 'none', 0, ` stroke="${shade(c.accent, -0.2)}" stroke-width="${f1(0.9 * s)}" stroke-dasharray="${f1(3 * s)} ${f1(2.2 * s)}"`);
        S.add(cu - rl, cv - rl, cu + rl, cv + rl, Z, ZL, h);
      }
      // hidangan di meja putar: ikan goreng, sayur berkuah, sambal, lalapan
      plate(S, g, cu - 0.2 * k, cv - 0.06 * k, ZL, 0.19 * k, (px, py) =>
        `<g transform="rotate(-14 ${f1(px)} ${f1(py)})"><path d="M${f1(px - 9 * s)} ${f1(py - 1.4 * s)}Q${f1(px - 2 * s)} ${f1(py - 6.4 * s)} ${f1(px + 6 * s)} ${f1(py - 1.6 * s)}l${f1(4 * s)} ${f1(-2.6 * s)}v${f1(5.6 * s)}l${f1(-4 * s)} ${f1(-2.2 * s)}Q${f1(px - 2 * s)} ${f1(py + 3 * s)} ${f1(px - 9 * s)} ${f1(py - 1.4 * s)}Z" fill="#D9893A" stroke="${INK}" stroke-width="${f1(1 * s)}" stroke-linejoin="round"/><path d="M${f1(px - 3 * s)} ${f1(py - 3.6 * s)}l${f1(1.4 * s)} ${f1(3.6 * s)}M${f1(px)} ${f1(py - 3.8 * s)}l${f1(1.4 * s)} ${f1(3.6 * s)}M${f1(px + 3 * s)} ${f1(py - 3.2 * s)}l${f1(1.2 * s)} ${f1(3 * s)}" stroke="#8A4B1E" stroke-width="${f1(0.8 * s)}" fill="none"/>${circ(px - 6.6 * s, py - 1.8 * s, 0.7 * s, INK, s, 0)}</g>` + leaf(px - 5 * s, py + 3.4 * s, 2.6, 20, '#6BA35A', s, 0.6));
      bowl(S, g, cu + 0.19 * k, cv - 0.2 * k, ZL, 0.15 * k, '#FFFDF7', '#E9B23A', (px, py) => leaf(px - 2 * s, py, 2.4, -20, '#4F9A5A', s, 0.5) + circ(px + 2.4 * s, py + 0.4 * s, 1.4 * s, '#E0583F', s, 0.5) + circ(px + 0.2 * s, py - 1.2 * s, 1.2 * s, '#F4EAD2', s, 0.5) + wisp(px - 1 * s, py - 3 * s, s, 11) + wisp(px + 4 * s, py - 2 * s, s, 9));
      bowl(S, g, cu + 0.22 * k, cv + 0.2 * k, ZL, 0.085 * k, '#8C8A78', '#C0392B');
      plate(S, g, cu - 0.08 * k, cv + 0.27 * k, ZL, 0.14 * k, (px, py) => [[-4, 0], [-1, -1.6], [2.4, 0.2], [0, 1.4]].map(([a, b], i) => ell(px + a * s, py + b * s - 0.6 * s, 2.6 * s, 1.7 * s, i % 2 ? '#B8D98A' : '#9CCB6A', s, 0.6) + ell(px + a * s, py + b * s - 0.6 * s, 1.2 * s, 0.8 * s, '#E6F2C6', s, 0)).join('') + leaf(px + 4.4 * s, py - 2 * s, 2.6, -30, '#3F8A4E', s, 0.6));
      // empat tempat makan: piring nasi, sendok & gelas teh
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4, pu = cu + Math.cos(a) * 0.69 * k, pv = cv + Math.sin(a) * 0.69 * k;
        plate(S, g, pu, pv, Z, 0.15 * k, (px, py) => `<path d="M${f1(px - 5 * s)} ${f1(py - 0.4 * s)}Q${f1(px)} ${f1(py - 7 * s)} ${f1(px + 5 * s)} ${f1(py - 0.4 * s)}Q${f1(px)} ${f1(py + 2.4 * s)} ${f1(px - 5 * s)} ${f1(py - 0.4 * s)}Z" fill="#FFFFFF" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`);
        const b = a + 0.52;
        glass(S, g, cu + Math.cos(b) * 0.6 * k, cv + Math.sin(b) * 0.6 * k, Z, 9);
      }
      return S.out();
    },
  },
  makankursi: {
    label: 'Kursi makan',
    colors: { main: WOOD, accent: '#C8463D' },
    draw(g, x, y, w, d, c) {
      const S = scene(g), wood = C3(c.main), dk = C3(shade(c.main, -0.18));
      const u0 = 0.24, u1 = 0.76, v0 = 0.22, v1 = 0.78, SH = 15;
      legs4(S, x + u0, y + v0, x + u1, y + v1, 0.07, SH, dk);
      // palang kaki
      S.box(x + u0 + 0.07, y + v1 - 0.055, 6, u1 - u0 - 0.14, 0.04, 2.5, dk, '', 1);
      S.box(x + u0 - 0.02, y + v0 - 0.02, SH, u1 - u0 + 0.04, v1 - v0 + 0.04, 3, wood, '', 1.3);
      // bantalan dudukan
      S.box(x + u0 + 0.03, y + v0 + 0.08, SH + 3, u1 - u0 - 0.06, v1 - v0 - 0.11, 3, C3(c.accent), '', 1.2);
      // sandaran: dua tiang, palang bawah, tiga bilah & palang atas
      for (const a of [u0 - 0.02, u1 - 0.05]) S.box(x + a, y + v0 - 0.02, SH + 3, 0.07, 0.07, 28, dk, '', 1.2);
      S.box(x + u0 + 0.05, y + v0, SH + 8, u1 - u0 - 0.1, 0.045, 3, dk, '', 1);
      for (const a of [0.335, 0.47, 0.605]) S.box(x + a, y + v0 + 0.002, SH + 11, 0.06, 0.04, 20, wood, '', 1);
      S.box(x + u0 - 0.04, y + v0 - 0.035, SH + 31, u1 - u0 + 0.08, 0.1, 7, wood, '', 1.3);
      return S.out();
    },
  },
  makanlemari: {
    label: 'Lemari makan kasa',
    colors: { main: '#8FB996', accent: CREAM },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), body = C3(c.main), dk = C3(shade(c.main, -0.24)), Yl = y + 0.84, Yu = y + 0.78, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      for (const u of [0.1, w - 0.19]) for (const v of [0.24, 0.72]) S.box(x + u, y + v, 0, 0.09, 0.09, 7, dk, '', 1.2);
      // lemari bawah: dua pintu berpanel
      {
        let low = '';
        for (const [a, b] of [[0.12, 0.98], [1.02, w - 0.12]]) low += g.quadY(Yl, x + a, x + b, 10, 36, shade(c.main, -0.08), 1.2) + g.quadY(Yl, x + a + 0.08, x + b - 0.08, 14, 32, c.accent, 1);
        if (g.back) low += planks(g, y + 0.2, x + 0.06, x + w - 0.06, 7, 39, 5, shade(c.main, -0.24));
        else for (const u of [0.93, 1.07]) { const p = A(u, 0.84, 24); low += circ(p[0], p[1], 1.9 * s, BRASS, s, 1); }
        S.box(x + 0.06, y + 0.2, 7, w - 0.12, 0.64, 32, body, low);
      }
      // papan saji di tengah
      S.box(x + 0.03, y + 0.17, 39, w - 0.06, 0.7, 3, C3(c.accent));
      // lemari atas: pintu kawat kasa, piring & mangkuk terlihat di baliknya
      {
        const doors = [[0.19, 0.97], [1.03, w - 0.19]];
        let up = g.quadY(Yu, x + 0.14, x + w - 0.14, 45, 92, shade(c.main, -0.1), 1.2);
        for (const [a, b] of doors) up += g.quadY(Yu, x + a, x + b, 48, 89, '#4E5B52', 1.1);
        if (g.back) up += planks(g, y + 0.26, x + 0.1, x + w - 0.1, 42, 94, 5, shade(c.main, -0.24));
        else {
          const F = (u: number, z: number) => A(u, 0.78, z);
          // papan rak
          for (const [a, b] of doors) up += g.quadY(Yu, x + a, x + b, 67, 69.5, shade(c.main, 0.12), 0.8);
          // rak bawah: tumpukan piring, mangkuk tertelungkup, toples
          for (let i = 0; i < 5; i++) up += g.poly([F(0.26, 49 + i * 2.4), F(0.52, 49 + i * 2.4), F(0.5, 51 + i * 2.4), F(0.28, 51 + i * 2.4)], '#FFFDF7', 0.7);
          up += `<path d="${seg(F(0.3, 50), F(0.48, 50))}${seg(F(0.3, 54.8), F(0.48, 54.8))}" stroke="#3F7FBF" stroke-width="${f1(0.9 * s)}"/>`;
          for (const [u, col] of [[0.62, '#F4EAD2'], [0.8, '#F4EAD2']] as [number, string][]) up += g.poly([F(u - 0.07, 48.6), F(u + 0.07, 48.6), F(u + 0.055, 54), F(u, 56.4), F(u - 0.055, 54)], col, 0.8) + `<path d="${seg(F(u - 0.06, 51), F(u + 0.06, 51))}" stroke="#C0392B" stroke-width="${f1(1 * s)}"/>`;
          up += g.poly([F(1.12, 48.6), F(1.3, 48.6), F(1.3, 60), F(1.12, 60)], '#E4F1F6', 0.8) + g.poly([F(1.11, 60), F(1.31, 60), F(1.31, 63), F(1.11, 63)], '#C0392B', 0.8);
          for (const [u, z] of [[1.17, 51.5], [1.25, 53], [1.2, 56.5], [1.26, 57.5]]) { const p = F(u, z); up += circ(p[0], p[1], 1.9 * s, '#E3A84A', s, 0.6); }
          for (let i = 0; i < 3; i++) up += g.poly([F(1.42 + i * 0.012, 48.6 + i * 4), F(1.72 - i * 0.012, 48.6 + i * 4), F(1.68 - i * 0.012, 52.4 + i * 4), F(1.46 + i * 0.012, 52.4 + i * 4)], i === 1 ? '#F4EAD2' : '#FFFDF7', 0.7);
          // rak atas: gelas, rantang kecil, teko
          for (const u of [0.28, 0.38, 0.48]) up += g.poly([F(u - 0.035, 69.5), F(u + 0.035, 69.5), F(u + 0.042, 79), F(u - 0.042, 79)], '#DDEFF5', 0.7);
          up += g.poly([F(0.6, 69.5), F(0.86, 69.5), F(0.86, 80), F(0.6, 80)], '#D9DEE6', 0.8) + `<path d="${seg(F(0.6, 73), F(0.86, 73))}${seg(F(0.6, 76.5), F(0.86, 76.5))}" stroke="${INK}" stroke-width="${f1(0.7 * s)}"/>` + thinLine([F(0.62, 80), F(0.64, 84), F(0.82, 84), F(0.84, 80)], INK, 1 * s);
          up += g.poly([F(1.14, 69.5), F(1.36, 69.5), F(1.4, 76), F(1.34, 82), F(1.16, 82), F(1.1, 76)], '#F2C94C', 0.9) + thinLine([F(1.4, 77), F(1.47, 80), F(1.5, 83)], INK, 1.3 * s) + g.poly([F(1.2, 82), F(1.3, 82), F(1.27, 84.5), F(1.23, 84.5)], '#C0392B', 0.7);
          for (const u of [1.6, 1.71]) up += g.poly([F(u - 0.04, 69.5), F(u + 0.04, 69.5), F(u + 0.05, 77), F(u - 0.05, 77)], '#F4EAD2', 0.7) + `<path d="${seg(F(u - 0.045, 73), F(u + 0.045, 73))}" stroke="#3FA06A" stroke-width="${f1(1 * s)}"/>`;
          // kawat kasa: silang halus di kedua pintu
          let mesh = '';
          for (const [a, b] of doors) {
            for (let u = a - 0.4; u < b; u += 0.065) {
              const p0 = Math.max(a, u), p1 = Math.min(b, u + 0.41);
              if (p1 > p0) mesh += seg(F(p0, 48 + ((p0 - u) / 0.41) * 41), F(p1, 48 + ((p1 - u) / 0.41) * 41)) + seg(F(p0, 89 - ((p0 - u) / 0.41) * 41), F(p1, 89 - ((p1 - u) / 0.41) * 41));
            }
          }
          up += `<path d="${mesh}" stroke="#DCE8D8" stroke-width="${f1(0.55 * s)}" opacity=".6" fill="none"/>`;
          for (const [a, b] of doors) up += g.poly([F(a, 48), F(b, 48), F(b, 89), F(a, 89)], 'none', 1.1);
          for (const u of [0.93, 1.07]) { const p = F(u, 66); up += circ(p[0], p[1], 1.7 * s, BRASS, s, 1); }
        }
        S.box(x + 0.1, y + 0.26, 42, w - 0.2, 0.52, 52, body, up);
      }
      S.box(x + 0.05, y + 0.21, 94, w - 0.1, 0.62, 4, dk);
      // di atas lemari: rantang susun & kaleng kerupuk polos
      {
        const cu = x + 0.48, cv = y + 0.5;
        let h = '';
        for (let i = 0; i < 3; i++) h += lathe(g, cu, cv, [[98 + i * 5, 0.12], [103 + i * 5, 0.12]], i % 2 ? '#E4E8EE' : '#CDD3DC', 1) + frontArc(g, cu, cv, 102.6 + i * 5, 0.12, '#8C96A8', 0.8);
        h += flatE(g, cu, cv, 113, 0.12, '#E4E8EE', 1);
        const a = at3(g, cu - 0.13, cv, 100), b = at3(g, cu + 0.13, cv, 100), t = at3(g, cu, cv, 117);
        h += thinLine([a, [a[0], t[1]], [b[0], t[1]], b], INK, 1.2 * s);
        S.add(cu - 0.13, cv - 0.13, cu + 0.13, cv + 0.13, 98, 118, h);
      }
      cyl(S, g, x + 1.42, y + 0.5, 0.15, 98, 110, '#E0583F', '#F2EEE3', frontArc(g, x + 1.42, y + 0.5, 104, 0.15, '#F2C94C', 2));
      return S.out();
    },
  },
  makantudung: {
    label: 'Tudung saji',
    colors: { main: '#D9B26A', accent: '#C8463D' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, K = rk(g), wood = C3('#9C6B45'), T = 22;
      legs4(S, x + 0.17, y + 0.17, x + 0.83, y + 0.83, 0.08, T - 3, C3('#7E5434'));
      S.box(x + 0.1, y + 0.1, T - 3, 0.8, 0.8, 3, wood);
      // alas kain kotak & piring besar di bawah tudung
      {
        const A = (u: number, v: number) => at3(g, x + u, y + v, T + 0.1);
        let h = g.poly([A(0.16, 0.16), A(0.84, 0.16), A(0.84, 0.84), A(0.16, 0.84)], '#FFFDF7', 1);
        let st = '';
        for (let i = 0; i < 6; i += 2) st += pathD([A(0.16 + (i * 0.68) / 6, 0.16), A(0.16 + ((i + 1) * 0.68) / 6, 0.16), A(0.16 + ((i + 1) * 0.68) / 6, 0.84), A(0.16 + (i * 0.68) / 6, 0.84)]) + pathD([A(0.16, 0.16 + (i * 0.68) / 6), A(0.84, 0.16 + (i * 0.68) / 6), A(0.84, 0.16 + ((i + 1) * 0.68) / 6), A(0.16, 0.16 + ((i + 1) * 0.68) / 6)]);
        h += `<path d="${st}" fill="#7FC4E8" opacity=".4"/>` + flatE(g, cu, cv, T + 0.4, 0.37, '#FFFDF7', 1.1);
        S.add(x + 0.16, y + 0.16, x + 0.84, y + 0.84, T, T + 0.5, h);
      }
      // tudung saji anyaman: kubah, pita warna & tombol di puncak
      {
        const Z = T + 0.5, prof = [[Z, 0.33], [Z + 4, 0.335], [Z + 9, 0.315], [Z + 14, 0.275], [Z + 18.5, 0.215], [Z + 22, 0.135], [Z + 24, 0.05]];
        let h = lathe(g, cu, cv, prof, c.main, 1.5);
        const [cx, cy] = g.iso(cu, cv);
        // serat anyaman tegak mengikuti kubah
        let rib = '';
        for (const deg of [-66, -44, -22, 0, 22, 44, 66]) { const a = (deg * Math.PI) / 180; rib += pathD(prof.map(([z, r]) => [cx + r * K * Math.sin(a), cy - z * s + r * K * 0.5 * Math.cos(a)]), false); }
        h += `<path d="${rib}" fill="none" stroke="${shade(c.main, -0.24)}" stroke-width="${f1(0.8 * s)}"/>`;
        h += frontArc(g, cu, cv, Z + 2.4, 0.334, c.accent, 2.4) + frontArc(g, cu, cv, Z + 6.4, 0.328, '#3F8A4E', 1.6) + frontArc(g, cu, cv, Z + 11.6, 0.297, c.accent, 2) + frontArc(g, cu, cv, Z + 16.4, 0.247, '#3F8A4E', 1.4) + frontArc(g, cu, cv, Z + 20.4, 0.172, c.accent, 1.6);
        // zig-zag kuning di antara dua pita bawah
        const zz: Pt[] = [];
        for (let i = 0; i <= 14; i++) { const a = ((-84 + i * 12) * Math.PI) / 180, z = Z + (i % 2 ? 8.8 : 4), r = i % 2 ? 0.318 : 0.335; zz.push([cx + r * K * Math.sin(a), cy - z * s + r * K * 0.5 * Math.cos(a)]); }
        h += `<path d="${pathD(zz, false)}" fill="none" stroke="#F7E3A1" stroke-width="${f1(1.2 * s)}" stroke-linejoin="round"/>`;
        const top = at3(g, cu, cv, Z + 25.4);
        h += circ(top[0], top[1], 2.6 * s, c.accent, s, 1.1);
        S.add(cu - 0.34, cv - 0.34, cu + 0.34, cv + 0.34, Z, Z + 28, h);
      }
      return S.out();
    },
  },
  makanbakul: {
    label: 'Bakul nasi',
    colors: { main: '#D9B26A', accent: '#7FB04A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, K = rk(g), wood = C3('#9C6B45'), dk = C3('#7E5434');
      // dingklik kayu
      S.box(x + 0.2, y + 0.24, 0, 0.6, 0.08, 9, dk, '', 1.2);
      S.box(x + 0.2, y + 0.68, 0, 0.6, 0.08, 9, dk, '', 1.2);
      S.box(x + 0.15, y + 0.19, 9, 0.7, 0.62, 3, wood, '', 1.3);
      const Z = 12;
      // bakul bambu: kaki persegi, badan melebar, bibir tebal
      S.box(cu - 0.13, cv - 0.13, Z, 0.26, 0.26, 3, C3(shade(c.main, -0.22)), '', 1.1);
      {
        const prof = [[Z + 3, 0.15], [Z + 8, 0.235], [Z + 15, 0.3], [Z + 19, 0.32]];
        let h = lathe(g, cu, cv, prof, c.main, 1.4);
        const [cx, cy] = g.iso(cu, cv);
        let wv = '';
        for (const deg of [-70, -50, -30, -10, 10, 30, 50, 70]) { const a = (deg * Math.PI) / 180; wv += pathD(prof.map(([z, r]) => [cx + r * K * Math.sin(a), cy - z * s + r * K * 0.5 * Math.cos(a)]), false); }
        h += `<path d="${wv}" fill="none" stroke="${shade(c.main, -0.26)}" stroke-width="${f1(0.8 * s)}"/>`;
        h += frontArc(g, cu, cv, Z + 7, 0.218, shade(c.main, -0.3), 1) + frontArc(g, cu, cv, Z + 12, 0.272, shade(c.main, -0.3), 1);
        h += lathe(g, cu, cv, [[Z + 18.4, 0.335], [Z + 21, 0.335]], shade(c.main, -0.1), 1.2) + flatE(g, cu, cv, Z + 21, 0.335, shade(c.main, 0.1), 1.2);
        // alas daun pisang & nasi putih mengepul
        h += flatE(g, cu, cv, Z + 21.2, 0.29, c.accent, 1);
        const [px, py] = at3(g, cu, cv, Z + 21.2);
        h += `<path d="M${f1(px - 0.25 * K)} ${f1(py)}Q${f1(px - 0.2 * K)} ${f1(py - 13 * s)} ${f1(px)} ${f1(py - 14.5 * s)}Q${f1(px + 0.2 * K)} ${f1(py - 13 * s)} ${f1(px + 0.25 * K)} ${f1(py)}Q${f1(px)} ${f1(py + 0.25 * K * 0.5)} ${f1(px - 0.25 * K)} ${f1(py)}Z" fill="#FFFFFF" stroke="${INK}" stroke-width="${f1(1.1 * s)}" stroke-linejoin="round"/>`;
        h += `<path d="M${f1(px - 5 * s)} ${f1(py - 6 * s)}q${f1(2 * s)} ${f1(-1.6 * s)} ${f1(4 * s)} 0M${f1(px + 1 * s)} ${f1(py - 9.6 * s)}q${f1(2 * s)} ${f1(-1.6 * s)} ${f1(4 * s)} 0M${f1(px - 1 * s)} ${f1(py - 2.6 * s)}q${f1(2 * s)} ${f1(-1.6 * s)} ${f1(4 * s)} 0" fill="none" stroke="#D9D2C2" stroke-width="${f1(0.9 * s)}" stroke-linecap="round"/>`;
        // centong kayu tertancap
        h += inkLine([[px + 4 * s, py - 8 * s], [px + 13 * s, py - 23 * s]], '#B5833F', 2, s);
        h += wisp(px - 5 * s, py - 14 * s, s, 13) + wisp(px + 2 * s, py - 16 * s, s, 15);
        S.add(cu - 0.335, cv - 0.335, cu + 0.335, cv + 0.335, Z + 3, Z + 46, h);
      }
      return S.out();
    },
  },
  makanteko: {
    label: 'Teko blirik & gelas',
    colors: { main: '#3F8F6E', accent: '#B98552' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, K = rk(g), T = 23;
      const [fx, fy] = g.iso(cu, cv);
      S.add(x, y, x + 1, y + 1, 0, 0, shadowE(fx, fy, 0.34 * K, 0.17 * K));
      // meja bundar kecil berkaki tiga
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 2 * Math.PI + Math.PI / 6, ca = Math.cos(a), sa = Math.sin(a);
        S.add(cu + Math.min(0.1 * ca, 0.33 * ca) - 0.03, cv + Math.min(0.1 * sa, 0.33 * sa) - 0.03, cu + Math.max(0.1 * ca, 0.33 * ca) + 0.03, cv + Math.max(0.1 * sa, 0.33 * sa) + 0.03, 0, T - 2, inkLine([at3(g, cu + 0.33 * ca, cv + 0.33 * sa, 0), at3(g, cu + 0.12 * ca, cv + 0.12 * sa, T - 3)], shade(c.accent, -0.22), 3, s));
      }
      S.add(cu - 0.38, cv - 0.38, cu + 0.38, cv + 0.38, T - 3, T, lathe(g, cu, cv, [[T - 3, 0.34], [T - 2, 0.38], [T, 0.38]], shade(c.accent, -0.08), 1.4) + flatE(g, cu, cv, T, 0.38, shade(c.accent, 0.16), 1.4));
      // nampan seng bundar
      S.add(cu - 0.31, cv - 0.31, cu + 0.31, cv + 0.31, T, T + 1.6, lathe(g, cu, cv, [[T, 0.29], [T + 1.6, 0.31]], '#E9E4D6', 1.1) + flatE(g, cu, cv, T + 1.6, 0.31, '#FFFDF7', 1.1) + flatE(g, cu, cv, T + 1.2, 0.25, '#F1ECE2', 0) + flatE(g, cu, cv, T + 1.5, 0.285, 'none', 0, ` stroke="#3F7FBF" stroke-width="${f1(0.9 * s)}"`));
      const Z = T + 1.3;
      // teko enamel hijau berbintik putih (blirik)
      {
        const tu = cu - 0.07, tv = cv - 0.06, [px, py] = at3(g, tu, tv, Z);
        // corong & gagang lengkung di atas (digambar dulu supaya badan menutup pangkalnya)
        let h = inkLine([[px + 0.1 * K, py - 6 * s], [px + 0.2 * K, py - 9 * s], [px + 0.25 * K, py - 15.5 * s]], c.main, 2.8, s);
        h += `<path d="M${f1(px - 0.1 * K)} ${f1(py - 14 * s)}Q${f1(px)} ${f1(py - 30 * s)} ${f1(px + 0.1 * K)} ${f1(py - 14 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(3.6 * s)}" stroke-linecap="round"/><path d="M${f1(px - 0.1 * K)} ${f1(py - 14 * s)}Q${f1(px)} ${f1(py - 30 * s)} ${f1(px + 0.1 * K)} ${f1(py - 14 * s)}" fill="none" stroke="${shade(c.main, -0.2)}" stroke-width="${f1(1.8 * s)}" stroke-linecap="round"/>`;
        h += lathe(g, tu, tv, [[Z, 0.1], [Z + 2.4, 0.148], [Z + 9, 0.155], [Z + 13, 0.118], [Z + 14.4, 0.08]], c.main, 1.4);
        // bintik putih
        for (const [a, b] of [[-6.4, 3.4], [-2.4, 7.4], [2.6, 4.4], [6, 8.4], [-5, 10.4], [0.6, 11.4], [4.6, 12], [-0.6, 2.4], [7, 3.6]]) h += `<circle cx="${f1(px + a * s)}" cy="${f1(py - b * s)}" r="${f1(0.9 * s)}" fill="#FFFFFF" opacity=".9"/>`;
        h += flatE(g, tu, tv, Z + 14.4, 0.082, shade(c.main, 0.14), 1.1);
        const kn = at3(g, tu, tv, Z + 15.6);
        h += circ(kn[0], kn[1], 1.8 * s, '#2B2F4A', s, 0);
        S.add(tu - 0.16, tv - 0.16, tu + 0.16, tv + 0.16, Z, Z + 30, h);
      }
      glass(S, g, cu + 0.16, cv + 0.11, Z, 8.4);
      glass(S, g, cu + 0.02, cv + 0.19, Z, 8.4);
      glass(S, g, cu + 0.19, cv - 0.07, Z, 8.4);
      return S.out();
    },
  },
  makanbufet: {
    label: 'Bufet jati',
    colors: { main: '#8A5A36', accent: BRASS },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(c.main), dk = C3(shade(c.main, -0.22)), Yf = y + 0.82, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      for (const u of [0.1, w - 0.18]) for (const v of [0.26, 0.7]) S.box(x + u, y + v, 0, 0.08, 0.08, 8, dk, '', 1.2);
      // badan: pintu kiri & kanan, tiga laci di tengah
      {
        let fr = '';
        for (const [a, b] of [[0.12, 0.64], [w - 0.64, w - 0.12]]) {
          fr += g.quadY(Yf, x + a, x + b, 11, 36, shade(c.main, -0.1), 1.2) + g.quadY(Yf, x + a + 0.07, x + b - 0.07, 15, 32, shade(c.main, 0.08), 1);
          if (!g.back) { const m = (a + b) / 2; fr += g.poly([A(m, 0.82, 29), A(m + 0.1, 0.82, 23.5), A(m, 0.82, 18), A(m - 0.1, 0.82, 23.5)], shade(c.main, -0.14), 0.8); }
        }
        for (const z of [11, 19.7, 28.4]) fr += g.quadY(Yf, x + 0.68, x + w - 0.68, z, z + 7.6, shade(c.main, 0.04), 1.1);
        if (g.back) fr += planks(g, y + 0.22, x + 0.06, x + w - 0.06, 8, 38, 6, shade(c.main, -0.26));
        else {
          for (const z of [14.8, 23.5, 32.2]) fr += thinLine([A(w / 2 - 0.09, 0.82, z), A(w / 2 + 0.09, 0.82, z)], INK, 2.6 * s) + thinLine([A(w / 2 - 0.09, 0.82, z), A(w / 2 + 0.09, 0.82, z)], c.accent, 1.3 * s);
          for (const u of [0.59, w - 0.59]) { const p = A(u, 0.82, 24); fr += circ(p[0], p[1], 1.9 * s, c.accent, s, 1); }
        }
        S.box(x + 0.06, y + 0.22, 8, w - 0.12, 0.6, 30, wood, fr);
      }
      S.box(x + 0.02, y + 0.18, 38, w - 0.04, 0.68, 3, dk);
      const Z = 41;
      // taplak renda memanjang
      {
        const q = (u: number, v: number) => A(u, v, Z + 0.1);
        let h = g.poly([q(0.34, 0.34), q(w - 0.34, 0.34), q(w - 0.34, 0.7), q(0.34, 0.7)], '#FFFDF7', 1);
        h += `<path d="${pathD([q(0.4, 0.4), q(w - 0.4, 0.4), q(w - 0.4, 0.64), q(0.4, 0.64)])}" fill="none" stroke="#D9CCB2" stroke-width="${f1(0.9 * s)}" stroke-dasharray="${f1(1.6 * s)} ${f1(1.6 * s)}"/>`;
        S.add(x + 0.34, y + 0.34, x + w - 0.34, y + 0.7, Z, Z + 0.2, h);
      }
      // vas keramik biru & bunga sedap malam
      {
        const cu = x + 0.34, cv = y + 0.5, [px, py] = at3(g, cu, cv, Z + 19);
        let h = '';
        for (const [dx, len] of [[-5, 17], [0, 22], [5, 16]]) {
          const ex = px + dx * 1.5 * s, ey = py - len * s;
          h += thinLine([[px + dx * 0.3 * s, py], [ex, ey]], '#3F8A4E', 1.4 * s);
          for (let k2 = 0; k2 < 4; k2++) { const t = 0.4 + k2 * 0.2, bx = px + dx * 0.3 * s + (ex - px - dx * 0.3 * s) * t, by = py + (ey - py) * t; h += ell(bx + (k2 % 2 ? 2 : -2) * s, by, 2.2 * s, 1.5 * s, '#FFFDF7', s, 0.6); }
        }
        h += lathe(g, cu, cv, [[Z, 0.07], [Z + 3, 0.12], [Z + 11, 0.125], [Z + 16, 0.06], [Z + 19, 0.075]], '#3F7FBF', 1.3) + frontArc(g, cu, cv, Z + 7, 0.126, '#FFFDF7', 1.4) + flatE(g, cu, cv, Z + 19, 0.075, '#2F5F96', 1);
        S.add(cu - 0.13, cv - 0.13, cu + 0.13, cv + 0.13, Z, Z + 42, h);
      }
      // bingkai foto pemandangan (berdiri bersandar)
      {
        const Y = y + 0.44, m = onY(g, Y, x + w / 2, Z), fxm = g.flip ? -1 : 1;
        let h = g.poly([m(-11, 0.4), m(11, 0.4), m(11, 19), m(-11, 19)], g.back ? '#7E5434' : c.accent, 1.2);
        if (!g.back) {
          h += g.poly([m(-9, 2.4), m(9, 2.4), m(9, 17), m(-9, 17)], '#BFE3F5', 0.8);
          h += g.poly([m(-9, 2.4), m(-9, 6), m(fxm * -3, 11.4), m(fxm * 2, 6.6), m(fxm * 5, 9.4), m(9, 5), m(9, 2.4)], '#6BA35A', 0.7);
          const sun = m(fxm * 5.4, 13.6);
          h += circ(sun[0], sun[1], 1.9 * s, '#F2C94C', s, 0);
        } else h += thinLine([m(0, 1), m(0, 12)], '#5A3A22', 2 * s);
        S.add(x + w / 2 - 0.36, Y - 0.01, x + w / 2 + 0.36, Y + 0.03, Z, Z + 20, h);
      }
      // toples kaca kerupuk bertutup merah
      {
        const cu = x + w - 0.34, cv = y + 0.5, r = 0.13, [px, py] = at3(g, cu, cv, Z), R = r * rk(g);
        let h = lathe(g, cu, cv, [[Z, r], [Z + 17, r]], '#E4F1F6', 1.2);
        for (let i = 0; i < 6; i++) h += ell(px + (((i * 5) % 7) / 6 - 0.5) * R * 1.3, py - (3 + (i % 3) * 4.4 + (i > 3 ? 1.6 : 0)) * s, 3 * s, 2 * s, i % 2 ? '#F4E3B5' : '#F7EBCB', s, 0.6);
        h += thinLine([[px - R * 0.62, py - 3 * s], [px - R * 0.62, py - 13 * s]], '#FFFFFF', 1.5 * s, ' opacity=".8"');
        h += lathe(g, cu, cv, [[Z + 17, r + 0.012], [Z + 20.4, r + 0.012]], '#C8463D', 1.2) + flatE(g, cu, cv, Z + 20.4, r + 0.012, '#E0605A', 1.2) + flatE(g, cu, cv, Z + 21.4, 0.035, '#F2EEE3', 0.9);
        S.add(cu - r, cv - r, cu + r, cv + r, Z, Z + 22, h);
      }
      return S.out();
    },
  },
  makanbuah: {
    label: 'Tatakan buah bertingkat',
    colors: { main: CREAM, accent: '#B98552' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, wood = C3(c.accent), dk = C3(shade(c.accent, -0.2)), T = 22;
      legs4(S, x + 0.2, y + 0.2, x + 0.8, y + 0.8, 0.07, T - 3, dk);
      S.box(x + 0.24, y + 0.24, 8, 0.52, 0.52, 2, dk, '', 1);
      S.box(x + 0.14, y + 0.14, T - 3, 0.72, 0.72, 3, wood);
      // serbet renda bundar
      S.add(cu - 0.3, cv - 0.3, cu + 0.3, cv + 0.3, T, T + 0.2, flatE(g, cu, cv, T + 0.1, 0.3, '#FFFDF7', 0.9, ` stroke-dasharray="${f1(2 * s)} ${f1(1.4 * s)}"`));
      const Z = T + 0.2;
      // tatakan bawah
      {
        const [px, py] = at3(g, cu, cv, Z + 5);
        let h = lathe(g, cu, cv, [[Z, 0.1], [Z + 1.6, 0.1], [Z + 3, 0.04], [Z + 4, 0.27], [Z + 5, 0.29]], c.main, 1.2) + flatE(g, cu, cv, Z + 5, 0.29, shade(c.main, 0.1), 1.2) + flatE(g, cu, cv, Z + 5, 0.24, shade(c.main, -0.06), 0);
        // sesisir pisang, jeruk, apel, anggur
        for (const [dx, rot] of [[-9, -34], [-6.4, -20], [-3.6, -8]]) h += `<path transform="rotate(${rot} ${f1(px + dx * s)} ${f1(py - 2 * s)})" d="M${f1(px + dx * s - 6 * s)} ${f1(py - 2 * s)}q${f1(6 * s)} ${f1(4.4 * s)} ${f1(12 * s)} 0q${f1(-6 * s)} ${f1(1 * s)} ${f1(-12 * s)} 0Z" fill="#F2C94C" stroke="${INK}" stroke-width="${f1(0.9 * s)}" stroke-linejoin="round"/>`;
        h += fruit(px + 5.4 * s, py - 3.4 * s, 3.9 * s, '#F2994A', s) + fruit(px + 10 * s, py - 0.4 * s, 3.6 * s, '#E0583F', s) + fruit(px + 1.4 * s, py + 1.4 * s, 3.7 * s, '#F2994A', s);
        for (const [a, b] of [[-7, 2.6], [-4.4, 3.6], [-9.4, 4], [-6.6, 5.4], [-3.4, 6]]) h += circ(px + a * s, py + b * s - 1.4 * s, 1.9 * s, '#8E5BB5', s, 0.7);
        h += leaf(px + 12.4 * s, py - 4.4 * s, 2.4, -35, '#3F8A4E', s, 0.6);
        S.add(cu - 0.29, cv - 0.29, cu + 0.29, cv + 0.29, Z, Z + 10, h);
      }
      // tiang & tatakan atas
      {
        const [px, py] = at3(g, cu, cv, Z + 21);
        let h = lathe(g, cu, cv, [[Z + 5, 0.03], [Z + 19, 0.03], [Z + 20, 0.17], [Z + 21, 0.19]], c.main, 1.1) + flatE(g, cu, cv, Z + 21, 0.19, shade(c.main, 0.1), 1.1);
        h += fruit(px - 4 * s, py - 2.6 * s, 3.6 * s, '#9CCB5A', s) + fruit(px + 3.4 * s, py - 2.2 * s, 3.6 * s, '#E0583F', s) + fruit(px - 0.4 * s, py - 6.6 * s, 3.4 * s, '#F2994A', s);
        h += leaf(px + 1.6 * s, py - 10.6 * s, 2.6, -40, '#3F8A4E', s, 0.6);
        // tiang kecil & bola kuningan di puncak
        const tp = at3(g, cu, cv, Z + 33);
        h += thinLine([[px, py - 9 * s], tp], INK, 1.6 * s) + circ(tp[0], tp[1] - 1.6 * s, 2.2 * s, BRASS, s, 1);
        S.add(cu - 0.19, cv - 0.19, cu + 0.19, cv + 0.19, Z + 10, Z + 40, h);
      }
      return S.out();
    },
  },
  makantroli: {
    label: 'Troli saji',
    colors: { main: '#C9A35A', accent: '#E86A92' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), fr = C3(shade(c.main, -0.12)), sh = C3(shade(c.main, 0.12)), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const u0 = 0.14, u1 = 0.86, v0 = 0.25, v1 = 0.75;
      // roda
      for (const [a, b] of [[u0 + 0.03, v0 + 0.03], [u1 - 0.03, v0 + 0.03], [u0 + 0.03, v1 - 0.03], [u1 - 0.03, v1 - 0.03]]) { const p = A(a, b, 3); S.add(x + a - 0.04, y + b - 0.04, x + a + 0.04, y + b + 0.04, 0, 6, circ(p[0], p[1], 3 * s, '#3B3F55', s, 1.1) + circ(p[0], p[1], 1.1 * s, '#C9CED6', s, 0)); }
      // tiang (dua di ujung u1 lebih tinggi untuk pegangan)
      for (const [a, b, top] of [[u0, v0, 38], [u0, v1 - 0.06, 38], [u1 - 0.06, v0, 49], [u1 - 0.06, v1 - 0.06, 49]]) S.box(x + a, y + b, 5, 0.06, 0.06, top - 5, fr, '', 0.9);
      // rak bawah & atas (berbingkai)
      for (const z of [11, 35]) S.box(x + u0 + 0.05, y + v0 - 0.01, z, u1 - u0 - 0.1, v1 - v0 + 0.02, 2.4, sh, '', 1.2);
      // pegangan
      S.box(x + u1 - 0.055, y + v0 + 0.06, 46, 0.05, v1 - v0 - 0.12, 3, fr, '', 0.9);
      // rak bawah: tumpukan piring & mangkuk
      {
        const cu = x + 0.36, cv = y + 0.5;
        let h = '';
        for (let i = 0; i < 4; i++) h += lathe(g, cu, cv, [[13.4 + i * 2, 0.13], [15 + i * 2, 0.15]], '#FFFDF7', 0.9);
        h += flatE(g, cu, cv, 21, 0.15, '#FFFDF7', 0.9) + flatE(g, cu, cv, 21, 0.1, '#EFE8D8', 0);
        S.add(cu - 0.15, cv - 0.15, cu + 0.15, cv + 0.15, 13.4, 21, h);
      }
      bowl(S, g, x + 0.64, y + 0.5, 13.4, 0.11, '#F4EAD2', '#FFFDF7');
      const Z = 37.4;
      // rak atas: bolu pandan di piring berkaki, teko sirup merah muda & dua gelas
      {
        const cu = x + 0.34, cv = y + 0.5, [px, py] = at3(g, cu, cv, Z + 4);
        let h = lathe(g, cu, cv, [[Z, 0.08], [Z + 1.4, 0.03], [Z + 3, 0.16], [Z + 4, 0.17]], '#FFFDF7', 1) + flatE(g, cu, cv, Z + 4, 0.17, '#FFFDF7', 1);
        h += lathe(g, cu, cv, [[Z + 4, 0.12], [Z + 10, 0.12]], '#9CCB6A', 1.1) + frontArc(g, cu, cv, Z + 7, 0.12, '#FFFDF7', 1.3) + flatE(g, cu, cv, Z + 10, 0.12, '#B8DD8A', 1.1);
        h += circ(px, py - 7 * s, 1.9 * s, '#E0583F', s, 0.7);
        S.add(cu - 0.17, cv - 0.17, cu + 0.17, cv + 0.17, Z, Z + 13, h);
      }
      {
        const cu = x + 0.62, cv = y + 0.42, [px, py] = at3(g, cu, cv, Z);
        let h = `<path d="M${f1(px + 5 * s)} ${f1(py - 12 * s)}q${f1(7 * s)} ${f1(1 * s)} ${f1(5.6 * s)} ${f1(7 * s)}q${f1(-1 * s)} ${f1(3 * s)} ${f1(-5 * s)} ${f1(2 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(2.6 * s)}" stroke-linecap="round"/>`;
        h += lathe(g, cu, cv, [[Z, 0.075], [Z + 14, 0.09]], '#EAF6FA', 1.1) + lathe(g, cu, cv, [[Z + 0.6, 0.07], [Z + 10.4, 0.082]], c.accent, 0) + flatE(g, cu, cv, Z + 10.4, 0.082, shade(c.accent, 0.25), 0) + flatE(g, cu, cv, Z + 14, 0.09, 'none', 1);
        h += `<rect x="${f1(px - 2.6 * s)}" y="${f1(py - 9 * s)}" width="${f1(2.6 * s)}" height="${f1(2.6 * s)}" fill="#FFFFFF" opacity=".75"/><rect x="${f1(px + 0.6 * s)}" y="${f1(py - 7 * s)}" width="${f1(2.4 * s)}" height="${f1(2.4 * s)}" fill="#FFFFFF" opacity=".7"/>`;
        S.add(cu - 0.09, cv - 0.09, cu + 0.09, cv + 0.09, Z, Z + 15, h);
      }
      glass(S, g, x + 0.56, y + 0.62, Z, 7.4, c.accent);
      glass(S, g, x + 0.69, y + 0.6, Z, 7.4, c.accent);
      return S.out();
    },
  },
  makantumpeng: {
    label: 'Tumpeng mini',
    colors: { main: '#F2C94C', accent: '#7FB04A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, K = rk(g), wood = '#7A4A2A';
      const [fx, fy] = g.iso(cu, cv);
      S.add(x, y, x + 1, y + 1, 0, 0, shadowE(fx, fy, 0.4 * K, 0.2 * K));
      // dulang kayu berkaki
      S.add(cu - 0.42, cv - 0.42, cu + 0.42, cv + 0.42, 0, 14, lathe(g, cu, cv, [[0, 0.25], [2.4, 0.25], [5, 0.11], [8, 0.11], [13, 0.4], [14, 0.42]], shade(wood, -0.1), 1.4) + flatE(g, cu, cv, 14, 0.42, shade(wood, 0.14), 1.4));
      // tampah anyaman & alas daun pisang
      {
        let h = flatE(g, cu, cv, 15.4, 0.385, '#E6C582', 1.2) + flatE(g, cu, cv, 15.4, 0.35, 'none', 0, ` stroke="#B9925A" stroke-width="${f1(0.9 * s)}" stroke-dasharray="${f1(2.4 * s)} ${f1(1.6 * s)}"`) + flatE(g, cu, cv, 16.2, 0.32, c.accent, 0.9);
        let vein = '';
        for (const deg of [20, 80, 140, 200, 260, 320]) { const a = (deg * Math.PI) / 180; vein += seg(at3(g, cu + 0.1 * Math.cos(a), cv + 0.1 * Math.sin(a), 16.3), at3(g, cu + 0.31 * Math.cos(a), cv + 0.31 * Math.sin(a), 16.3)); }
        h += `<path d="${vein}" stroke="${shade(c.accent, -0.22)}" stroke-width="${f1(0.8 * s)}"/>`;
        S.add(cu - 0.39, cv - 0.39, cu + 0.39, cv + 0.39, 14, 16.4, h);
      }
      // lauk di sekeliling: telur, perkedel, tempe, urap, timun, ayam
      const lauk: ((px: number, py: number) => string)[] = [
        (px, py) => ell(px, py, 4 * s, 2.8 * s, '#FFFDF7', s, 0.8) + ell(px + 0.4 * s, py, 1.7 * s, 1.3 * s, '#F2B632', s, 0),
        (px, py) => ell(px - 2 * s, py, 3 * s, 2.2 * s, '#C8873F', s, 0.8) + ell(px + 2.6 * s, py + 0.6 * s, 3 * s, 2.2 * s, '#B5742F', s, 0.8),
        (px, py) => [[-3, 0, 12], [1.4, 1, -18], [-0.6, -1.6, 40]].map(([a, b, r]) => `<rect x="${f1(px + a * s - 2.6 * s)}" y="${f1(py + b * s - 1.1 * s)}" width="${f1(5.2 * s)}" height="${f1(2.2 * s)}" transform="rotate(${r} ${f1(px + a * s)} ${f1(py + b * s)})" fill="#D9A45A" stroke="${INK}" stroke-width="${f1(0.6 * s)}"/>`).join(''),
        (px, py) => [[-3, 0, 20], [0, -1.4, -30], [3, 0.4, 60], [0.4, 1.4, 0]].map(([a, b, r], i) => leaf(px + a * s, py + b * s, 2.8, r, i % 2 ? '#3F8A4E' : '#6BA35A', s, 0.5)).join('') + circ(px + 1 * s, py - 0.4 * s, 0.9 * s, '#FFFDF7', s, 0),
        (px, py) => [[-3.4, 0], [0, 0.8], [3.4, 0]].map(([a, b]) => ell(px + a * s, py + b * s, 2.4 * s, 1.6 * s, '#B8D98A', s, 0.6) + ell(px + a * s, py + b * s, 1.1 * s, 0.7 * s, '#E6F2C6', s, 0)).join(''),
        (px, py) => ell(px - 1 * s, py, 4.4 * s, 2.8 * s, '#C8782F', s, 0.9) + thinLine([[px + 3 * s, py - 0.4 * s], [px + 7 * s, py - 1.6 * s]], INK, 2.6 * s) + thinLine([[px + 3 * s, py - 0.4 * s], [px + 7 * s, py - 1.6 * s]], '#F4EAD2', 1.2 * s),
      ];
      lauk.forEach((f, i) => {
        const a = (i / lauk.length) * 2 * Math.PI + 0.5, lu = cu + 0.24 * Math.cos(a), lv = cv + 0.24 * Math.sin(a), [px, py] = at3(g, lu, lv, 16.8);
        S.add(lu - 0.07, lv - 0.07, lu + 0.07, lv + 0.07, 16.4, 20, f(px, py));
      });
      // tumpeng: kerucut nasi kuning, pucuk daun pisang & cabai merah
      {
        const Z = 16.4, [px, py] = at3(g, cu, cv, Z);
        let h = lathe(g, cu, cv, [[Z, 0.15], [Z + 26, 0.022]], c.main, 1.4);
        h += `<path d="M${f1(px - 2.4 * s)} ${f1(py - 4 * s)}L${f1(px - 0.6 * s)} ${f1(py - 20 * s)}" stroke="#FFF3B8" stroke-width="${f1(1.6 * s)}" stroke-linecap="round" opacity=".9"/>`;
        for (const [a, b] of [[2.4, 5], [-3.4, 9], [1.4, 12], [3.6, 2]]) h += `<circle cx="${f1(px + a * s)}" cy="${f1(py - b * s)}" r="${f1(0.7 * s)}" fill="${shade(c.main, -0.2)}"/>`;
        h += lathe(g, cu, cv, [[Z + 21, 0.052], [Z + 31, 0.004]], c.accent, 1.1);
        const tp = at3(g, cu, cv, Z + 31);
        h += `<path d="M${f1(tp[0])} ${f1(tp[1] + 1 * s)}q${f1(5 * s)} ${f1(-4 * s)} ${f1(7 * s)} ${f1(1.6 * s)}q${f1(-3 * s)} ${f1(1.6 * s)} ${f1(-7 * s)} ${f1(-1.6 * s)}Z" fill="#D9342B" stroke="${INK}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/>`;
        S.add(cu - 0.15, cv - 0.15, cu + 0.15, cv + 0.15, Z, Z + 34, h);
      }
      return S.out();
    },
  },
};

/* ================================================================== */
/* Ruang Belajar                                                        */
/* ================================================================== */

/** persegi membulat di bidang tegak (m: px ke samping, px ke atas): bantalan kursi, kartu */
function rrect(m: (hx: number, vy: number) => Pt, hw: number, v0: number, v1: number, r: number) {
  const pts: Pt[] = [];
  for (const [cx, cy, a0] of [[hw - r, v0 + r, -90], [hw - r, v1 - r, 0], [-hw + r, v1 - r, 90], [-hw + r, v0 + r, 180]])
    for (let k = 0; k <= 4; k++) { const a = ((a0 + k * 22.5) * Math.PI) / 180; pts.push(m(cx + r * Math.cos(a), cy + r * Math.sin(a))); }
  return pts;
}
/** piala: alas gelap, kaki ramping, mangkuk melebar & dua pegangan */
function trophy(S: Scene, g: IsoCtx, cu: number, cv: number, z: number, k: number, col: string, star = false) {
  const s = g.s, K = rk(g), [px, py] = at3(g, cu, cv, z);
  let h = prism(g, rect(cu - 0.075 * k, cv - 0.075 * k, 0.15 * k, 0.15 * k), z, 3.4 * k, C3('#3B2A20'), 1);
  const by = py - 15 * k * s, hw = 0.115 * k * K;
  for (const f of [-1, 1]) h += `<path d="M${f1(px + f * hw * 0.86)} ${f1(by - 3 * k * s)}q${f1(f * 5.4 * k * s)} ${f1(0.6 * k * s)} ${f1(f * 4.4 * k * s)} ${f1(4.6 * k * s)}q${f1(-f * 1.2 * k * s)} ${f1(3 * k * s)} ${f1(-f * 6 * k * s)} ${f1(3.6 * k * s)}" fill="none" stroke="${INK}" stroke-width="${f1(3 * k * s)}" stroke-linecap="round"/><path d="M${f1(px + f * hw * 0.86)} ${f1(by - 3 * k * s)}q${f1(f * 5.4 * k * s)} ${f1(0.6 * k * s)} ${f1(f * 4.4 * k * s)} ${f1(4.6 * k * s)}q${f1(-f * 1.2 * k * s)} ${f1(3 * k * s)} ${f1(-f * 6 * k * s)} ${f1(3.6 * k * s)}" fill="none" stroke="${shade(col, -0.12)}" stroke-width="${f1(1.3 * k * s)}" stroke-linecap="round"/>`;
  h += lathe(g, cu, cv, [[z + 3.4 * k, 0.055 * k], [z + 4.6 * k, 0.02 * k], [z + 8 * k, 0.02 * k], [z + 9.4 * k, 0.065 * k], [z + 13 * k, 0.105 * k], [z + 19 * k, 0.122 * k]], col, 1.2) + flatE(g, cu, cv, z + 19 * k, 0.122 * k, shade(col, -0.2), 1);
  h += thinLine([[px - hw * 0.5, py - 17.4 * k * s], [px - hw * 0.34, py - 11.6 * k * s]], '#FFFFFF', 1.3 * k * s, ' opacity=".8"');
  if (star) {
    const sx = px + 0.6 * s, sy = py - 14.4 * k * s, r = 3 * k * s;
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, rr = i % 2 ? r * 0.45 : r; d += `${i ? 'L' : 'M'}${f1(sx + Math.cos(a) * rr)} ${f1(sy + Math.sin(a) * rr)}`; }
    h += `<path d="${d}Z" fill="#FFF6C9" stroke="${shade(col, -0.35)}" stroke-width="${f1(0.6 * s)}" stroke-linejoin="round"/>`;
  }
  S.add(cu - 0.13 * k, cv - 0.13 * k, cu + 0.13 * k, cv + 0.13 * k, z, z + 20 * k, h);
}
/** garis silang anyaman di panel jajar genjang: pt(t, z) dengan t 0..1 sepanjang panel */
function hatch(pt: (t: number, z: number) => Pt, t0: number, t1: number, z0: number, z1: number, n: number, run: number) {
  let d = '';
  for (const dir of [1, -1])
    for (let k = -n; k <= 2 * n; k++) {
      const ts = t0 + ((t1 - t0) * k) / n, te = ts + dir * (t1 - t0) * run;
      // potong ke rentang t0..t1 (p = 0..1 sepanjang garis)
      let p0 = 0, p1 = 1;
      if (te !== ts) { const a = (t0 - ts) / (te - ts), b = (t1 - ts) / (te - ts); p0 = Math.max(p0, Math.min(a, b)); p1 = Math.min(p1, Math.max(a, b)); }
      else if (ts < t0 || ts > t1) continue;
      if (p1 - p0 < 0.02) continue;
      d += seg(pt(ts + (te - ts) * p0, z0 + (z1 - z0) * p0), pt(ts + (te - ts) * p1, z0 + (z1 - z0) * p1));
    }
  return d;
}

const BELAJAR: Record<string, FurnDef> = {
  belajarrak: {
    label: 'Rak buku tinggi bertangga',
    colors: { main: '#8A5A36', accent: '#D2A05A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(c.main), dk = C3(shade(c.main, -0.22)), V0 = 0.2, VF = 0.68, Y0 = y + V0, Yf = y + VF, H = 100, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      S.box(x + 0.04, Y0 - 0.02, 0, w - 0.08, VF - V0 + 0.05, 6, dk);
      {
        const shelves = [8, 31, 54, 77], bays: [number, number][] = [[0.14, 0.97], [1.03, w - 0.14]];
        let fr = g.quadY(Yf, x + 0.12, x + w - 0.12, 8, H - 3, shade(c.main, -0.45), 1.2);
        if (g.back) fr += planks(g, Y0, x + 0.06, x + w - 0.06, 6, H, 7, shade(c.main, -0.26));
        else
          shelves.forEach((z, r) => bays.forEach(([a, b], bay) => {
            const n = r * 2 + bay, F = (u: number, zz: number) => A(u, VF, zz);
            if (n === 2) {
              // buku rebah bertumpuk + buku tegak
              for (let i = 0; i < 3; i++) fr += g.poly([F(a + 0.02 + i * 0.012, z + i * 4.4), F(a + 0.34 - i * 0.02, z + i * 4.4), F(a + 0.34 - i * 0.02, z + i * 4.4 + 4.2), F(a + 0.02 + i * 0.012, z + i * 4.4 + 4.2)], BOOK[(i * 3 + 1) % BOOK.length], 0.8);
              fr += bookRow(g, Yf, x + a + 0.4, x + b, z, 17, 23);
            } else if (n === 5) {
              // pot kecil berdaun di antara buku
              fr += bookRow(g, Yf, x + a, x + a + 0.42, z, 18, 41);
              const p = F(a + 0.6, z + 8);
              fr += g.poly([F(a + 0.53, z), F(a + 0.67, z), F(a + 0.69, z + 8), F(a + 0.51, z + 8)], '#C66B3D', 0.9);
              for (const [dx, dy, rot] of [[-5, -4, -50], [0, -7, 0], [5, -4, 50], [-3, -1, -80], [3, -1, 80]]) fr += leaf(p[0] + dx * s, p[1] + dy * s, 4, rot - 90, rot ? '#5FAF5A' : '#4F9A5A', s, 0.7);
            } else if (n === 6) {
              // jam weker & buku
              fr += bookRow(g, Yf, x + a, x + a + 0.5, z, 16, 57);
              const p = F(a + 0.68, z + 7);
              fr += thinLine([[p[0] - 4 * s, p[1] + 6.4 * s], [p[0] - 5.4 * s, p[1] + 8 * s]], INK, 1.6 * s) + thinLine([[p[0] + 4 * s, p[1] + 6.4 * s], [p[0] + 5.4 * s, p[1] + 8 * s]], INK, 1.6 * s);
              fr += circ(p[0] - 4.6 * s, p[1] - 6.2 * s, 2.4 * s, '#E0583F', s, 0.9) + circ(p[0] + 4.6 * s, p[1] - 6.2 * s, 2.4 * s, '#E0583F', s, 0.9);
              fr += circ(p[0], p[1], 6.8 * s, '#E0583F', s, 1.1) + circ(p[0], p[1], 5 * s, '#FFFDF7', s, 0.7) + thinLine([[p[0], p[1] - 3.4 * s], [p[0], p[1]], [p[0] + 2.4 * s, p[1] + 1 * s]], INK, 1 * s);
            } else fr += bookRow(g, Yf, x + a, x + b, z, 18 - (n % 3), n * 9 + 3);
          }));
        // papan rak & sekat tengah (di depan isi)
        for (const z of shelves.slice(1)) fr += g.quadY(Yf, x + 0.12, x + w - 0.12, z - 2.4, z, shade(c.main, 0.12), 1);
        fr += g.quadY(Yf, x + 0.97, x + 1.03, 8, H - 3, shade(c.main, 0.04), 1);
        // rel kuningan untuk tangga
        if (!g.back) fr += thinLine([A(0.1, VF + 0.012, 75.6), A(w - 0.1, VF + 0.012, 75.6)], INK, 2.6 * s) + thinLine([A(0.1, VF + 0.012, 75.6), A(w - 0.1, VF + 0.012, 75.6)], BRASS, 1.3 * s);
        S.box(x + 0.06, Y0, 6, w - 0.12, VF - V0, H - 6, wood, fr);
      }
      S.box(x + 0.02, Y0 - 0.03, H, w - 0.04, VF - V0 + 0.07, 4, dk);
      // tangga kayu bersandar di rel
      {
        const ua = 1.4, ub = 1.72, rail = (u: number, t: number) => A(u, 0.97 - (0.97 - VF - 0.015) * t, 77 * t);
        let h = '';
        for (const t of [0.12, 0.27, 0.42, 0.57, 0.72, 0.87]) h += inkLine([rail(ua, t), rail(ub, t)], shade(c.accent, -0.1), 1.8, s);
        for (const u of [ua, ub]) h += inkLine([rail(u, 0), rail(u, 1.04)], c.accent, 2.6, s);
        S.add(x + ua - 0.03, Yf + 0.001, x + ub + 0.03, y + 0.99, 0, 82, h);
      }
      // di atas rak: dua buku rebah & pot sirih kecil
      bookFlat(S, g, x + 0.3, y + 0.28, H + 4, 0.34, 0.26, 4, '#3F7FBF');
      bookFlat(S, g, x + 0.33, y + 0.3, H + 8, 0.28, 0.22, 3.6, '#F2B632');
      {
        const cu = x + 1.5, cv = y + 0.44, [px, py] = at3(g, cu, cv, H + 12);
        let h = lathe(g, cu, cv, [[H + 4, 0.08], [H + 11, 0.11]], '#F4EBD8', 1.1) + flatE(g, cu, cv, H + 11, 0.11, '#5A3A22', 1);
        for (const [dx, dy, rot] of [[-7, -1, -30], [-3.4, -5.4, -65], [3, -6, -110], [7, -2, -150], [0, -2, -90]]) h += leaf(px + dx * s, py + dy * s, 4.6, rot, dx % 2 ? '#5FAF5A' : '#4F9A5A', s, 0.8);
        S.add(cu - 0.11, cv - 0.11, cu + 0.11, cv + 0.11, H + 4, H + 20, h);
      }
      return S.out();
    },
  },
  belajarmeja: {
    label: 'Meja komputer',
    colors: { main: '#C9A977', accent: '#E8E0CC' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(c.main), dk = C3(shade(c.main, -0.2)), pc = C3(c.accent), T = 30, Yf = y + 0.84, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // panel kaki kiri, papan belakang & kotak laci kanan
      S.box(x + 0.08, y + 0.16, 0, 0.08, 0.68, T - 3, dk);
      S.box(x + 0.16, y + 0.16, 12, w - 0.76, 0.04, T - 15, dk, '', 1.2);
      {
        let fr = '';
        for (const z of [3, 11.4, 19.6]) fr += g.quadY(Yf, x + w - 0.56, x + w - 0.14, z, z + 6.8, shade(c.main, -0.06), 1.1);
        if (!g.back) for (const z of [6.4, 14.8, 23]) fr += thinLine([A(w - 0.42, 0.84, z), A(w - 0.28, 0.84, z)], INK, 2.4 * s) + thinLine([A(w - 0.42, 0.84, z), A(w - 0.28, 0.84, z)], BRASS, 1.2 * s);
        S.box(x + w - 0.6, y + 0.16, 0, 0.5, 0.68, T - 3, wood, fr);
      }
      // menara komputer di kolong meja
      {
        const Yc = y + 0.74;
        let fr = g.quadY(Yc, x + 0.32, x + 0.52, 2, 21, shade(c.accent, -0.1), 1);
        if (!g.back) {
          fr += g.quadY(Yc, x + 0.345, x + 0.495, 15.4, 17.4, '#3B3F55', 0.7) + g.quadY(Yc, x + 0.345, x + 0.495, 11.4, 13.4, shade(c.accent, -0.24), 0.7);
          const p = A(0.42, 0.74, 6);
          fr += circ(p[0], p[1], 1.7 * s, '#6BCB77', s, 0.8);
        }
        S.box(x + 0.3, y + 0.3, 0, 0.24, 0.44, 23, pc, fr, 1.3);
      }
      S.box(x + 0.04, y + 0.1, T - 3, w - 0.08, 0.8, 3, wood);
      const Z = T;
      // monitor tabung di atas alas putar
      {
        const Ym = y + 0.6, fxm = g.flip ? -1 : 1;
        S.box(x + 0.64, y + 0.3, Z, 0.36, 0.24, 2.4, C3(shade(c.accent, -0.14)), '', 1.1);
        let fr = g.quadY(Ym, x + 0.48, x + 1.16, Z + 4.4, Z + 24.4, shade(c.accent, -0.1), 1.1);
        if (!g.back) {
          fr += g.quadY(Ym, x + 0.53, x + 1.11, Z + 8.4, Z + 22.6, '#27435F', 1);
          // layar: baris tulisan, kursor berkedip & bintang kecil
          const m = onY(g, Ym, x + 0.82, Z + 8.4), mm = (a: number, b: number) => m(fxm * a, b);
          let ln = '';
          for (const [a0, a1, b] of [[-7, 2, 11.6], [-7, 5.4, 8.8], [-7, -1, 6]]) ln += seg(mm(a0, b), mm(a1, b));
          fr += `<path d="${ln}" stroke="#BFE3F5" stroke-width="${f1(1.2 * s)}" stroke-linecap="round"/>`;
          fr += `<path class="blink" d="${seg(mm(0.4, 6), mm(2, 6))}" stroke="#F7E3A1" stroke-width="${f1(1.6 * s)}"/>`;
          fr += `<path d="${chalk(mm, ['bintang'], 3.4, 1.4, 0.62)}" fill="#F2C94C" stroke="#F2C94C" stroke-width="${f1(0.5 * s)}" stroke-linejoin="round"/>`;
          fr += `<path d="${chalk(mm, ['hati'], -6.6, 1.4, 0.62)}" fill="#F28CA8" stroke="#F28CA8" stroke-width="${f1(0.5 * s)}" stroke-linejoin="round"/>`;
          const p = A(1.08, 0.6, Z + 6.4);
          fr += circ(p[0], p[1], 1.2 * s, '#6BCB77', s, 0.6);
        } else {
          // punggung monitor: kisi ventilasi
          let v = '';
          for (const z of [Z + 10, Z + 13, Z + 16, Z + 19]) v += seg(A(0.62, 0.2, z), A(1.02, 0.2, z));
          fr += `<path d="${v}" stroke="${shade(c.accent, -0.3)}" stroke-width="${f1(1.2 * s)}" stroke-linecap="round"/>`;
        }
        S.box(x + 0.44, y + 0.2, Z + 2.4, 0.76, 0.4, 24, pc, fr, 1.4);
      }
      // papan ketik
      {
        const q = (u: number, v: number) => A(u, v, Z + 1.9);
        let h = prism(g, rect(x + 0.52, y + 0.66, 0.56, 0.17), Z, 1.8, pc, 1.1), ln = '';
        for (const v of [0.705, 0.745, 0.787]) ln += seg(q(0.55, v), q(1.05, v));
        for (let u = 0.6; u < 1.04; u += 0.075) ln += seg(q(u, 0.675), q(u, 0.82));
        h += `<path d="${ln}" stroke="${shade(c.accent, -0.32)}" stroke-width="${f1(0.6 * s)}"/>`;
        S.add(x + 0.52, y + 0.66, x + 1.08, y + 0.83, Z, Z + 2, h);
      }
      // tetikus berkabel
      {
        const mp = A(1.22, 0.74, Z + 1.2);
        S.add(x + 1.17, y + 0.69, x + 1.27, y + 0.79, Z, Z + 2.6, thinLine([A(1.22, 0.7, Z + 0.4), A(1.2, 0.62, Z + 0.4), A(1.12, 0.6, Z + 0.4)], INK, 1 * s) + ell(mp[0], mp[1], 3.6 * s, 2.5 * s, c.accent, s, 1) + thinLine([[mp[0] - 0.6 * s, mp[1] - 2.2 * s], [mp[0] - 0.2 * s, mp[1] - 0.2 * s]], INK, 0.7 * s));
      }
      // tempat pensil & dua buku di sisi kanan
      {
        const cu = x + w - 0.44, cv = y + 0.34, [px, py] = at3(g, cu, cv, Z);
        let h = '';
        for (const [dx, col, len] of [[-2, '#F2B632', 16], [1.6, '#3F7FBF', 14], [0, '#E0583F', 18]] as [number, string, number][]) h += inkLine([[px + dx * s, py - 8 * s], [px + dx * 1.8 * s, py - len * s]], col, 1.4, s);
        h += lathe(g, cu, cv, [[Z, 0.07], [Z + 10, 0.08]], '#4FB3B0', 1.2) + flatE(g, cu, cv, Z + 10, 0.08, '#3A8F8C', 1);
        S.add(cu - 0.08, cv - 0.08, cu + 0.08, cv + 0.08, Z, Z + 18, h);
      }
      bookFlat(S, g, x + w - 0.5, y + 0.52, Z, 0.36, 0.26, 3.6, '#E0583F');
      bookFlat(S, g, x + w - 0.47, y + 0.54, Z + 3.6, 0.3, 0.22, 3.2, '#3FA06A');
      // tanaman kaktus mungil di kiri
      {
        const cu = x + 0.26, cv = y + 0.4, [px, py] = at3(g, cu, cv, Z + 6);
        const h = lathe(g, cu, cv, [[Z, 0.055], [Z + 6, 0.075]], '#C66B3D', 1.1) + flatE(g, cu, cv, Z + 6, 0.075, '#5A3A22', 0.9) + `<rect x="${f1(px - 3 * s)}" y="${f1(py - 10 * s)}" width="${f1(6 * s)}" height="${f1(10.4 * s)}" rx="${f1(3 * s)}" fill="#5DA05A" stroke="${INK}" stroke-width="${f1(1 * s)}"/>` + circ(px, py - 10.6 * s, 1.6 * s, '#FF8FA3', s, 0.7);
        S.add(cu - 0.08, cv - 0.08, cu + 0.08, cv + 0.08, Z, Z + 18, h);
      }
      return S.out();
    },
  },
  belajarkursi: {
    label: 'Kursi belajar putar',
    colors: { main: '#3F6FBF', accent: '#3B3F55' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, K = rk(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const [fx, fy] = g.iso(cu, cv);
      S.add(x, y, x + 1, y + 1, 0, 0, shadowE(fx, fy, 0.34 * K, 0.17 * K));
      // kaki bintang lima beroda
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * 2 * Math.PI + 0.3, tu = cu + 0.34 * Math.cos(a), tv = cv + 0.34 * Math.sin(a), wh = at3(g, tu, tv, 2.4);
        S.add(Math.min(cu, tu) - 0.03, Math.min(cv, tv) - 0.03, Math.max(cu, tu) + 0.03, Math.max(cv, tv) + 0.03, 0, 7, inkLine([at3(g, cu, cv, 6.4), at3(g, tu, tv, 4.4)], c.accent, 2.6, s) + circ(wh[0], wh[1], 2.5 * s, INK, s, 0) + circ(wh[0], wh[1], 0.9 * s, '#9AA3B5', s, 0));
      }
      S.add(cu - 0.06, cv - 0.06, cu + 0.06, cv + 0.06, 5, 15, lathe(g, cu, cv, [[5, 0.075], [8, 0.045], [15, 0.045]], '#9AA3B5', 1.2));
      // dudukan bundar empuk
      S.add(cu - 0.31, cv - 0.31, cu + 0.31, cv + 0.31, 15, 21, lathe(g, cu, cv, [[15, 0.22], [16.6, 0.31], [20, 0.31], [21, 0.29]], c.main, 1.4) + flatE(g, cu, cv, 21, 0.29, shade(c.main, 0.16), 1.2) + flatE(g, cu, cv, 21, 0.21, 'none', 0, ` stroke="${shade(c.main, -0.1)}" stroke-width="${f1(0.9 * s)}" stroke-dasharray="${f1(2.2 * s)} ${f1(1.8 * s)}"`));
      // sandaran: tulang punggung & bantalan
      {
        const Yb = y + 0.18, m = onY(g, Yb, cu, 26);
        const spine = inkLine([A(0.5, 0.27, 16.4), A(0.5, 0.14, 22), A(0.5, 0.15, 36)], c.accent, 2.6, s);
        let pad = g.poly(rrect(m, 10.4, 0, 23, 5), g.back ? shade(c.main, -0.16) : shade(c.main, 0.06), 1.4);
        if (!g.back) pad += `<path d="${seg(m(-7, 8), m(7, 8))}${seg(m(-7, 15), m(7, 15))}" stroke="${shade(c.main, -0.14)}" stroke-width="${f1(0.9 * s)}" stroke-dasharray="${f1(2.2 * s)} ${f1(1.8 * s)}"/>`;
        S.add(cu - 0.34, Yb - 0.05, cu + 0.34, Yb + 0.02, 16, 50, g.back ? pad + spine : spine + pad);
      }
      return S.out();
    },
  },
  belajarglobe: {
    label: 'Bola dunia berdiri',
    colors: { main: '#4C9BC8', accent: '#8A5A36' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, K = rk(g);
      const [fx, fy] = g.iso(cu, cv);
      S.add(x, y, x + 1, y + 1, 0, 0, shadowE(fx, fy, 0.32 * K, 0.16 * K));
      // kaki tiga kayu & tiang bubut
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * 2 * Math.PI + Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a);
        S.add(cu + Math.min(0, 0.32 * ca) - 0.03, cv + Math.min(0, 0.32 * sa) - 0.03, cu + Math.max(0, 0.32 * ca) + 0.03, cv + Math.max(0, 0.32 * sa) + 0.03, 0, 17, inkLine([at3(g, cu + 0.32 * ca, cv + 0.32 * sa, 0), at3(g, cu + 0.2 * ca, cv + 0.2 * sa, 4), at3(g, cu + 0.04 * ca, cv + 0.04 * sa, 16)], c.accent, 3.2, s));
      }
      S.add(cu - 0.07, cv - 0.07, cu + 0.07, cv + 0.07, 13, 40, lathe(g, cu, cv, [[13, 0.075], [17, 0.045], [24, 0.06], [31, 0.035], [37, 0.07], [40, 0.07]], shade(c.accent, 0.08), 1.3));
      // busur meridian kuningan & bola
      {
        const [bx, by] = at3(g, cu, cv, 60), R = 15.4 * s, U = (a: number, b: number) => `${f1(bx + a * R)} ${f1(by + b * R)}`, Ro = R + 3.4 * s;
        let h = inkLine([at3(g, cu, cv, 40), [bx + Ro * 0.34, by + Ro * 0.94]], BRASS, 2, s);
        h += `<g transform="rotate(-20 ${f1(bx)} ${f1(by)})">`;
        const arc = `M${f1(bx)} ${f1(by - Ro)}A${f1(Ro)} ${f1(Ro)} 0 0 1 ${f1(bx)} ${f1(by + Ro)}`;
        h += `<path d="${arc}" fill="none" stroke="${INK}" stroke-width="${f1(3.6 * s)}" stroke-linecap="round"/><path d="${arc}" fill="none" stroke="${BRASS}" stroke-width="${f1(1.7 * s)}" stroke-linecap="round"/>`;
        h += `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(R)}" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1.6 * s)}"/>`;
        // daratan (bentuk bebas, bukan peta sungguhan)
        h += `<path d="M${U(-0.6, -0.42)}Q${U(-0.2, -0.82)} ${U(0.08, -0.5)}Q${U(0.26, -0.16)} ${U(-0.12, 0.02)}Q${U(-0.36, 0.3)} ${U(-0.5, 0.02)}Q${U(-0.74, -0.14)} ${U(-0.6, -0.42)}ZM${U(0.24, 0.08)}Q${U(0.64, -0.06)} ${U(0.66, 0.32)}Q${U(0.52, 0.72)} ${U(0.24, 0.62)}Q${U(0.04, 0.38)} ${U(0.24, 0.08)}ZM${U(0.42, -0.58)}Q${U(0.7, -0.52)} ${U(0.76, -0.24)}Q${U(0.52, -0.2)} ${U(0.42, -0.58)}ZM${U(-0.4, 0.5)}Q${U(-0.16, 0.42)} ${U(-0.1, 0.64)}Q${U(-0.28, 0.82)} ${U(-0.4, 0.5)}Z" fill="#7FBF6A" stroke="${INK}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/>`;
        // garis lintang & kilau
        h += `<path d="M${U(-1, 0)}Q${U(0, 0.3)} ${U(1, 0)}M${U(-0.86, -0.5)}Q${U(0, -0.26)} ${U(0.86, -0.5)}M${U(-0.86, 0.5)}Q${U(0, 0.76)} ${U(0.86, 0.5)}" fill="none" stroke="#FFFFFF" stroke-width="${f1(0.8 * s)}" opacity=".45"/>`;
        h += `<path d="M${U(-0.62, -0.62)}Q${U(-0.3, -0.86)} ${U(0.02, -0.88)}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.8 * s)}" stroke-linecap="round" opacity=".7"/>`;
        h += circ(bx, by - Ro, 1.9 * s, BRASS, s, 1) + circ(bx, by + Ro, 1.9 * s, BRASS, s, 1) + `</g>`;
        S.add(cu - 0.2, cv - 0.2, cu + 0.2, cv + 0.2, 40, 86, h);
      }
      return S.out();
    },
  },
  belajarpapan: {
    label: 'Papan tulis beroda',
    colors: { main: '#2F6B4F', accent: '#C9A35A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), fr = C3(c.accent), dk = C3(shade(c.accent, -0.22)), Y = y + 0.5, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      for (const u of [0.17, w - 0.17]) {
        // kaki melintang beroda & tiang
        for (const v of [0.24, 0.76]) { const p = A(u, v, 2.6); S.add(x + u - 0.04, y + v - 0.04, x + u + 0.04, y + v + 0.04, 0, 4, circ(p[0], p[1], 2.7 * s, '#3B3F55', s, 1) + circ(p[0], p[1], 1 * s, '#C9CED6', s, 0)); }
        S.box(x + u - 0.04, y + 0.2, 4, 0.08, 0.6, 3.4, dk, '', 1.2);
        S.box(x + u - 0.035, Y - 0.035, 7.4, 0.07, 0.07, 86, fr, '', 1.2);
      }
      S.box(x + 0.205, Y - 0.02, 13, w - 0.41, 0.04, 3.4, dk, '', 1.1);
      // papan kapur berbingkai kayu
      {
        const u0 = 0.23, u1 = w - 0.23, m = onY(g, Y, x + w / 2, 0), hw = ((u1 - u0) / 2) * 32, fxm = g.flip ? -1 : 1;
        let h = g.poly([m(-hw, 30), m(hw, 30), m(hw, 91), m(-hw, 91)], g.back ? shade(c.accent, -0.1) : c.accent, 1.5);
        if (g.back) {
          h += g.poly([m(-hw + 2.6, 32.6), m(hw - 2.6, 32.6), m(hw - 2.6, 88.4), m(-hw + 2.6, 88.4)], shade(c.accent, 0.14), 1);
          h += `<path d="${seg(m(-hw + 2.6, 32.6), m(hw - 2.6, 88.4))}${seg(m(hw - 2.6, 32.6), m(-hw + 2.6, 88.4))}" stroke="${shade(c.accent, -0.2)}" stroke-width="${f1(1.6 * s)}"/>`;
        } else {
          const mm = (a: number, b: number) => m(fxm * a, b), ck = (col: string, d2: string, sw = 1.5) => `<path d="${d2}" fill="none" stroke="${col}" stroke-width="${f1(sw * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
          h += g.poly([m(-hw + 2.6, 32.6), m(hw - 2.6, 32.6), m(hw - 2.6, 88.4), m(-hw + 2.6, 88.4)], c.main, 1.1);
          // bekas hapusan samar
          h += `<path d="${pathD([mm(2, 52), mm(17, 50), mm(18.4, 61), mm(3.4, 63)])}" fill="#FFFFFF" opacity=".09"/>`;
          // coretan kapur: 2 + 3 = 5, A B C, rumah, bintang & hati
          h += ck('#FFFDF7', chalk(mm, ['2', '+', '3', '=', '5'], -hw + 5.4, 71, 1.45), 1.4);
          h += ck('#BFE3F5', chalk(mm, ['A', 'B', 'C'], -hw + 5.4, 54, 1.45), 1.4);
          h += ck('#F7E3A1', chalk(mm, ['rumah'], -hw + 6, 37, 2.2), 1.4);
          h += ck('#F7E3A1', chalk(mm, ['bintang'], -3, 38, 2), 1.4) + ck('#F7B2C4', chalk(mm, ['hati'], hw - 14, 39, 2.1), 1.4);
        }
        S.add(x + u0, Y - 0.012, x + u1, Y + 0.012, 30, 91, h);
      }
      // rak kapur: tiga kapur & penghapus
      {
        const q = (u: number, v: number) => A(u, v, 29.6);
        let h = prism(g, rect(x + 0.3, Y + 0.012, w - 0.6, 0.09), 27, 2.4, fr, 1.1);
        for (const [u, col] of [[0.5, '#FFFDF7'], [0.62, '#F7E3A1'], [0.74, '#F7B2C4']] as [number, string][]) h += inkLine([q(u, 0.56), q(u + 0.08, 0.56)], col, 1.5, s);
        h += prism(g, rect(x + w - 0.72, Y + 0.025, 0.2, 0.06), 29.4, 2.6, C3('#6B7A8C'), 0.9);
        S.add(x + 0.3, Y + 0.012, x + w - 0.3, Y + 0.102, 27, 32, h);
      }
      return S.out();
    },
  },
  belajarsofa: {
    label: 'Kursi baca empuk',
    colors: { main: '#C9785A', accent: CREAM },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), up = C3(c.main), soft = C3(shade(c.main, 0.14)), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      legs4(S, x + 0.14, y + 0.14, x + 0.86, y + 0.88, 0.08, 5, C3('#6B4A2B'));
      // sandaran tinggi berkancing & gulungan di atasnya
      {
        let btn = '';
        if (!g.back) for (const [u, z] of [[0.38, 40], [0.62, 40], [0.5, 31]]) { const p = A(u, 0.34, z); btn += circ(p[0], p[1], 1.5 * s, shade(c.main, -0.32), s, 0); }
        S.box(x + 0.12, y + 0.12, 5, 0.76, 0.22, 45, up, btn);
      }
      S.box(x + 0.1, y + 0.1, 50, 0.8, 0.26, 5, soft, '', 1.4);
      // dudukan & dua lengan bergulung
      S.box(x + 0.3, y + 0.34, 5, 0.4, 0.54, 10, up);
      for (const u of [0.1, 0.7]) {
        S.box(x + u, y + 0.34, 5, 0.2, 0.55, 22, up);
        S.box(x + u - 0.015, y + 0.34, 27, 0.23, 0.565, 3.4, soft, '', 1.3);
      }
      S.box(x + 0.31, y + 0.36, 15, 0.38, 0.5, 5, soft, '', 1.3);
      // bantal kecil bergaris
      {
        const Yp = y + 0.41, m = onY(g, Yp, x + 0.45, 20);
        let h = g.poly(rrect(m, 6.2, 0, 12.6, 3), c.accent, 1.3);
        if (!g.back) h += `<path d="${seg(m(-4.2, 3.4), m(4.2, 3.4))}${seg(m(-4.2, 6.4), m(4.2, 6.4))}${seg(m(-4.2, 9.4), m(4.2, 9.4))}" stroke="#3F8F6E" stroke-width="${f1(1.2 * s)}"/>`;
        S.add(x + 0.25, Yp - 0.012, x + 0.65, Yp + 0.03, 20, 33, h);
      }
      // buku terbuka di lengan kursi
      openBook(S, g, x + 0.7, y + 0.5, 30.4, 0.2, 0.28, '#3F7FBF');
      return S.out();
    },
  },
  belajarbuku: {
    label: 'Tumpukan buku',
    colors: { main: '#E0583F', accent: '#3F7FBF' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g);
      // tumpukan tinggi (kiri-layar), agak miring ke sana-sini
      let z = 0;
      [c.accent, '#F2B632', '#3FA06A', c.main, '#9A6FC0', '#F2EEE3', '#4FB3B0'].forEach((col, i) => {
        const h = 4.4 + (i % 3) * 0.8, du = (((i * 37) % 5) - 2) * 0.012, dv = (((i * 53) % 5) - 2) * 0.01, bw = 0.4 - (i % 2) * 0.04, bd = 0.3 - ((i + 1) % 3) * 0.02;
        bookFlat(S, g, x + 0.1 + du, y + 0.5 + dv, z, bw, bd, h, col);
        z += h;
      });
      // apel merah di puncak
      {
        const [px, py] = at3(g, x + 0.29, y + 0.64, z);
        S.add(x + 0.24, y + 0.59, x + 0.34, y + 0.69, z, z + 10, fruit(px, py - 3.8 * s, 4.2 * s, '#D9342B', s) + thinLine([[px, py - 7.6 * s], [px + 1 * s, py - 10 * s]], '#6B4A2B', 1.2 * s) + leaf(px + 3.4 * s, py - 9.6 * s, 2.6, -25, '#5FAF5A', s, 0.6));
      }
      // tumpukan pendek (kanan-layar) dengan buku terbuka di atasnya
      let z2 = 0;
      (['#3FA06A', c.main, '#F2B632'] as string[]).forEach((col, i) => { const h = 4.6 - (i % 2) * 0.4; bookFlat(S, g, x + 0.53 + (i % 2) * 0.02, y + 0.15 + (i % 2) * 0.012, z2, 0.38, 0.27, h, col); z2 += h; });
      openBook(S, g, x + 0.52, y + 0.135, z2, 0.41, 0.3, c.accent);
      // pensil tergeletak di lantai depan
      {
        const a = at3(g, x + 0.6, y + 0.66, 0.6), b = at3(g, x + 0.84, y + 0.78, 0.6);
        S.add(x + 0.6, y + 0.64, x + 0.86, y + 0.8, 0, 1.4, inkLine([a, b], '#F2B632', 1.6, s) + inkLine([[b[0] - (b[0] - a[0]) * 0.12, b[1] - (b[1] - a[1]) * 0.12], b], '#F4D9B0', 1.4, s) + inkLine([a, [a[0] + (b[0] - a[0]) * 0.1, a[1] + (b[1] - a[1]) * 0.1]], '#F28CA8', 1.6, s));
      }
      return S.out();
    },
  },
  belajarpiala: {
    label: 'Rak piala',
    colors: { main: '#7A4A2A', accent: '#F2C94C' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(c.main), dk = C3(shade(c.main, -0.22)), v0 = 0.22, v1 = 0.78;
      // rak terbuka: empat tiang, dua rak & papan atas (piala terlihat dari semua sisi)
      for (const [a, b] of [[0.12, v0], [0.82, v0], [0.12, v1 - 0.06], [0.82, v1 - 0.06]]) S.box(x + a, y + b, 0, 0.06, 0.06, 66, dk, '', 1.1);
      for (const z of [5, 34]) S.box(x + 0.15, y + v0 + 0.02, z, 0.7, v1 - v0 - 0.04, 2.6, wood, '', 1.2);
      S.box(x + 0.07, y + v0 - 0.04, 66, 0.86, v1 - v0 + 0.08, 3.4, wood, '', 1.4);
      // rak bawah: plakat kayu berbintang & medali berpita
      {
        const Yp = y + 0.5, m = onY(g, Yp, x + 0.36, 7.6);
        let h = g.poly([m(-6, 0), m(6, 0), m(6, 13), m(0, 16.4), m(-6, 13)], g.back ? '#5A3A22' : '#9C6B45', 1.1);
        if (!g.back) { h += g.poly([m(-4, 2), m(4, 2), m(4, 11.6), m(0, 14), m(-4, 11.6)], c.accent, 0.8); const p = m(0, 7.4); h += circ(p[0], p[1], 1.8 * s, '#FFF6C9', s, 0.5); }
        S.add(x + 0.24, Yp - 0.01, x + 0.48, Yp + 0.02, 7.6, 25, h);
        const [px, py] = at3(g, x + 0.66, y + 0.52, 7.6);
        let md = `<path d="M${f1(px - 4.4 * s)} ${f1(py - 21 * s)}L${f1(px)} ${f1(py - 10 * s)}L${f1(px + 4.4 * s)} ${f1(py - 21 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(4.6 * s)}" stroke-linejoin="round"/><path d="M${f1(px - 4.4 * s)} ${f1(py - 21 * s)}L${f1(px)} ${f1(py - 10 * s)}" fill="none" stroke="#3F7FBF" stroke-width="${f1(2.8 * s)}"/><path d="M${f1(px + 4.4 * s)} ${f1(py - 21 * s)}L${f1(px)} ${f1(py - 10 * s)}" fill="none" stroke="#E0583F" stroke-width="${f1(2.8 * s)}"/>`;
        md += circ(px, py - 6 * s, 5 * s, c.accent, s, 1.1) + circ(px, py - 6 * s, 3 * s, shade(c.accent, -0.14), s, 0);
        S.add(x + 0.58, y + 0.47, x + 0.74, y + 0.57, 7.6, 29, md);
      }
      // rak tengah: piala perak & perunggu; puncak: piala emas besar berbintang
      trophy(S, g, x + 0.36, y + 0.52, 36.6, 0.92, '#C9CED6');
      trophy(S, g, x + 0.67, y + 0.52, 36.6, 0.76, '#C8873F');
      trophy(S, g, x + 0.5, y + 0.5, 69.4, 1.42, c.accent, true);
      return S.out();
    },
  },
  belajarlampu: {
    label: 'Lampu baca berdiri',
    colors: { main: '#3F8F6E', accent: BRASS },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.4, cv = y + 0.4, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // lingkar cahaya hangat di lantai
      S.add(x, y, x + 1, y + 1, 0, 0, flatE(g, x + 0.64, y + 0.64, 0, 0.27, '#FFE7A0', 0, ' opacity=".34"'));
      S.add(cu - 0.24, cv - 0.24, cu + 0.24, cv + 0.24, 0, 6, lathe(g, cu, cv, [[0, 0.24], [3, 0.24], [5.4, 0.07]], '#3B3F55', 1.4));
      S.add(cu - 0.03, cv - 0.03, cu + 0.03, cv + 0.03, 5, 78, inkLine([at3(g, cu, cv, 5), at3(g, cu, cv, 78)], c.accent, 2.2, s));
      // leher angsa melengkung ke depan & kap kerucut yang menunduk
      {
        const j = at3(g, cu, cv, 78), neck = [j, A(0.45, 0.45, 88), A(0.55, 0.55, 91), A(0.63, 0.63, 85)], [tx, ty] = neck[3];
        let h = inkLine(neck, c.accent, 2, s) + circ(j[0], j[1], 2.2 * s, c.accent, s, 1);
        h += glowC(tx, ty + 15 * s, 17 * s, '#FFE7A0', 0.4);
        h += `<ellipse cx="${f1(tx)}" cy="${f1(ty + 11 * s)}" rx="${f1(11.4 * s)}" ry="${f1(4.4 * s)}" fill="#FFF3B8" stroke="${INK}" stroke-width="${f1(1.2 * s)}"/>`;
        h += `<path d="M${f1(tx - 3.6 * s)} ${f1(ty - 3 * s)}L${f1(tx + 3.6 * s)} ${f1(ty - 3 * s)}L${f1(tx + 11.4 * s)} ${f1(ty + 11 * s)}Q${f1(tx)} ${f1(ty + 6.4 * s)} ${f1(tx - 11.4 * s)} ${f1(ty + 11 * s)}Z" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1.4 * s)}" stroke-linejoin="round"/>`;
        h += thinLine([[tx - 2.4 * s, ty - 0.6 * s], [tx - 7 * s, ty + 7 * s]], '#FFFFFF', 1.4 * s, ' opacity=".45"');
        // rantai tarik
        h += thinLine([[tx + 7 * s, ty + 9.6 * s], [tx + 7 * s, ty + 19 * s]], INK, 0.9 * s) + circ(tx + 7 * s, ty + 20 * s, 1.5 * s, c.accent, s, 0.8);
        S.add(x + 0.4, y + 0.4, x + 0.8, y + 0.8, 62, 94, h);
      }
      return S.out();
    },
  },
  belajarsains: {
    label: 'Meja sains mini',
    colors: { main: '#B98552', accent: '#6BCB77' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(c.main), dk = C3(shade(c.main, -0.2)), T = 26, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      legs4(S, x + 0.14, y + 0.18, x + 0.86, y + 0.82, 0.07, T - 3, dk);
      S.box(x + 0.21, y + 0.25, 9, 0.58, 0.5, 2, dk, '', 1);
      S.box(x + 0.08, y + 0.12, T - 3, 0.84, 0.76, 3, wood);
      const Z = T;
      // mikroskop
      {
        const bu = x + 0.3, bv = y + 0.4;
        let h = prism(g, rect(bu - 0.11, bv - 0.1, 0.22, 0.22), Z, 2.4, C3('#3B3F55'), 1.1);
        h += inkLine([A(0.3, 0.33, Z + 2.4), A(0.3, 0.29, Z + 12), A(0.3, 0.34, Z + 20)], '#5B6478', 3, s);
        h += prism(g, rect(bu - 0.07, bv - 0.02, 0.14, 0.12), Z + 7, 1.4, C3('#9AA3B5'), 0.9);
        h += inkLine([A(0.3, 0.29, Z + 25), A(0.3, 0.44, Z + 11.4)], '#D9DEE6', 3.4, s) + inkLine([A(0.3, 0.29, Z + 25), A(0.3, 0.26, Z + 28)], '#3B3F55', 2.6, s);
        const kn = A(0.3, 0.3, Z + 13.4);
        h += circ(kn[0] + 3.4 * s, kn[1], 2 * s, BRASS, s, 0.9);
        S.add(bu - 0.11, bv - 0.1, bu + 0.11, bv + 0.12, Z, Z + 29, h);
      }
      // labu kaca berisi cairan hijau bergelembung
      {
        const cu = x + 0.68, cv = y + 0.34, [px, py] = at3(g, cu, cv, Z + 14.4);
        let h = lathe(g, cu, cv, [[Z, 0.105], [Z + 1.6, 0.11], [Z + 9, 0.036], [Z + 14.4, 0.036]], '#E4F1F6', 1.2);
        h += lathe(g, cu, cv, [[Z + 0.5, 0.098], [Z + 1.6, 0.102], [Z + 5.4, 0.068]], c.accent, 0) + flatE(g, cu, cv, Z + 5.4, 0.068, shade(c.accent, 0.3), 0) + flatE(g, cu, cv, Z + 14.4, 0.04, 'none', 1);
        for (const [dx, dy, r] of [[-1, -4, 1.6], [2.4, -8.4, 2.2], [-1.6, -13, 1.4]]) h += `<circle class="blink" cx="${f1(px + dx * s)}" cy="${f1(py + dy * s)}" r="${f1(r * s)}" fill="${shade(c.accent, 0.3)}" stroke="${INK}" stroke-width="${f1(0.6 * s)}"/>`;
        S.add(cu - 0.11, cv - 0.11, cu + 0.11, cv + 0.11, Z, Z + 30, h);
      }
      // rak tabung reaksi
      {
        const u0 = x + 0.52, v0 = y + 0.62;
        S.box(u0, v0, Z, 0.34, 0.12, 3, C3('#D9B26A'), '', 1);
        ([['#E0583F', 0.07, 5], ['#3F9FD8', 0.17, 7], ['#F2C94C', 0.27, 4]] as [string, number, number][]).forEach(([col, du, lv]) => {
          const cu = u0 + du, cv = v0 + 0.06;
          S.add(cu - 0.03, cv - 0.03, cu + 0.03, cv + 0.03, Z + 3, Z + 14, lathe(g, cu, cv, [[Z + 3, 0.026], [Z + 13.4, 0.026]], '#EAF6FA', 0.9) + lathe(g, cu, cv, [[Z + 3.4, 0.021], [Z + 3.4 + lv, 0.021]], col, 0) + flatE(g, cu, cv, Z + 13.4, 0.026, 'none', 0.8));
        });
      }
      // kaca pembesar tergeletak
      {
        const p = A(0.3, 0.68, Z + 0.6);
        S.add(x + 0.16, y + 0.64, x + 0.42, y + 0.84, Z, Z + 1.4, inkLine([[p[0] + 4.6 * s, p[1] + 1.6 * s], [p[0] + 10 * s, p[1] + 3.6 * s]], '#7A4A2A', 1.8, s) + ell(p[0], p[1], 5.8 * s, 3.1 * s, '#DDF1F8', s, 1.7) + thinLine([[p[0] - 3 * s, p[1] - 0.6 * s], [p[0] - 0.6 * s, p[1] - 1.6 * s]], '#FFFFFF', 1.1 * s, ' opacity=".9"'));
      }
      return S.out();
    },
  },
  belajarlipat: {
    label: 'Meja lipat lesehan',
    colors: { main: '#7FC4E8', accent: '#F2C94C' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), T = 13, A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // kaki lipat menyilang di kedua sisi
      for (const u of [0.16, 0.84]) S.add(x + u - 0.03, y + 0.22, x + u + 0.03, y + 0.72, 0, T - 2.4, inkLine([A(u, 0.24, 0), A(u, 0.7, T - 2.4)], '#9AA3B5', 2, s) + inkLine([A(u, 0.7, 0), A(u, 0.24, T - 2.4)], '#9AA3B5', 2, s));
      // daun meja bergaris tepi & bintang
      {
        const u0 = 0.07, u1 = 0.93, v0 = 0.14, v1 = 0.8, q = (u: number, v: number) => A(u, v, T + 0.05);
        let top = prism(g, rect(x + u0, y + v0, u1 - u0, v1 - v0), T - 2.4, 2.4, C3(c.main), 1.4);
        top += `<path d="${pathD([q(u0 + 0.05, v0 + 0.05), q(u1 - 0.05, v0 + 0.05), q(u1 - 0.05, v1 - 0.05), q(u0 + 0.05, v1 - 0.05)])}" fill="none" stroke="#FFFDF7" stroke-width="${f1(1.4 * s)}" stroke-linejoin="round"/>`;
        let st = '';
        for (const [u, v] of [[0.17, 0.25], [0.83, 0.25], [0.17, 0.69], [0.83, 0.69]]) st += pathD([q(u - 0.045, v), q(u, v - 0.045), q(u + 0.045, v), q(u, v + 0.045)]);
        S.add(x + u0, y + v0, x + u1, y + v1, T - 2.4, T, top + `<path d="${st}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.6 * s)}"/>`);
      }
      // buku tulis terbuka, pensil, penghapus & segelas susu
      openBook(S, g, x + 0.28, y + 0.3, T, 0.42, 0.3, '#E0583F');
      {
        const a = A(0.32, 0.68, T + 0.7), b = A(0.56, 0.7, T + 0.7);
        S.add(x + 0.32, y + 0.66, x + 0.58, y + 0.72, T, T + 1.4, inkLine([a, b], c.accent, 1.5, s) + inkLine([[b[0] - (b[0] - a[0]) * 0.14, b[1] - (b[1] - a[1]) * 0.14], b], '#F4D9B0', 1.3, s));
      }
      S.box(x + 0.66, y + 0.64, T, 0.08, 0.05, 1.8, C3('#F28CA8'), '', 0.8);
      {
        const cu = x + 0.8, cv = y + 0.34;
        S.add(cu - 0.055, cv - 0.055, cu + 0.055, cv + 0.055, T, T + 10, lathe(g, cu, cv, [[T, 0.045], [T + 9.4, 0.055]], '#EAF6FA', 1) + lathe(g, cu, cv, [[T + 0.6, 0.04], [T + 6.6, 0.048]], '#FFFDF7', 0) + flatE(g, cu, cv, T + 6.6, 0.048, '#FFFFFF', 0.6) + flatE(g, cu, cv, T + 9.4, 0.055, 'none', 0.9));
      }
      return S.out();
    },
  },
};

/* ================================================================== */
/* Mebel umum dalam rumah                                               */
/* ================================================================== */

/** daun sirih gading berbentuk hati (px layar), ujungnya ke arah sudut rot */
function heartLeaf(lx: number, ly: number, r: number, rot: number, fill: string, s: number) {
  const q = (v: number) => f1(v * r * s);
  return `<g transform="translate(${f1(lx)} ${f1(ly)}) rotate(${f1(rot)})"><path d="M0 ${q(-0.5)}C${q(0.5)} ${q(-1.25)} ${q(1.35)} ${q(-0.5)} ${q(0.9)} ${q(0.25)}Q${q(0.5)} ${q(0.9)} 0 ${q(1.3)}Q${q(-0.5)} ${q(0.9)} ${q(-0.9)} ${q(0.25)}C${q(-1.35)} ${q(-0.5)} ${q(-0.5)} ${q(-1.25)} 0 ${q(-0.5)}Z" fill="${fill}" stroke="${INK}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/><path d="M0 ${q(-0.4)}V${q(1)}M${q(-0.45)} ${q(-0.2)}q${q(0.2)} ${q(0.3)} ${q(0.1)} ${q(0.6)}" fill="none" stroke="#E6F2C6" stroke-width="${f1(0.7 * s)}" stroke-linecap="round"/></g>`;
}

const UMUM: Record<string, FurnDef> = {
  dalamlampu: {
    label: 'Lampu lantai lengkung',
    colors: { main: CREAM, accent: '#3B3F55' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // lingkar cahaya hangat di lantai
      S.add(x, y, x + 1, y + 1, 0, 0, flatE(g, x + 0.36, y + 0.64, 0, 0.27, '#FFE7A0', 0, ' opacity=".32"'));
      // pemberat marmer di sisi kanan-belakang
      {
        const base = rect(x + 0.64, y + 0.1, 0.28, 0.28);
        let h = prism(g, base, 0, 6.4, C3('#DDD8CC'), 1.4);
        const q = (u: number, v: number) => A(u, v, 6.5);
        h += `<path d="${seg(q(0.68, 0.28), q(0.78, 0.16))}${seg(q(0.78, 0.34), q(0.88, 0.22))}" stroke="#B9B3A4" stroke-width="${f1(0.8 * s)}"/>`;
        S.add(x + 0.64, y + 0.1, x + 0.92, y + 0.38, 0, 6.4, h);
      }
      // tiang melengkung menyamping (dari pemberat ke sisi seberang)
      {
        const pts: Pt[] = [];
        for (let i = 0; i <= 18; i++) { const t = i / 18, hh = 2 * (1 - t) * t * 0.03 + t * t * 0.44, z = (1 - t) ** 2 * 6 + 2 * (1 - t) * t * 110 + t * t * 86; pts.push(A(0.78 - hh, 0.24 + hh, z)); }
        S.add(x + 0.32, y + 0.22, x + 0.8, y + 0.7, 6.4, 92, inkLine(pts, c.accent, 2.4, s));
      }
      // kap bola kertas bergantung
      {
        const top = A(0.34, 0.68, 86), [bx, by] = A(0.34, 0.68, 67), R = 13 * s;
        let h = glowC(bx, by, 24 * s, '#FFE7A0', 0.4) + thinLine([top, [bx, by - R]], INK, 1.3 * s);
        h += `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(R)}" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1.6 * s)}"/>`;
        let rib = '';
        for (const ph of [-0.92, -0.5, 0, 0.5, 0.92]) { const yy = by + Math.sin(ph) * R, hc = Math.cos(ph) * R; rib += `M${f1(bx - hc)} ${f1(yy)}Q${f1(bx)} ${f1(yy + R * 0.2)} ${f1(bx + hc)} ${f1(yy)}`; }
        h += `<path d="${rib}" fill="none" stroke="${shade(c.main, -0.2)}" stroke-width="${f1(0.9 * s)}"/>`;
        h += `<circle cx="${f1(bx - R * 0.2)}" cy="${f1(by + R * 0.1)}" r="${f1(R * 0.5)}" fill="#FFF3B8" opacity=".55"/>`;
        h += `<rect x="${f1(bx - 3.4 * s)}" y="${f1(by - R - 1.6 * s)}" width="${f1(6.8 * s)}" height="${f1(3 * s)}" rx="${f1(1 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/><rect x="${f1(bx - 3 * s)}" y="${f1(by + R - 1.2 * s)}" width="${f1(6 * s)}" height="${f1(2.6 * s)}" rx="${f1(1 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`;
        S.add(x + 0.2, y + 0.54, x + 0.48, y + 0.82, 52, 90, h);
      }
      return S.out();
    },
  },
  dalamtikar: {
    label: 'Tikar pandan anyam',
    colors: { main: '#D9C58A', accent: '#B5523B' },
    draw(g, x, y, w, d, c) {
      const s = g.s, q = (a: number, b: number) => at3(g, x + a, y + b, 0), m = 0.1;
      const R = (i: number) => pathD([q(i, i), q(w - i, i), q(w - i, d - i), q(i, d - i)]);
      let o = `<path d="${R(m)}" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1.6 * s)}" stroke-linejoin="round"/>`;
      // anyaman: petak catur halus
      const i0 = m + 0.2, nu = Math.max(2, Math.round((w - 2 * i0) / 0.16)), nv = Math.max(2, Math.round((d - 2 * i0) / 0.16)), du = (w - 2 * i0) / nu, dv = (d - 2 * i0) / nv;
      let cells = '';
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) if ((i + j) % 2) cells += pathD([q(i0 + i * du, i0 + j * dv), q(i0 + (i + 1) * du, i0 + j * dv), q(i0 + (i + 1) * du, i0 + (j + 1) * dv), q(i0 + i * du, i0 + (j + 1) * dv)]);
      o += `<path d="${cells}" fill="${shade(c.main, -0.1)}"/>`;
      // bingkai warna & belah ketupat di tengah
      o += `<path d="${R(m + 0.075)}" fill="none" stroke="${c.accent}" stroke-width="${f1(3 * s)}" stroke-linejoin="round"/><path d="${R(m + 0.15)}" fill="none" stroke="#3F8A4E" stroke-width="${f1(1.3 * s)}" stroke-linejoin="round"/>`;
      // persegi di petak = belah ketupat di layar
      const dia = (cu: number, cv: number, r: number) => pathD([q(cu - r, cv - r), q(cu + r, cv - r), q(cu + r, cv + r), q(cu - r, cv + r)]);
      o += `<path d="${dia(w / 2, d / 2, 0.27)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/><path d="${dia(w / 2, d / 2, 0.18)}" fill="${c.main}"/><path d="${dia(w / 2, d / 2, 0.085)}" fill="#3F8A4E"/>`;
      let small = '';
      for (const [a, b] of [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]]) small += dia(w * a, d * b, 0.07);
      return o + `<path d="${small}" fill="#3F8A4E" stroke="${INK}" stroke-width="${f1(0.6 * s)}" stroke-linejoin="round"/>`;
    },
  },
  dalamraksudut: {
    label: 'Rak sudut',
    colors: { main: '#B98552', accent: CREAM },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(c.main), dk = C3(shade(c.main, -0.2)), H = 86;
      // dua papan samping di sisi sudut
      S.box(x + 0.06, y + 0.06, 0, 0.05, 0.84, H, wood, '', 1.3);
      S.box(x + 0.11, y + 0.06, 0, 0.79, 0.05, H, wood, '', 1.3);
      // rak melengkung (seperempat lingkaran bersegi)
      const shelf = [[0.11, 0.11], [0.9, 0.11], [0.8, 0.42], [0.62, 0.62], [0.42, 0.8], [0.11, 0.9]].map(([a, b]) => [x + a, y + b]);
      for (const z of [4, 30, 56, 82]) S.add(x + 0.11, y + 0.11, x + 0.9, y + 0.9, z, z + 3, prism(g, shelf, z, 3, z === 82 ? wood : dk, 1.3));
      // isi: keranjang rotan, buku rebah & jam weker, pot sukulen, vas keramik
      {
        const cu = x + 0.42, cv = y + 0.42;
        S.add(cu - 0.2, cv - 0.2, cu + 0.2, cv + 0.2, 7, 22, lathe(g, cu, cv, [[7, 0.15], [9, 0.19], [19, 0.2], [21, 0.18]], '#D9B26A', 1.2) + frontArc(g, cu, cv, 12, 0.196, '#A9844C', 1) + frontArc(g, cu, cv, 16, 0.2, '#A9844C', 1) + flatE(g, cu, cv, 21, 0.18, '#B9925A', 1.1) + flatE(g, cu, cv, 21, 0.14, '#F28CA8', 0.8));
      }
      bookFlat(S, g, x + 0.2, y + 0.24, 33, 0.34, 0.24, 4, '#3F7FBF');
      bookFlat(S, g, x + 0.22, y + 0.26, 37, 0.3, 0.2, 3.6, '#F2B632');
      {
        const [px, py] = at3(g, x + 0.58, y + 0.5, 33);
        let h = thinLine([[px - 4 * s, py - 1 * s], [px - 5.4 * s, py + 0.6 * s]], INK, 1.6 * s) + thinLine([[px + 4 * s, py - 1 * s], [px + 5.4 * s, py + 0.6 * s]], INK, 1.6 * s);
        h += circ(px - 4.6 * s, py - 13.4 * s, 2.4 * s, '#E0583F', s, 0.9) + circ(px + 4.6 * s, py - 13.4 * s, 2.4 * s, '#E0583F', s, 0.9) + circ(px, py - 7 * s, 6.8 * s, '#E0583F', s, 1.1);
        if (!g.back) h += circ(px, py - 7 * s, 5 * s, '#FFFDF7', s, 0.7) + thinLine([[px, py - 10.4 * s], [px, py - 7 * s], [px + 2.4 * s, py - 6 * s]], INK, 1 * s);
        S.add(x + 0.5, y + 0.42, x + 0.66, y + 0.58, 33, 50, h);
      }
      {
        const cu = x + 0.4, cv = y + 0.4, [px, py] = at3(g, cu, cv, 67);
        let h = lathe(g, cu, cv, [[59, 0.1], [66, 0.13]], c.accent, 1.2) + flatE(g, cu, cv, 66, 0.13, '#5A3A22', 1);
        for (const [dx, dy, rot] of [[-6, -1, 20], [-3, -5, 60], [3, -5, 120], [6, -1, 160], [0, -2.4, 90]]) h += leaf(px + dx * s, py + dy * s, 4.4, rot + 180, dx % 2 ? '#6DB58A' : '#4F9A6A', s, 0.8);
        S.add(cu - 0.13, cv - 0.13, cu + 0.13, cv + 0.13, 59, 76, h);
      }
      {
        const cu = x + 0.38, cv = y + 0.38, [px, py] = at3(g, cu, cv, 101);
        let h = '';
        for (const [dx, len] of [[-4, 12], [0, 16], [4, 11]]) h += thinLine([[px + dx * 0.3 * s, py], [px + dx * 1.4 * s, py - len * s]], '#8A6A3A', 1.2 * s) + ell(px + dx * 1.4 * s, py - (len + 2) * s, 2 * s, 3 * s, '#E9C46A', s, 0.7);
        h += lathe(g, cu, cv, [[85, 0.07], [88, 0.11], [95, 0.11], [99, 0.05], [101, 0.065]], '#4FB3B0', 1.2) + frontArc(g, cu, cv, 91.4, 0.112, '#FFFDF7', 1.2) + flatE(g, cu, cv, 101, 0.065, '#3A8F8C', 0.9);
        S.add(cu - 0.11, cv - 0.11, cu + 0.11, cv + 0.11, 85, 120, h);
      }
      return S.out();
    },
  },
  dalampot: {
    label: 'Meja pot sirih gading',
    colors: { main: '#5FAF5A', accent: '#C66B3D' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.5, K = rk(g), wood = '#9C6B45', T = 40;
      const [fx, fy] = g.iso(cu, cv);
      S.add(x, y, x + 1, y + 1, 0, 0, shadowE(fx, fy, 0.3 * K, 0.15 * K));
      // dudukan kayu ramping: empat kaki merenggang, cincin tengah & papan bundar
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * 2 * Math.PI + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
        S.add(cu + Math.min(0.14 * ca, 0.27 * ca) - 0.03, cv + Math.min(0.14 * sa, 0.27 * sa) - 0.03, cu + Math.max(0.14 * ca, 0.27 * ca) + 0.03, cv + Math.max(0.14 * sa, 0.27 * sa) + 0.03, 0, T - 2, inkLine([at3(g, cu + 0.27 * ca, cv + 0.27 * sa, 0), at3(g, cu + 0.15 * ca, cv + 0.15 * sa, T - 2)], shade(wood, -0.16), 2.8, s));
      }
      S.add(cu - 0.2, cv - 0.2, cu + 0.2, cv + 0.2, 13, 15, flatE(g, cu, cv, 14, 0.2, shade(wood, -0.06), 1.2));
      S.add(cu - 0.22, cv - 0.22, cu + 0.22, cv + 0.22, T - 2, T, lathe(g, cu, cv, [[T - 2, 0.22], [T, 0.22]], shade(wood, -0.08), 1.3) + flatE(g, cu, cv, T, 0.22, shade(wood, 0.16), 1.3));
      // pot tanah liat & sirih gading: rumpun di atas, tiga sulur menjuntai
      {
        const [px, py] = at3(g, cu, cv, T + 14), vine = shade(c.main, -0.28), lf = (i: number) => (i % 2 ? shade(c.main, 0.12) : c.main);
        let back = '', front = '';
        // sulur belakang (di balik pot)
        const sulur = (sx: number, len: number, sway: number, n: number, i0: number) => {
          let o = `<path d="M${f1(px + sx * s)} ${f1(py + 1 * s)}Q${f1(px + (sx + sway) * s)} ${f1(py + len * 0.4 * s)} ${f1(px + (sx + sway * 0.4) * s)} ${f1(py + len * s)}" fill="none" stroke="${vine}" stroke-width="${f1(1.4 * s)}" stroke-linecap="round"/>`;
          for (let i = 1; i <= n; i++) { const t = i / n, lx = px + (sx + sway * (2 * t * (1 - t) * 1 + t * t * 0.4)) * s, ly = py + (1 + (len - 1) * (2 * t * (1 - t) * 0.4 + t * t)) * s; o += heartLeaf(lx + (i % 2 ? 3 : -3) * s, ly, 3.6 - t * 0.6, i % 2 ? -28 : 28, lf(i + i0), s); }
          return o;
        };
        back += sulur(-8, 30, -8, 4, 0);
        front += lathe(g, cu, cv, [[T, 0.11], [T + 2, 0.14], [T + 11, 0.18], [T + 14, 0.19]], c.accent, 1.4) + frontArc(g, cu, cv, T + 11, 0.181, shade(c.accent, -0.2), 1.1) + flatE(g, cu, cv, T + 14, 0.19, shade(c.accent, 0.12), 1.2) + flatE(g, cu, cv, T + 14.2, 0.15, '#5A3A22', 0);
        front += sulur(9, 36, 7, 5, 1) + sulur(1, 22, -3, 3, 0);
        // rumpun daun di atas pot
        for (const [dx, dy, rot, r] of [[-8, -4, -70, 4.4], [8, -5, 70, 4.4], [-4, -10, -30, 4.6], [5, -11, 35, 4.4], [0, -15, 0, 4.8], [-1, -5, 180, 4]]) front += heartLeaf(px + dx * s, py + dy * s, r, rot + 180, lf(Math.round(dx + dy)), s);
        S.add(cu - 0.19, cv - 0.19, cu + 0.19, cv + 0.19, T, T + 36, back + front);
      }
      return S.out();
    },
  },
  dalamsekat: {
    label: 'Sekat rotan lipat',
    colors: { main: '#D9B878', accent: '#7A4A2A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), H = 86, k = w / 2;
      const P3 = [[0.07, 0.64], [0.69, 0.36], [1.31, 0.64], [1.93, 0.36]].map(([a, b]) => [x + a * k, y + b]);
      for (let i = 0; i < 3; i++) {
        const a = P3[i], b = P3[i + 1], pt = (t: number, z: number) => at3(g, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, z);
        // bingkai kayu, dua bidang anyaman rotan (bawah kecil, atas besar) & palang
        let h = g.poly([pt(0, 2.4), pt(1, 2.4), pt(1, H), pt(0, H)], i % 2 ? shade(c.accent, -0.12) : c.accent, 1.5);
        for (const [z0, z1, run] of [[8, 27, 0.5], [32, H - 6, 1.1]]) {
          h += g.poly([pt(0.1, z0), pt(0.9, z0), pt(0.9, z1), pt(0.1, z1)], i % 2 ? shade(c.main, -0.08) : c.main, 1);
          h += `<path d="${hatch(pt, 0.1, 0.9, z0, z1, 6, run)}" stroke="${shade(c.main, -0.3)}" stroke-width="${f1(0.7 * s)}" fill="none"/>`;
        }
        // kaki kecil
        h += g.poly([pt(0.02, 0), pt(0.12, 0), pt(0.12, 2.4), pt(0.02, 2.4)], shade(c.accent, -0.3), 1) + g.poly([pt(0.88, 0), pt(0.98, 0), pt(0.98, 2.4), pt(0.88, 2.4)], shade(c.accent, -0.3), 1);
        S.add(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), 0, H, h);
      }
      // engsel kuningan di lipatan
      for (const i of [1, 2]) for (const z of [20, 66]) { const p = at3(g, P3[i][0], P3[i][1], z); S.add(P3[i][0] - 0.02, P3[i][1] - 0.02, P3[i][0] + 0.02, P3[i][1] + 0.02, z - 2, z + 2, `<rect x="${f1(p[0] - 1.4 * s)}" y="${f1(p[1] - 2.6 * s)}" width="${f1(2.8 * s)}" height="${f1(5.2 * s)}" rx="${f1(0.8 * s)}" fill="${BRASS}" stroke="${INK}" stroke-width="${f1(0.7 * s)}"/>`); }
      return S.out();
    },
  },
};

/* ================================================================== */
/* Dinding & lantai khusus ruangan                                      */
/* ================================================================== */

const { onWall, WALL_H } = WALL_KIT;
const WALL_KEYS = ['makanpiring', 'belajarkapur'];
const FLOOR_KEYS = ['makantegel', 'belajarparket'];
/** piring hias di rak dinding: [warna tepi, warna titik tengah] */
const PIRING: [string, string][] = [['#3F7FBF', '#3F7FBF'], ['#C8463D', '#E9B949'], ['#3F8A4E', '#C8463D'], ['#E9B949', '#3F7FBF']];
/** coretan kapur di dinding papan kapur, berulang tiap 4,4 petak: [u dalam ulangan, huruf, besar, warna, v] */
const CORET: [number, string[], number, string, number][] = [
  [0.25, ['A', 'B', 'C'], 1.9, '#FFFDF7', 40], [1.0, ['bintang'], 2.2, '#F7E3A1', 39], [1.5, ['1', '+', '2', '=', '3'], 1.7, '#BFE3F5', 42],
  [2.55, ['rumah'], 2.3, '#F7E3A1', 38], [3.1, ['hati'], 2, '#F7B2C4', 42], [3.55, ['segitiga', 'bulat'], 1.8, '#FFFDF7', 41],
];
const KARTU = ['#F7B2C4', '#F7E3A1', '#BFE3F5', '#B8E0B0', '#E2C9F2'];
const HURUF = ['A', 'B', 'C', '1', '2', '3'];

const wallPattern: WallPattern = (g, side, a, b, wall) => {
  if (!WALL_KEYS.includes(wall.key)) return '';
  const L = side === 'L', at0 = (u: number) => onWall(g, side, u), up = (p: number[], v: number) => [p[0], p[1] - v], k = Math.min(1, g.s), kk = 0.45 + 0.55 * k, WH = WALL_H;
  const P2 = (u: number, v: number) => up(at0(u), v);
  const quad = (u0: number, u1: number, v0: number, v1: number) => pathD([P2(u0, v0), P2(u1, v0), P2(u1, v1), P2(u0, v1)]);
  const lit = (col: string, t = 0.3) => (L ? col : shade(col, t));
  const uSteps = (step: number, off = 0) => { const out: number[] = []; for (let u = Math.ceil((a - off) / step - 0.001) * step + off; u < b - 0.001; u += step) if (u > a + 0.001) out.push(u); return out; };
  // titik bidang dinding: da px ke kanan layar dari u, db px di atas v (huruf tidak terbalik di dinding kiri)
  const dir = L ? -1 : 1, T = 32 * g.s, pl = (u: number, v: number) => (da: number, db: number) => P2(u + (dir * da) / T, v + db);
  let o = '';
  if (wall.key === 'makanpiring') {
    // lambri papan tegak berwarna aksen, lis putih di atasnya
    const pan = lit(wall.accent, 0.24);
    o += `<path d="${quad(a, b, 24, 66)}" fill="${pan}"/>`;
    let ln = '';
    for (const u of uSteps(0.25)) ln += seg(P2(u, 24), P2(u, 64));
    o += `<path d="${ln}" stroke="${lit(shade(wall.accent, -0.2), 0.24)}" stroke-width="${f1(1.1 * k)}"/>`;
    o += `<path d="${quad(a, b, 64, 70)}" fill="${lit('#FFFDF7', 0)}" stroke="${INK}" stroke-width="1" stroke-opacity=".45"/>`;
    // belah ketupat kecil berselang di dinding atas
    let dia = '', row = 0;
    for (const v of [83, 100, 117]) {
      for (const u of uSteps(0.5, row % 2 ? 0.25 : 0)) { const m = pl(u, v), r = 2.6 * kk; dia += pathD([m(-r, 0), m(0, r * 1.2), m(r, 0), m(0, -r * 1.2)]); }
      row++;
    }
    o += `<path d="${dia}" fill="${lit(wall.accent, 0.3)}" opacity=".55"/>`;
    // rak piring kayu di dekat plafon (di atas jendela & lukisan, jadi tidak pernah terpotong) & piring hias berdiri
    const vs = 135.6, r = 6.3 * kk, hwU = (r * 0.9) / T;
    o += `<path d="${quad(a, b, vs - 3, vs)}" fill="${lit('#B98552', 0.2)}" stroke="${INK}" stroke-width="1" stroke-opacity=".6"/>`;
    const rims = PIRING.map(() => ''), dots = PIRING.map(() => '');
    let mids = '';
    const ring = (m: (da: number, db: number) => Pt, rr: number) => { const pts: Pt[] = []; for (let i = 0; i < 14; i++) { const t = (i / 14) * 2 * Math.PI; pts.push(m(Math.cos(t) * rr * 0.88, Math.sin(t) * rr)); } return pathD(pts); };
    for (const u of uSteps(0.6, 0.3)) {
      if (u - hwU < a + 0.02 || u + hwU > b - 0.02) continue;
      const n = ((Math.round((u - 0.3) / 0.6) % PIRING.length) + PIRING.length) % PIRING.length, m = pl(u, vs + r + 0.3);
      rims[n] += ring(m, r);
      mids += ring(m, r * 0.64);
      dots[n] += ring(m, r * 0.24);
    }
    o += rims.map((d2, n) => (d2 ? `<path d="${d2}" fill="${lit(PIRING[n][0], 0.1)}" stroke="${INK}" stroke-width="1" stroke-opacity=".7"/>` : '')).join('');
    if (mids) o += `<path d="${mids}" fill="#FFFDF7"/>`;
    o += dots.map((d2, n) => (d2 ? `<path d="${d2}" fill="${lit(PIRING[n][1], 0.1)}"/>` : '')).join('');
  } else {
    // papan kapur hijau di bagian bawah dinding, berbingkai kayu, penuh coretan kapur
    o += `<path d="${quad(a, b, 26, 64)}" fill="${lit(wall.accent, 0.12)}"/>`;
    o += `<path d="${quad(a, b, 64, 69)}" fill="${lit('#C9A35A', 0.2)}" stroke="${INK}" stroke-width="1" stroke-opacity=".55"/>`;
    const span = 4.4;
    for (let base = Math.floor(a / span) * span; base < b; base += span)
      for (const [du, text, sc, col, v] of CORET) {
        const u = base + du, len = text.reduce((n, ch) => n + (ch.length > 1 ? 7 : 5.6), 0) * sc * kk;
        if (g.s < 0.5 || u < a + 0.06 || u + len / T > b - 0.06) continue;
        // di dinding kiri u membesar ke kiri-layar: tulisan mulai dari ujung u + panjang, berjalan ke kanan-layar
        const m = pl(u, v), mm = L ? (da: number, db: number) => m(da - len, db) : m;
        o += `<path d="${chalk(mm, text, 0, 0, sc * kk)}" fill="none" stroke="${col}" stroke-width="${f1(1.3 * kk)}" stroke-linecap="round" stroke-linejoin="round" opacity=".92"/>`;
      }
    // bintang kecil berselang di dinding atas
    let st = '', row = 0;
    for (const v of [83, 100, 117]) {
      for (const u of uSteps(0.62, row % 2 ? 0.31 : 0)) { const m = pl(u, v), r = 2.9 * kk; st += pathD([m(0, r), m(r * 0.3, r * 0.3), m(r, 0), m(r * 0.3, -r * 0.3), m(0, -r), m(-r * 0.3, -r * 0.3), m(-r, 0), m(-r * 0.3, r * 0.3)]); }
      row++;
    }
    o += `<path d="${st}" fill="${lit('#F2C94C', 0.2)}" opacity=".75"/>`;
    // kartu huruf & angka kecil bergantung di tali dekat plafon (di atas jendela & lukisan, jadi tidak pernah terpotong)
    const vt = 148, cw = 5 * kk, ch = 11.6 * kk, hwU = (cw + 1) / T;
    o += `<path d="${seg(P2(a, vt), P2(b, vt))}" stroke="${INK}" stroke-width="1" stroke-opacity=".55"/>`;
    const cards = KARTU.map(() => '');
    let glyphs = '';
    for (const u of uSteps(0.44, 0.22)) {
      if (u - hwU < a + 0.02 || u + hwU > b - 0.02) continue;
      const n = ((Math.round((u - 0.22) / 0.44) % 30) + 30) % 30, m = pl(u, vt - 1 - ch);
      cards[n % KARTU.length] += pathD([m(-cw, 0), m(cw, 0), m(cw, ch), m(-cw, ch)]);
      // di dinding kiri u membesar ke kiri-layar: urutan dibalik supaya terbaca A B C 1 2 3 dari kiri ke kanan
      if (g.s >= 0.5) glyphs += chalk(m, [HURUF[(L ? 30 - n : n) % HURUF.length]], -2.5 * kk, 2.2 * kk, 1.25 * kk);
    }
    o += cards.map((d2, n) => (d2 ? `<path d="${d2}" fill="${lit(KARTU[n], 0.1)}" stroke="${INK}" stroke-width=".9" stroke-opacity=".65"/>` : '')).join('');
    if (glyphs) o += `<path d="${glyphs}" fill="none" stroke="${INK}" stroke-width="${f1(1.1 * kk)}" stroke-linecap="round" stroke-linejoin="round" stroke-opacity=".8"/>`;
  }
  return o;
};

const floorPattern: FloorPattern = (g, floor, i, j, edit) => {
  if (!FLOOR_KEYS.includes(floor.key)) return '';
  const s = g.s, q = (u: number, v: number) => g.iso(i + u, j + v), pe = ' pointer-events="none"', sw = f1(Math.min(1, s));
  const tile = P([q(0, 0), q(1, 0), q(1, 1), q(0, 1)]);
  if (floor.key === 'makantegel') {
    // tegel terakota 2×2 per petak, kotak kecil krem di tiap pertemuan nat (pola segi delapan & kotak)
    let o = `<polygon points="${tile}" fill="${(i + j) % 2 ? floor.main : shade(floor.main, -0.05)}" stroke="${shade(floor.main, -0.26)}" stroke-width="1"${pe}/>`;
    o += `<path d="${seg(q(0.5, 0), q(0.5, 1))}${seg(q(0, 0.5), q(1, 0.5))}" stroke="${shade(floor.main, -0.2)}" stroke-width="${sw}"${pe}/>`;
    // kotak di tepi & sudut petak dipotong di batas petak (menyatu dengan petak tetangga)
    const r = 0.085, cl = (v: number) => Math.max(0, Math.min(1, v));
    let dots = '';
    for (const cu of [0, 0.5, 1]) for (const cv of [0, 0.5, 1]) dots += pathD([q(cl(cu - r), cl(cv - r)), q(cl(cu + r), cl(cv - r)), q(cl(cu + r), cl(cv + r)), q(cl(cu - r), cl(cv + r))]);
    return o + `<path d="${dots}" fill="${floor.accent}" stroke="${shade(floor.main, -0.3)}" stroke-width="${f1(0.7 * Math.min(1, s))}" stroke-linejoin="round"${pe}/>`;
  }
  // parket sirip ikan: empat lajur per petak, bilah miring bergantian arah, selang-seling terang & gelap
  let o = `<polygon points="${tile}" fill="${floor.main}" stroke="${shade(floor.main, -0.2)}" stroke-width="1"${pe}/>`;
  let dark = '', ln = '';
  for (let cI = 0; cI < 4; cI++) {
    const u0 = cI / 4, u1 = u0 + 0.25, upw = (cI + i * 4) % 2 === 0;
    if (cI) ln += seg(q(u0, 0), q(u0, 1));
    for (let n = 0; n < 4; n++) {
      const v = n / 4, va = upw ? v : v + 0.25, vb = upw ? v + 0.25 : v;
      ln += seg(q(u0, va), q(u1, vb));
      // bilah ke-0 & ke-2 digelapkan (bilah ke-3 menyambung ke petak tetangga: dibiarkan terang)
      if (n % 2 === 0 && n < 3) dark += upw ? pathD([q(u0, v), q(u1, v + 0.25), q(u1, v + 0.5), q(u0, v + 0.25)]) : pathD([q(u0, v + 0.25), q(u1, v), q(u1, v + 0.25), q(u0, v + 0.5)]);
    }
  }
  o += `<path d="${dark}" fill="${floor.accent}" fill-opacity=".34"${pe}/>`;
  return edit ? o : o + `<path d="${ln}" stroke="${shade(floor.accent, -0.12)}" stroke-width="${f1(0.8 * Math.min(1, s))}" fill="none"${pe}/>`;
};

registerSurfaces(
  {
    makanpiring: { label: 'Lambri hijau & rak piring hias', colors: { main: '#F6E7C9', accent: '#7FA98A' } },
    belajarkapur: { label: 'Papan kapur & kartu huruf', colors: { main: '#DCE9EE', accent: '#2F6B4F' } },
  },
  {
    makantegel: { label: 'Tegel terakota belah ketupat', colors: { main: '#D98E5F', accent: '#F4E3C3' } },
    belajarparket: { label: 'Parket sirip ikan', colors: { main: '#D2A56E', accent: '#A87644' } },
  },
  wallPattern,
  floorPattern,
);

registerArt({}, { ...MAKAN, ...BELAJAR, ...UMUM });

/* Ikon ruangan di Toko Bangunan: dinding, lantai & mebel utamanya di ruang mini */
registerRoomLooks({
  ruangmakan: { label: 'Ruang Makan', colors: { main: '#F6E7C9', accent: '#D98E5F' }, wall: 'makanpiring', floor: 'makantegel', furn: { key: 'makanmeja', w: 2, d: 2 } },
  ruangbelajar: { label: 'Ruang Belajar', colors: { main: '#DCE9EE', accent: '#D2A56E' }, wall: 'belajarkapur', floor: 'belajarparket', furn: { key: 'belajarrak', w: 2, d: 1 } },
});

/** mebel khas ruangan (bonus saat ruangan dibeli; tidak dijual) */
const KHAS = ['makantumpeng', 'belajarlipat'];
/** bentuk gambar paket konten 29 per kelompok (untuk uji & galeri) */
export const RUMAH_DALAM_ART = {
  makan: Object.keys(MAKAN).filter((k) => !KHAS.includes(k)),
  belajar: Object.keys(BELAJAR).filter((k) => !KHAS.includes(k)),
  umum: Object.keys(UMUM),
  khas: KHAS,
  wallpaper: WALL_KEYS,
  floor: FLOOR_KEYS,
  room: ['ruangmakan', 'ruangbelajar'],
};
