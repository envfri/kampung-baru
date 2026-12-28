// Gambar paket konten 30 "Rumah Hobi": Ruang Olahraga & Garasi Bengkel (dua ruangan koin Toko Bangunan) beserta mebel
// koinnya. Semua orisinal: garis INK, isian datar, warna bisa diganti dari admin. Tanpa merek & tanpa tulisan.
// - Ruang Olahraga (Mebel Jati): sepeda statis pro, rak barbel, bangku angkat beban, samsak berdiri, matras yoga,
//   trampolin mini, bola gym, pojok minum, podium juara; mebel khasnya loker atlet.
// - Garasi & Bengkel (Toko Bangunan): sepeda onthel, skuter klasik (bentuk umum, bukan merek apa pun), meja kerja
//   bengkel, lemari perkakas, tumpukan ban, rak helm, kompresor angin, jeriken & kaleng cat, drum oli; mebel khasnya
//   kerucut & palang parkir.
// - Hobi (cocok di ruangan mana pun): rak papan luncur, rak layang-layang, rak joran pancing, bangku kotak perkakas,
//   tumpukan peti kayu.
// - Dinding & lantai khusus kedua ruangan: cermin sanggar & lantai karet; papan perkakas & lantai semen bengkel.
//
// 4 arah: mebel memakai "scene" (SCENE_KIT, art-toko3.ts) jadi urutan tumpuk benar dari depan maupun belakang. Bagian
// yang punya sisi dekat / jauh (roda, piringan barbel, tutup tabung) memilih sisinya lewat near() / far(); hiasan yang
// hanya ada di sisi depan (laci, pintu loker, perkakas tergantung) dicek dengan g.back.
import {
  INK, P, shade, registerArt, registerSurfaces, registerRoomLooks, WALL_KIT, C3, f1, at3, rk, inkLine, thinLine, prism, lathe, flatE, frontArc, onY, onX, discPts, hull, shadowE,
  type IsoCtx, type FurnDef, type WallPattern, type FloorPattern,
} from './art';
import { SCENE_KIT } from './art-toko3';

const { scene, rect } = SCENE_KIT;
type Pt = number[];
type V3 = [number, number, number];

const f2 = (v: number) => Math.round(v * 100) / 100;
const METAL = '#C3CAD4';
const STEEL = '#8E99A8';
const RUBBER = '#3B3F55';
const DARK = '#2F3345';
const KAYU = '#B98552';

/* ------------------------------------------------------------------ */
/* Bantuan kecil                                                         */
/* ------------------------------------------------------------------ */

const seg = (a: Pt, b: Pt) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`;
const pathD = (pts: Pt[], close = true) => `M${P(pts).replace(/ /g, 'L')}${close ? 'Z' : ''}`;
const ellD = (cx: number, cy: number, rx: number, ry: number) => `M${f1(cx - rx)} ${f1(cy)}a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(2 * rx)} 0a${f1(rx)} ${f1(ry)} 0 1 0 ${f1(-2 * rx)} 0Z`;
const rnd = (t: number) => { const v = Math.sin(t * 12.9898) * 43758.5453; return v - Math.floor(v); };
const dot = (p: Pt, r: number, fill: string, s: number, sw = 1, extra = '') =>
  `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(r * s)}" fill="${fill}"${sw ? ` stroke="${INK}" stroke-width="${f1(sw * s)}"` : ''}${extra}/>`;
/** <g> di titik layar p dengan skala k (gambar "papan" yang selalu menghadap kamera; px lokal, y ke bawah) */
const atP = (p: Pt, k: number, inner: string) => `<g transform="translate(${f1(p[0])} ${f1(p[1])}) scale(${f2(k)})">${inner}</g>`;

/** dari dua nilai koordinat (u atau v): yang lebih dekat / lebih jauh dari kamera (tampak belakang: terbalik) */
const near = (g: IsoCtx, a: number, b: number) => (g.back ? Math.min(a, b) : Math.max(a, b));
const far = (g: IsoCtx, a: number, b: number) => (g.back ? Math.max(a, b) : Math.min(a, b));

/**
 * Sisi tegak alas segi-banyak yang menghadap kamera (logika sama dengan prism): fungsi titik (t sepanjang sisi, z) &
 * titik ujung alasnya, untuk corak di sisi itu (bilah peti, garis laci, angka podium).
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
/** sisi itu memanjang sepanjang u (sisi "panjang" mebel 2×1) */
const alongU = (side: { a: number[]; b: number[] }) => Math.abs(side.a[1] - side.b[1]) < 1e-6;

/** cakram di bidang tegak: poros 'u' → bidang x = c[0]; poros 'v' → bidang y = c[1]. c = (u, v, z) pusat, r px. */
const disc = (g: IsoCtx, axis: 'u' | 'v', c: V3, r: number, n = 20): Pt[] =>
  discPts(axis === 'u' ? onX(g, c[0], c[1], c[2]) : onY(g, c[1], c[0], c[2]), 0, 0, r, r, n);
/**
 * Tabung rebah sepanjang sumbu u atau v, dari pusat ujung a ke pusat ujung b (jari-jari r px): selimut lalu tutup
 * ujung yang lebih dekat kamera (dipilih dari letaknya di layar, jadi benar juga dari belakang).
 */
function hcyl(g: IsoCtx, axis: 'u' | 'v', a: V3, b: V3, r: number, body: string, cap: string, sw = 1.3, n = 20) {
  const da = disc(g, axis, a, r, n), db = disc(g, axis, b, r, n);
  const frontA = at3(g, a[0], a[1], a[2])[1] >= at3(g, b[0], b[1], b[2])[1];
  return g.poly(hull([...da, ...db]), body, sw) + g.poly(frontA ? da : db, cap, sw);
}
/** separuh gelang tabung rebah yang menghadap kamera (untuk gelang las, pita) */
function ringArc(g: IsoCtx, axis: 'u' | 'v', c: V3, r: number): Pt[] {
  const m = axis === 'u' ? onX(g, c[0], c[1], c[2]) : onY(g, c[1], c[0], c[2]), k = g.back ? -1 : 1, pts: Pt[] = [];
  for (let i = 0; i <= 12; i++) { const a = ((g.back ? 45 : -45) + i * 15) * (Math.PI / 180); if (k * Math.cos(a) + Math.sin(a) > -0.01) pts.push(m(r * Math.cos(a), r * Math.sin(a))); }
  return pts;
}
/**
 * Profil cembung (u, z) di bidang tegak sepanjang u, ditebalkan dari v0 ke v1 (badan skuter, sadel, spatbor):
 * selimut (kulit atas) lalu sisi yang dekat kamera.
 */
function extrude(g: IsoCtx, x: number, y: number, prof: number[][], v0: number, v1: number, top: string, side: string, sw = 1.4) {
  const vn = near(g, v0, v1), vf = far(g, v0, v1);
  const N = prof.map(([u, z]) => at3(g, x + u, y + vn, z)), F = prof.map(([u, z]) => at3(g, x + u, y + vf, z));
  return g.poly(hull([...N, ...F]), top, sw) + g.poly(N, side, sw);
}
/** busur profil (u, z): pusat (cu petak, cz px), jari-jari r px, sudut a0..a1 derajat */
const arcUZ = (cu: number, cz: number, r: number, a0: number, a1: number, n = 10): number[][] =>
  Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cu + (r * Math.cos(a)) / 32, cz + r * Math.sin(a)]; });
/** roda berjari-jari (sepeda) di bidang y = c[1]: ban cincin tembus pandang, jari-jari tipis, as */
function spokeWheel(g: IsoCtx, c: V3, r: number, tyre: string, rim: string) {
  const s = g.s, m = onY(g, c[1], c[0], c[2]), ri = r - 2.4;
  let sp = '';
  for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI + 0.2; sp += seg(m(ri * Math.cos(a), ri * Math.sin(a)), m(-ri * Math.cos(a), -ri * Math.sin(a))); }
  return `<path d="${sp}" stroke="${rim}" stroke-width="${f1(0.8 * s)}"/>`
    + `<path d="${pathD(discPts(m, 0, 0, r, r, 28))}${pathD(discPts(m, 0, 0, ri, ri, 28))}" fill="${tyre}" fill-rule="evenodd" stroke="${INK}" stroke-width="${f1(1.1 * s)}" stroke-linejoin="round"/>`
    + g.poly(discPts(m, 0, 0, 2.2, 2.2, 10), rim, 0.9);
}
/** persegi bersudut bulat di lantai (titik petak) */
function roundRect(u0: number, v0: number, u1: number, v1: number, r: number, n = 4): number[][] {
  const out: number[][] = [];
  for (const [cu, cv, a0] of [[u1 - r, v0 + r, -90], [u1 - r, v1 - r, 0], [u0 + r, v1 - r, 90], [u0 + r, v0 + r, 180]])
    for (let k = 0; k <= n; k++) { const a = ((a0 + (90 * k) / n) * Math.PI) / 180; out.push([cu + r * Math.cos(a), cv + r * Math.sin(a)]); }
  return out;
}
/** piala emas kecil (px lokal: alas di 0,0) */
const pialaLocal = (gold: string) =>
  `<path d="M-6.4 -13.5q-4.4 .4 -3.6 4.2q.8 3 4.6 2.8M6.4 -13.5q4.4 .4 3.6 4.2q-.8 3 -4.6 2.8" fill="none" stroke="${INK}" stroke-width="3"/><path d="M-6.4 -13.5q-4.4 .4 -3.6 4.2q.8 3 4.6 2.8M6.4 -13.5q4.4 .4 3.6 4.2q-.8 3 -4.6 2.8" fill="none" stroke="${gold}" stroke-width="1.4"/>`
  + `<rect x="-5" y="-2.8" width="10" height="2.8" rx=".8" fill="#7A4A2A" stroke="${INK}" stroke-width="1.2"/><rect x="-1.4" y="-6.6" width="2.8" height="4" fill="${shade(gold, -0.15)}" stroke="${INK}" stroke-width="1.1"/>`
  + `<path d="M-6.6 -16H6.6Q6.4 -7.6 0 -6.4Q-6.4 -7.6 -6.6 -16Z" fill="${gold}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M-3.8 -14q.2 3.6 1.8 5" fill="none" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" opacity=".75"/>`;

/* ------------------------------------------------------------------ */
/* Ruang Olahraga                                                       */
/* ------------------------------------------------------------------ */

/** tinggi dudukan yang dipakai pose duduk (ACTIVITY_ANIMS.duduk.lift): podium tengah, trampolin, tumpukan ban, bangku */
const SEAT = 14;

const OLAHRAGA: Record<string, FurnDef> = {
  sepedapro: {
    label: 'Sepeda statis pro',
    colors: { main: '#E0583F', accent: '#3B3F55' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const dk = C3(c.accent), V = 0.5;
      // kaki penyeimbang & balok bawah
      for (const u of [0.06, 0.86]) S.box(x + u, y + 0.2, 0, 0.08, 0.6, 4, dk, '', 1.3);
      S.box(x + 0.14, y + 0.45, 0, 0.72, 0.1, 5, dk, '', 1.3);
      // rangka, tiang sadel & tiang setang, lalu rumah roda gila (tabung pipih, poros sepanjang v)
      {
        const cu = 0.62, cz = 17, R = 11;
        let h = inkLine([A(0.36, V, 5), A(0.31, V, 30)], METAL, 2.4, s) + inkLine([A(0.8, V, 5), A(0.84, V, 45)], METAL, 2.4, s);
        h += inkLine([A(0.33, V, 21), A(0.5, V, 13), A(0.82, V, 27)], c.main, 3.2, s);
        h += hcyl(g, 'v', [x + cu, y + 0.42, cz], [x + cu, y + 0.58, cz], R, shade(c.main, -0.2), c.main, 1.4, 24);
        const m = onY(g, y + near(g, 0.42, 0.58), x + cu, cz);
        h += g.poly(discPts(m, 0, 0, R - 3.2, R - 3.2, 22), shade(c.main, 0.24), 1);
        let vent = '';
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.3; vent += seg(m(3.6 * Math.cos(a), 3.6 * Math.sin(a)), m(6 * Math.cos(a), 6 * Math.sin(a))); }
        h += `<path d="${vent}" stroke="${shade(c.main, -0.32)}" stroke-width="${f1(1.4 * s)}" stroke-linecap="round"/>` + g.poly(discPts(m, 0, 0, 2.4, 2.4, 10), c.accent, 0.9);
        S.add(x + 0.27, y + 0.42, x + 0.97, y + 0.58, 5, 29, h);
      }
      // engkol & pedal di dua sisi (satu di atas, satu di bawah)
      for (const [v0, va, z, du] of [[0.3, 0.4, 19, 0.07], [0.6, 0.6, 6, -0.07]]) {
        const arm = inkLine([A(0.5, va, 13), A(0.5 + du, va, z + 1.5)], METAL, 1.8, s);
        S.add(x + 0.38, y + v0, x + 0.62, y + v0 + 0.1, 5, 24, arm + prism(g, rect(x + 0.5 + du - 0.06, y + v0, 0.12, 0.1), z, 3, C3(DARK), 1));
      }
      // sadel
      S.add(x + 0.17, y + 0.39, x + 0.45, y + 0.61, 30, 34, prism(g, [[x + 0.17, y + 0.39], [x + 0.36, y + 0.39], [x + 0.45, y + 0.46], [x + 0.45, y + 0.54], [x + 0.36, y + 0.61], [x + 0.17, y + 0.61]], 30, 4, C3(DARK), 1.3));
      // setang (pegangan mengarah ke sadel)
      S.add(x + 0.7, y + 0.28, x + 0.86, y + 0.72, 40, 45.5, inkLine([A(0.71, 0.3, 45), A(0.84, 0.3, 41), A(0.84, 0.7, 41), A(0.71, 0.7, 45)], DARK, 2.6, s));
      // panel layar di puncak tiang
      {
        const scr = g.poly([A(0.8, 0.44, 52.2), A(0.91, 0.44, 52.2), A(0.91, 0.56, 52.2), A(0.8, 0.56, 52.2)], '#A8E6CF', 0.8);
        S.box(x + 0.77, y + 0.41, 46, 0.17, 0.18, 6, dk, scr + `<g class="kb-kelip">${dot(A(0.855, 0.5, 52.4), 1.3, '#E0583F', s, 0)}</g>`, 1.2);
      }
      return S.out();
    },
  },
  rakbarbel: {
    label: 'Rak barbel',
    colors: { main: '#4A5068', accent: '#E0583F' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // dua kaki berbentuk A dengan palang tiap tingkat
      for (const u of [0.1, 0.9]) {
        const h = inkLine([A(u, 0.9, 0), A(u, 0.36, 38), A(u, 0.1, 0)], c.main, 2.8, s) + inkLine([A(u, 0.15, 8), A(u, 0.78, 8)], c.main, 2, s) + inkLine([A(u, 0.27, 26), A(u, 0.52, 26)], c.main, 2, s);
        S.add(x + u - 0.02, y + 0.1, x + u + 0.02, y + 0.9, 0, 38, h);
      }
      // rel tiap tingkat (bawah di depan, atas mundur)
      const rails = (v0: number, v1: number, z: number, zb: number) =>
        S.add(x + 0.12, y + v0, x + 0.88, y + v1, zb, zb + 2, inkLine([A(0.1, v0, z), A(0.9, v0, z)], STEEL, 1.8, s) + inkLine([A(0.1, v1, z), A(0.9, v1, z)], STEEL, 1.8, s));
      rails(0.5, 0.76, 8, 0);
      rails(0.29, 0.5, 26, 17);
      // barbel: dua pemberat (tabung rebah) & gagang; poros sepanjang v
      const bell = (cu: number, vc: number, z: number, r: number, half: number, wt: number, col: string) => {
        const vf = far(g, vc - half, vc + half), vn = near(g, vc - half, vc + half), dir = vn > vf ? 1 : -1;
        const W = (v: number) => hcyl(g, 'v', [x + cu, y + v, z], [x + cu, y + v + dir * wt, z], r, shade(col, -0.2), col, 1.2, 16);
        const h = W(vf) + inkLine([A(cu, vf + dir * wt, z), A(cu, vn - dir * wt, z)], METAL, 1.6, s) + W(vn - dir * wt);
        S.add(x + cu - r / 32, y + vc - half, x + cu + r / 32, y + vc + half, z - r, z + r, h);
      };
      bell(0.32, 0.63, 9.8, 5.6, 0.27, 0.12, c.accent);
      bell(0.68, 0.63, 9.8, 5.6, 0.27, 0.12, '#3F7FBF');
      [0.27, 0.5, 0.73].forEach((cu, i) => bell(cu, 0.39, 27.4, 3.7, 0.25, 0.1, ['#F2C14E', '#6BCB77', '#9A6FC0'][i]));
      return S.out();
    },
  },
  bangkuangkat: {
    label: 'Bangku angkat beban',
    colors: { main: '#3F6FBF', accent: '#E0583F' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), mt = C3(STEEL), BU = 0.42, BZ = 42;
      // tiang penyangga barbel + palang lantai
      S.box(x + 0.27, y + 0.14, 0, 0.1, 0.72, 3, mt, '', 1.2);
      for (const v of [0.18, 0.76]) S.box(x + 0.29, y + v, 3, 0.07, 0.06, 43, mt, inkLine([A(0.36, v + 0.03, 39.5), A(0.45, v + 0.03, 39.5), A(0.45, v + 0.03, 43)], STEEL, 1.5, s), 1.2);
      // bangku: kaki & alas empuk (tinggi dudukan = SEAT + 2)
      for (const u of [0.62, w - 0.32]) { S.box(x + u, y + 0.3, 0, 0.07, 0.4, 3, mt, '', 1.1); S.box(x + u, y + 0.46, 3, 0.07, 0.08, 9, mt, '', 1.1); }
      {
        const u0 = 0.5, u1 = w - 0.18, Z = SEAT + 2.1;
        const band = g.poly([A(u0 + 0.08, 0.36, Z), A(u0 + 0.28, 0.36, Z), A(u0 + 0.28, 0.64, Z), A(u0 + 0.08, 0.64, Z)], shade(c.main, 0.3), 0.9);
        S.box(x + u0, y + 0.36, 12, u1 - u0, 0.28, SEAT - 10, C3(c.main), band, 1.4);
      }
      // barbel: piringan di kedua ujung, batang di atas kait
      const plates = (v0: number, v1: number) => {
        const vo = v0 < 0.5 ? v0 : v1, dir = v0 < 0.5 ? 1 : -1; // vo = ujung luar
        const big = (): string => hcyl(g, 'v', [x + BU, y + vo + dir * 0.05, BZ], [x + BU, y + vo + dir * 0.11, BZ], 11, shade(c.accent, -0.2), c.accent, 1.3, 24);
        const small = (): string => hcyl(g, 'v', [x + BU, y + vo, BZ], [x + BU, y + vo + dir * 0.05, BZ], 7.4, shade('#F2C14E', -0.2), '#F2C14E', 1.2, 20);
        // yang lebih jauh dari kamera digambar dulu
        const outerFar = far(g, vo, vo + dir * 0.11) === vo;
        const hub = dot(A(BU, near(g, vo, vo + dir * 0.11), BZ), 2, METAL, s, 0.9);
        S.add(x + BU - 0.35, y + v0, x + BU + 0.35, y + v1, BZ - 11, BZ + 11, (outerFar ? small() + big() : big() + small()) + hub);
      };
      plates(0.04, 0.15);
      S.add(x + 0.38, y + 0.15, x + 0.46, y + 0.85, BZ - 1, BZ + 1, inkLine([A(BU, 0.15, BZ), A(BU, 0.85, BZ)], METAL, 1.8, s));
      plates(0.85, 0.96);
      return S.out();
    },
  },
  samsak: {
    label: 'Samsak berdiri',
    colors: { main: '#D9453C', accent: '#FFFDF7' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, p = g.iso(cu, cv), K = rk(g);
      let o = shadowE(p[0], p[1] + 1 * s, 0.38 * K, 0.19 * K);
      // alas berat & leher pegas
      o += lathe(g, cu, cv, [[0, 0.33], [3, 0.34], [9, 0.3], [11, 0.19]], RUBBER, 1.5) + flatE(g, cu, cv, 11, 0.19, shade(RUBBER, 0.16), 1.1);
      o += lathe(g, cu, cv, [[11, 0.065], [23, 0.065]], METAL, 1.2);
      for (const z of [14, 17, 20]) o += frontArc(g, cu, cv, z, 0.065, shade(METAL, -0.35), 1);
      // samsak: badan, dua pita, sasaran bulat, kilau
      o += lathe(g, cu, cv, [[22, 0.14], [26, 0.2], [70, 0.22], [77, 0.19]], c.main, 1.6);
      for (const z of [33, 65]) o += frontArc(g, cu, cv, z, 0.213, INK, 4.6) + frontArc(g, cu, cv, z, 0.213, c.accent, 2.8);
      const t = [p[0], p[1] + 0.105 * K - 49 * s];
      o += `<ellipse cx="${f1(t[0])}" cy="${f1(t[1])}" rx="${f1(6.4 * s)}" ry="${f1(7 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(1.2 * s)}"/><ellipse cx="${f1(t[0])}" cy="${f1(t[1])}" rx="${f1(3 * s)}" ry="${f1(3.3 * s)}" fill="${c.main}"/>`;
      o += thinLine([[p[0] - 0.15 * K, p[1] - 37 * s], [p[0] - 0.155 * K, p[1] - 60 * s]], '#FFFFFF', 2.2 * s, ' opacity=".4"');
      return o + flatE(g, cu, cv, 77, 0.19, shade(c.main, 0.2), 1.4) + flatE(g, cu, cv, 77.5, 0.06, shade(c.main, -0.25), 1);
    },
  },
  matrasyoga: {
    label: 'Matras yoga',
    colors: { main: '#9A7FD1', accent: '#F4EBD8' },
    draw(g, x, y, w, d, c) {
      const s = g.s, q = (a: number, b: number, z = 0) => at3(g, x + a, y + b, z), u0 = 0.08, u1 = w - 0.34, v0 = 0.2, v1 = d - 0.2;
      // matras terbentang (ujungnya menyambung ke gulungan)
      let o = g.poly(roundRect(u0, v0, u1 + 0.1, v1, 0.07).map(([a, b]) => q(a, b)), c.main, 1.5);
      o += `<polygon points="${P(roundRect(u0 + 0.07, v0 + 0.07, u1 - 0.02, v1 - 0.07, 0.04).map(([a, b]) => q(a, b)))}" fill="none" stroke="${c.accent}" stroke-width="${f1(1.2 * s)}" stroke-linejoin="round" opacity=".85"/>`;
      // teratai di tengah: lima kelopak rebah
      const mu = (u0 + u1) / 2, mv = d / 2;
      let pet = '';
      for (const a of [-70, -35, 0, 35, 70]) {
        const r = (a * Math.PI) / 180, ca = Math.sin(r), sa = -Math.cos(r), L = a === 0 ? 0.2 : Math.abs(a) < 40 ? 0.18 : 0.14, W2 = 0.045;
        const tip = q(mu + ca * L, mv + 0.08 + sa * L), base = q(mu, mv + 0.08), m1 = q(mu + ca * L * 0.5 - sa * W2, mv + 0.08 + sa * L * 0.5 + ca * W2), m2 = q(mu + ca * L * 0.5 + sa * W2, mv + 0.08 + sa * L * 0.5 - ca * W2);
        pet += `M${f1(base[0])} ${f1(base[1])}Q${f1(m1[0])} ${f1(m1[1])} ${f1(tip[0])} ${f1(tip[1])}Q${f1(m2[0])} ${f1(m2[1])} ${f1(base[0])} ${f1(base[1])}Z`;
      }
      o += `<path d="${pet}" fill="${c.accent}" opacity=".9"/>`;
      // ujung yang masih tergulung + tali pengikat
      const ru = w - 0.2, R = 4.6;
      o += hcyl(g, 'v', [x + ru, y + v0, R], [x + ru, y + v1, R], R, shade(c.main, -0.12), shade(c.main, 0.12), 1.4, 18);
      const m = onY(g, y + near(g, v0, v1), x + ru, R);
      o += thinLine([m(2.6, 0.4), m(1.2, 2.2), m(-1.4, 1.6), m(-2, -0.8), m(-0.2, -2.2), m(1.6, -1.2)], shade(c.main, -0.35), 0.9 * s);
      for (const v of [v0 + 0.14, v1 - 0.14]) o += thinLine(ringArc(g, 'v', [x + ru, y + v, R], R + 0.3), c.accent, 1.8 * s);
      return o;
    },
  },
  trampolin: {
    label: 'Trampolin mini',
    colors: { main: '#3F8FD8', accent: '#F2C14E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.5, cv = y + 0.55, R = 0.4, p = g.iso(cu, cv), K = rk(g);
      // kaki
      let legs = shadowE(p[0], p[1], R * K * 0.96, R * K * 0.48);
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + 0.52; legs += inkLine([at3(g, cu + Math.cos(a) * 0.34, cv + Math.sin(a) * 0.34, SEAT - 4), at3(g, cu + Math.cos(a) * 0.37, cv + Math.sin(a) * 0.37, 0)], STEEL, 1.8, s); }
      S.add(cu - R, cv - R, cu + R, cv + R, 0, SEAT - 4, legs);
      // pegangan di belakang (busa kuning di palangnya)
      {
        const hv = cv - 0.37, a0 = at3(g, cu - 0.25, hv, SEAT - 2), a1 = at3(g, cu - 0.25, hv, 47), b1 = at3(g, cu + 0.25, hv, 47), b0 = at3(g, cu + 0.25, hv, SEAT - 2);
        S.add(cu - 0.27, hv - 0.02, cu + 0.27, hv + 0.02, 0, 49, inkLine([a0, a1, b1, b0], STEEL, 2.2, s) + inkLine([at3(g, cu - 0.17, hv, 47), at3(g, cu + 0.17, hv, 47)], c.accent, 3.6, s));
      }
      // rangka berbantalan, alas pantul, pegas
      let h = lathe(g, cu, cv, [[SEAT - 4, R], [SEAT, R]], shade(c.main, -0.18), 1.4) + flatE(g, cu, cv, SEAT, R, c.main, 1.4) + flatE(g, cu, cv, SEAT, R - 0.09, DARK, 1.1);
      let spr = '', seam = '';
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; spr += seg(at3(g, cu + Math.cos(a) * (R - 0.085), cv + Math.sin(a) * (R - 0.085), SEAT), at3(g, cu + Math.cos(a) * (R - 0.02), cv + Math.sin(a) * (R - 0.02), SEAT)); }
      for (const a of [0.4, 2.0, 3.6, 5.2]) seam += seg(at3(g, cu, cv, SEAT), at3(g, cu + Math.cos(a) * 0.14, cv + Math.sin(a) * 0.14, SEAT));
      h += `<path d="${spr}" stroke="${shade(c.main, 0.45)}" stroke-width="${f1(1 * s)}"/><path d="${seam}" stroke="${shade(DARK, 0.3)}" stroke-width="${f1(1 * s)}" stroke-linecap="round"/>` + flatE(g, cu, cv, SEAT, 0.05, c.accent, 0.9);
      S.add(cu - R, cv - R, cu + R, cv + R, SEAT - 4, SEAT, h);
      return S.out();
    },
  },
  bolagym: {
    label: 'Bola gym',
    colors: { main: '#5FB7B0', accent: '#F2994A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + 0.44, cv = y + 0.5, p = g.iso(cu, cv), R = 17 * s;
      // bola besar di atas cincin penahan
      {
        const cy = p[1] - R - 2 * s;
        let h = shadowE(p[0], p[1] + 1 * s, 19 * s, 9 * s) + lathe(g, cu, cv, [[0, 0.23], [3.4, 0.23]], RUBBER, 1.3) + flatE(g, cu, cv, 3.4, 0.23, shade(RUBBER, 0.16), 1.1);
        h += `<circle cx="${f1(p[0])}" cy="${f1(cy)}" r="${f1(R)}" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1.8 * s)}"/>`;
        let rib = '';
        for (const k of [-0.6, -0.1, 0.42, 0.8]) { const yy = cy + k * R, hw = Math.sqrt(1 - k * k) * R; rib += `M${f1(p[0] - hw)} ${f1(yy)}Q${f1(p[0])} ${f1(yy + 0.3 * R * (1 - Math.abs(k) * 0.4))} ${f1(p[0] + hw)} ${f1(yy)}`; }
        h += `<path d="${rib}" fill="none" stroke="${shade(c.main, -0.2)}" stroke-width="${f1(1.2 * s)}"/>`;
        h += `<ellipse cx="${f1(p[0] - 0.42 * R)}" cy="${f1(cy - 0.5 * R)}" rx="${f1(0.24 * R)}" ry="${f1(0.13 * R)}" transform="rotate(-38 ${f1(p[0] - 0.42 * R)} ${f1(cy - 0.5 * R)})" fill="#FFFFFF" opacity=".7"/>`;
        S.add(cu - 0.24, cv - 0.24, cu + 0.24, cv + 0.24, 0, 36, h);
      }
      // bola beban kecil di depannya
      {
        const bu = x + 0.83, bv = y + 0.36, q = g.iso(bu, bv), r = 6.4 * s, cy = q[1] - r;
        let h = shadowE(q[0], q[1], 7 * s, 3.4 * s) + `<circle cx="${f1(q[0])}" cy="${f1(cy)}" r="${f1(r)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(1.5 * s)}"/>`;
        h += `<path d="M${f1(q[0] - r)} ${f1(cy)}Q${f1(q[0])} ${f1(cy + 0.5 * r)} ${f1(q[0] + r)} ${f1(cy)}M${f1(q[0])} ${f1(cy - r)}Q${f1(q[0] + 0.5 * r)} ${f1(cy)} ${f1(q[0])} ${f1(cy + r)}" fill="none" stroke="${shade(c.accent, -0.3)}" stroke-width="${f1(1.1 * s)}"/>`;
        S.add(bu - 0.13, bv - 0.1, bu + 0.13, bv + 0.1, 0, 13, h);
      }
      return S.out();
    },
  },
  pojokminum: {
    label: 'Pojok minum & handuk',
    colors: { main: '#D8B27A', accent: '#5FB7B0' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), wood = C3(c.main), dk = C3(shade(c.main, -0.2)), T = 28;
      for (const [a, b] of [[0.16, 0.2], [0.76, 0.2], [0.16, 0.72], [0.76, 0.72]]) S.box(x + a, y + b, 0, 0.08, 0.08, T, dk, '', 1.1);
      // rak bawah berisi handuk gulung (tabung rebah, pusaran di ujungnya)
      S.box(x + 0.24, y + 0.2, 8, 0.52, 0.6, 3, wood, '', 1.2);
      [[0.35, '#FFFDF7'], [0.5, c.accent], [0.65, '#F7A8A0']].forEach(([u, col]) => {
        const cu = u as number, colr = col as string;
        let h = hcyl(g, 'v', [x + cu, y + 0.3, 15.4], [x + cu, y + 0.7, 15.4], 4.4, shade(colr, -0.1), colr, 1.2, 16);
        const m = onY(g, y + near(g, 0.3, 0.7), x + cu, 15.4);
        h += thinLine([m(2.4, 0.4), m(1, 2.2), m(-1.6, 1.4), m(-1.8, -1), m(0.2, -2)], shade(colr, -0.32), 0.9 * s);
        S.add(x + cu - 0.07, y + 0.3, x + cu + 0.07, y + 0.7, 11, 20, h);
      });
      S.box(x + 0.1, y + 0.14, T, 0.8, 0.72, 4, wood);
      const Z = T + 4;
      // teko air berkeran dengan irisan jeruk
      {
        const ju = x + 0.36, jv = y + 0.44, [px, py] = A(0.36, 0.44, Z);
        let h = lathe(g, ju, jv, [[Z, 0.15], [Z + 21, 0.15], [Z + 24, 0.1]], '#DDF1F8', 1.3) + lathe(g, ju, jv, [[Z + 1.2, 0.13], [Z + 15, 0.13]], '#9AD6EE', 0) + flatE(g, ju, jv, Z + 15, 0.13, '#BDE6F6', 0);
        for (const [dx, dz] of [[-3, 9], [3.4, 5]]) h += `<circle cx="${f1(px + dx * s)}" cy="${f1(py - dz * s)}" r="${f1(2.6 * s)}" fill="#F7D038" stroke="#D89A1E" stroke-width="${f1(0.8 * s)}"/>`;
        h += thinLine([[px - 0.1 * rk(g), py - 6 * s], [px - 0.1 * rk(g), py - 19 * s]], '#FFFFFF', 1.8 * s, ' opacity=".8"');
        h += lathe(g, ju, jv, [[Z + 24, 0.11], [Z + 27, 0.11]], c.accent, 1.2) + flatE(g, ju, jv, Z + 27, 0.11, shade(c.accent, 0.2), 1.1) + flatE(g, ju, jv, Z + 28, 0.035, shade(c.accent, -0.2), 0.9);
        // keran di sisi depan
        if (!g.back) { const t = A(0.36, 0.6, Z + 4); h += `<path d="M${f1(t[0])} ${f1(t[1] - 1 * s)}v${f1(3.4 * s)}" stroke="${INK}" stroke-width="${f1(3.6 * s)}" stroke-linecap="round"/><path d="M${f1(t[0])} ${f1(t[1] - 1 * s)}v${f1(3.4 * s)}" stroke="${c.accent}" stroke-width="${f1(1.8 * s)}" stroke-linecap="round"/>`; }
        S.add(ju - 0.15, jv - 0.15, ju + 0.15, jv + 0.15, Z, Z + 28, h);
      }
      // dua gelas & botol minum olahraga
      for (const [gu, gv] of [[0.72, 0.34], [0.76, 0.6]]) {
        const h = lathe(g, x + gu, y + gv, [[Z, 0.05], [Z + 9, 0.066]], '#FFFDF7', 1.1) + flatE(g, x + gu, y + gv, Z + 9, 0.066, '#BDE6F6', 0.9);
        S.add(x + gu - 0.07, y + gv - 0.07, x + gu + 0.07, y + gv + 0.07, Z, Z + 9, h);
      }
      {
        const bu = x + 0.5, bv = y + 0.74;
        const h = lathe(g, bu, bv, [[Z, 0.055], [Z + 12, 0.055], [Z + 14.5, 0.03], [Z + 17, 0.03]], '#F2994A', 1.1) + frontArc(g, bu, bv, Z + 6, 0.056, '#FFFDF7', 1.6) + flatE(g, bu, bv, Z + 17, 0.03, DARK, 0.9);
        S.add(bu - 0.06, bv - 0.06, bu + 0.06, bv + 0.06, Z, Z + 17, h);
      }
      return S.out();
    },
  },
  podium: {
    label: 'Podium juara',
    colors: { main: '#D9453C', accent: '#2B2F4A' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g);
      // angka sebagai goresan (dicerminkan balik bila mebel digambar di dalam cermin, supaya tidak terbalik)
      const DIGIT: Record<number, number[][]> = {
        1: [[-0.35, 0.62], [0.08, 1], [0.08, 0]],
        2: [[-0.5, 0.74], [-0.2, 1], [0.24, 1], [0.5, 0.72], [-0.5, 0], [0.5, 0]],
        3: [[-0.5, 1], [0.5, 1], [0, 0.58], [0.5, 0.3], [0.22, 0], [-0.5, 0.06]],
      };
      const steps: [number, number, number, string, number][] = [[0.08, 0.62, 10, '#C9CED6', 2], [0.7, 0.6, SEAT, '#F2C14E', 1], [1.3, 0.62, 7, '#D08B4E', 3]];
      for (const [u0, wd, h, col, num] of steps) {
        const base = rect(x + u0, y + 0.18, wd, 0.64), T = (a: number, b: number) => at3(g, x + u0 + a, y + 0.18 + b, h + 0.05);
        let o = prism(g, base, 0, h, C3(col), 1.5);
        // karpet di atas
        o += g.poly([T(0.06, 0.07), T(wd - 0.06, 0.07), T(wd - 0.06, 0.57), T(0.06, 0.57)], c.main, 1);
        for (const side of seenSides(g, base, 0)) {
          if (!alongU(side)) continue;
          const p0 = side.at(0, 0), p1 = side.at(1, 0), dir = (p1[0] > p0[0]) !== g.flip ? 1 : -1, hh = h * 0.62, hw = (hh * 0.42) / (wd * 32);
          o += thinLine(DIGIT[num].map(([a, b]) => side.at(0.5 + dir * a * hw, h * 0.19 + b * hh)), c.accent, 1.5 * s);
        }
        S.add(x + u0, y + 0.18, x + u0 + wd, y + 0.82, 0, h, o);
      }
      return S.out();
    },
  },
};

/* ------------------------------------------------------------------ */
/* Garasi & Bengkel                                                     */
/* ------------------------------------------------------------------ */

/** perkakas kecil di bidang tegak m (hx px, vy px): palu, kunci pas, obeng, gergaji; origin = tengah perkakas */
const TOOLS: ((m: (hx: number, vy: number) => Pt, g: IsoCtx, k: number) => string)[] = [
  (m, g, k) => inkLine([m(0, -10), m(0, 6)], '#B98552', 1.5 * k, g.s) + g.poly([m(-5, 5), m(4.4, 5), m(4.4, 10), m(-2.6, 10), m(-5, 8)], STEEL, 0.9 * k),
  (m, g, k) => inkLine([m(0, -7), m(0, 6)], METAL, 1.7 * k, g.s) + `<path d="${pathD(discPts(m, 0, -9, 3.2, 3.2, 10))}${pathD(discPts(m, 0, -9, 1.3, 1.3, 8))}" fill="${METAL}" fill-rule="evenodd" stroke="${INK}" stroke-width="${f1(0.9 * k * g.s)}"/>` + g.poly([m(-3.4, 5), m(-3.4, 10.5), m(-1.2, 10.5), m(-1.2, 7.6), m(1.2, 7.6), m(1.2, 10.5), m(3.4, 10.5), m(3.4, 5)], METAL, 0.9 * k),
  (m, g, k) => inkLine([m(0, -10), m(0, 1)], STEEL, 0.9 * k, g.s) + g.poly([m(-2.2, 1), m(2.2, 1), m(2.6, 9), m(1.4, 11), m(-1.4, 11), m(-2.6, 9)], '#E0583F', 0.9 * k),
  (m, g, k) => g.poly([m(-11, -3.4), m(6, -5.4), m(6, 3.4), m(-11, 0.4)], '#D5DAE2', 0.9 * k) + g.poly([m(5, -6.6), m(11, -6.6), m(11, 5.6), m(5, 5.6)], '#B98552', 0.9 * k) + g.poly([m(7, -3), m(9.2, -3), m(9.2, 2.4), m(7, 2.4)], '#7A4A2A', 0.6 * k),
];

const GARASI: Record<string, FurnDef> = {
  sepedaonthel: {
    label: 'Sepeda onthel',
    colors: { main: '#2E6B5A', accent: '#8A5A36' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), V = 0.5, A = (u: number, z: number, v = V) => at3(g, x + u, y + v, z);
      const Rw = 12.5, RA = [0.47, 14], FA = [w - 0.47, 12.5], BB = [0.96, 11], ST = [0.84, 35], HT = [w - 0.64, 40], HB = [w - 0.6, 30];
      const tube = (pts: number[][], wd = 2.4, col = c.main) => inkLine(pts.map(([u, z]) => A(u, z)), col, wd, s);
      // pedal jauh
      const pedal = (v0: number, va: number, eu: number, ez: number) =>
        S.add(x + 0.84, y + v0, x + 1.1, y + v0 + 0.1, 3, 19, inkLine([A(BB[0], BB[1], va), A(eu, ez + 1, va)], METAL, 1.7, s) + prism(g, rect(x + eu - 0.06, y + v0, 0.12, 0.1), ez, 2.4, C3(DARK), 1));
      pedal(0.32, 0.42, 0.9, 16.5);
      // bidang tengah: roda, spatbor, rangka, rak belakang
      {
        const fender = (cu: number, cz: number, a0: number, a1: number) => inkLine(arcUZ(cu, cz, Rw + 2, a0, a1, 12).map(([u, z]) => A(u, z)), c.main, 2, s);
        let h = shadowE(A(w / 2, 0)[0], A(w / 2, 0)[1], 30 * s, 5 * s);
        // standar tengah (roda belakang sedikit terangkat)
        h += inkLine([A(0.92, 10), A(0.82, 0)], METAL, 1.8, s);
        h += spokeWheel(g, [x + RA[0], y + V, RA[1]], Rw, RUBBER, METAL) + spokeWheel(g, [x + FA[0], y + V, FA[1]], Rw, RUBBER, METAL);
        h += fender(RA[0], RA[1], 15, 185) + fender(FA[0], FA[1], 22, 150);
        // penopang rak & rangka
        h += tube([RA, [0.3, 30]], 1.4, STEEL);
        h += tube([RA, BB], 2) + tube([RA, ST], 1.8) + tube([BB, ST]) + tube([ST, HT]) + tube([BB, HB]) + tube([HB, HT], 3);
        h += tube([HB, [w - 0.54, 21], FA], 2.2);
        h += tube([ST, [0.82, 39]], 1.8, METAL) + tube([HT, [w - 0.66, 46]], 1.8, METAL);
        // penutup rantai & gir depan
        h += g.poly([A(0.5, 11.5), A(0.9, 8.2), A(1.0, 11), A(0.9, 14.6), A(0.5, 16.5)], shade(c.main, -0.14), 1.1);
        h += g.poly(disc(g, 'v', [x + BB[0], y + V, BB[1]], 2.6, 10), METAL, 0.9);
        // lampu depan
        const lp = A(w - 0.55, 36);
        h += `<path d="M${f1(lp[0] - 3 * s)} ${f1(lp[1] + 1 * s)}h${f1(-3.4 * s)}" stroke="${INK}" stroke-width="${f1(2 * s)}"/>` + dot(lp, 3.1, '#FFE7A0', s, 1.2) + dot(lp, 1.3, '#FFFDF7', s, 0);
        // rak belakang
        h += prism(g, rect(x + 0.2, y + 0.43, 0.56, 0.14), 29.6, 1.8, C3(STEEL), 1.1);
        S.add(x + 0.02, y + 0.43, x + w - 0.03, y + 0.57, 0, 38.9, h);
      }
      // sadel kulit
      S.add(x + 0.68, y + 0.42, x + 0.94, y + 0.58, 39, 43, prism(g, [[x + 0.68, y + 0.42], [x + 0.84, y + 0.42], [x + 0.94, y + 0.47], [x + 0.94, y + 0.53], [x + 0.84, y + 0.58], [x + 0.68, y + 0.58]], 39, 4, C3(c.accent), 1.3));
      // setang melengkung ke belakang, gagang kayu, bel
      {
        const hu = w - 0.66;
        let h = inkLine([A(hu - 0.14, 47, 0.3), A(hu - 0.02, 46, 0.33), A(hu, 46, V), A(hu - 0.02, 46, 0.67), A(hu - 0.14, 47, 0.7)], METAL, 1.9, s);
        h += inkLine([A(hu - 0.15, 47, 0.3), A(hu - 0.08, 46.6, 0.31)], c.accent, 2.6, s) + inkLine([A(hu - 0.15, 47, 0.7), A(hu - 0.08, 46.6, 0.69)], c.accent, 2.6, s);
        h += dot(A(hu - 0.01, 48.6, near(g, 0.4, 0.6)), 2.1, '#F2C14E', s, 1);
        S.add(x + hu - 0.16, y + 0.29, x + hu + 0.02, y + 0.71, 45, 50, h);
      }
      pedal(0.58, 0.58, 1.02, 4);
      return S.out();
    },
  },
  skuterklasik: {
    label: 'Skuter klasik',
    colors: { main: '#5FB7B0', accent: '#F4EBD8' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const b3 = C3(c.main), seat = C3('#8A5A36'), Rw = 8, RU = 0.5, FU = w - 0.36;
      const fat = (cu: number) => {
        const vn = near(g, 0.43, 0.57), m = onY(g, y + vn, x + cu, Rw);
        return hcyl(g, 'v', [x + cu, y + 0.43, Rw], [x + cu, y + 0.57, Rw], Rw, DARK, RUBBER, 1.3, 20) + g.poly(discPts(m, 0, 0, 4.2, 4.2, 14), METAL, 0.9) + g.poly(discPts(m, 0, 0, 1.5, 1.5, 8), STEEL, 0.6);
      };
      {
        const p = A(w / 2, 0.5, 0);
        S.add(x + 0.1, y + 0.3, x + w - 0.05, y + 0.7, 0, 0, shadowE(p[0], p[1], 31 * s, 8 * s));
      }
      // roda belakang (separuh atasnya tertutup badan)
      S.add(x + RU - 0.25, y + 0.43, x + RU + 0.25, y + 0.57, 0, 8.9, fat(RU));
      // badan belakang membulat, pipi samping, lampu belakang, jok
      {
        const prof = [[0.99, 9.5], [0.995, 22], [0.93, 27], [0.62, 28.6], [0.34, 27], [0.2, 22.5], [0.15, 16.5], [0.19, 11.5], [0.3, 9.5]];
        let h = extrude(g, x, y, prof, 0.3, 0.7, b3[0], b3[1]);
        const vn = near(g, 0.3, 0.7), m = onY(g, y + vn, x + 0.57, 17.6);
        h += g.poly(discPts(m, 0, 0, 9.4, 5.6, 20), c.accent, 1.1);
        let vent = '';
        for (const hx of [-3, 0, 3]) vent += seg(m(hx - 1.4, 2.2), m(hx + 1.4, -2.2));
        h += `<path d="${vent}" stroke="${shade(c.accent, -0.3)}" stroke-width="${f1(1.1 * s)}" stroke-linecap="round"/>`;
        // garis krom di sepanjang badan
        h += thinLine([A(0.24, vn, 24.2), A(0.62, vn, 26.4), A(0.95, vn, 25)], '#FFFFFF', 1.1 * s, ' opacity=".7"');
        if (g.back) h += dot(A(0.16, 0.5, 18), 2.2, '#E0403F', s, 1);
        h += extrude(g, x, y, [[0.4, 28], [0.41, 31.6], [0.5, 33.4], [0.86, 33], [0.95, 31], [0.96, 27.6]], 0.37, 0.63, seat[0], seat[1], 1.3);
        S.add(x + 0.15, y + 0.3, x + 0.995, y + 0.7, 9, 34, h);
      }
      // standar tengah & pijakan kaki beralur
      S.add(x + 1.02, y + 0.36, x + 1.1, y + 0.64, 0, 6, inkLine([A(1.08, 0.38, 6), A(1.04, 0.36, 0)], STEEL, 1.6, s) + inkLine([A(1.08, 0.62, 6), A(1.04, 0.64, 0)], STEEL, 1.6, s));
      {
        const u0 = 0.995, u1 = w - 0.58;
        let mat = '';
        for (let u = u0 + 0.08; u < u1 - 0.04; u += 0.08) mat += seg(A(u, 0.38, 9.6), A(u, 0.62, 9.6));
        S.box(x + u0, y + 0.34, 6, u1 - u0, 0.32, 3.5, b3, `<path d="${mat}" stroke="${shade(c.main, -0.3)}" stroke-width="${f1(1 * s)}"/>`, 1.3);
      }
      // tameng depan dengan lis tengah
      {
        const u0 = w - 0.58, u1 = w - 0.51;
        let fr = '';
        if (!g.back) { const m = onX(g, x + u1, y + 0.5, 8); fr = g.poly([m(-1.8, 3), m(1.8, 3), m(1.8, 29), m(-1.8, 29)], c.accent, 0.9); }
        S.box(x + u0, y + 0.28, 8, u1 - u0, 0.44, 32, b3, fr, 1.4);
        // batang kemudi di depan tameng
        S.add(x + u1 + 0.005, y + 0.48, x + w - 0.4, y + 0.52, 16, 46, inkLine([A(FU - 0.02, 0.5, 17), A(u1 + 0.03, 0.5, 40), A(u1 + 0.01, 0.5, 46)], METAL, 2.2, s));
      }
      // roda depan & spatbor
      S.add(x + FU - 0.34, y + 0.41, x + FU + 0.34, y + 0.59, 0, 19, fat(FU) + extrude(g, x, y, arcUZ(FU, 8, Rw + 2.6, 0, 180, 12), 0.41, 0.59, b3[0], b3[1], 1.3));
      // setang, spion, rumah lampu
      {
        const hu = w - 0.53;
        let h = inkLine([A(hu, 0.22, 50), A(hu, 0.78, 50)], METAL, 2, s);
        for (const v of [0.22, 0.78]) h += inkLine([A(hu, v, 50), A(hu, v + (v < 0.5 ? 0.07 : -0.07), 50)], DARK, 3, s);
        for (const v of [0.27, 0.73]) { const mp = A(hu - 0.03, v + (v < 0.5 ? -0.03 : 0.03), 57.4); h += inkLine([A(hu, v, 50), mp], METAL, 1.1, s) + dot(mp, 2.8, '#BFE3F5', s, 1.2); }
        let fr = '';
        if (!g.back) fr = g.poly(disc(g, 'u', [x + hu + 0.09, y + 0.5, 49.6], 3.6, 14), '#FFF3B8', 1.1) + g.poly(disc(g, 'u', [x + hu + 0.09, y + 0.5, 49.6], 1.6, 10), '#FFFDF7', 0);
        h += prism(g, rect(x + hu - 0.09, y + 0.4, 0.18, 0.2), 45, 9, b3, 1.3) + fr + flatE(g, x + hu - 0.02, y + 0.5, 54.2, 0.05, '#FFFDF7', 0.9);
        S.add(x + hu - 0.09, y + 0.22, x + hu + 0.09, y + 0.78, 45, 60, h);
      }
      return S.out();
    },
  },
  mejabengkel: {
    label: 'Meja kerja bengkel',
    colors: { main: '#B98552', accent: '#D9453C' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), wood = C3(c.main), dk = C3(shade(c.main, -0.24)), T = 27, Z = T + 5;
      for (const [a, b] of [[0.08, 0.2], [w - 0.2, 0.2], [0.08, 0.7], [w - 0.2, 0.7]]) S.box(x + a, y + b, 0, 0.12, 0.12, T, dk, '', 1.2);
      // rak bawah: kotak perkakas merah & kaleng
      S.box(x + 0.2, y + 0.22, 7, w - 0.4, 0.58, 3, wood, '', 1.2);
      {
        const hd = inkLine([A(0.48, 0.5, 19), A(0.48, 0.5, 22), A(0.74, 0.5, 22), A(0.74, 0.5, 19)], DARK, 1.6, s);
        S.box(x + 0.36, y + 0.36, 10, 0.5, 0.28, 9, C3(c.accent), g.quadY(y + 0.64, x + 0.56, x + 0.66, 14.5, 17.5, '#F2C14E', 0.9) + hd, 1.2);
        const ku = x + 1.34, kv = y + 0.5;
        S.add(ku - 0.11, kv - 0.11, ku + 0.11, kv + 0.11, 10, 21, lathe(g, ku, kv, [[10, 0.11], [20, 0.11]], '#D5DAE2', 1.2) + frontArc(g, ku, kv, 15, 0.112, '#3F7FBF', 4) + flatE(g, ku, kv, 20, 0.11, '#E8ECF1', 1.1));
      }
      // daun meja tebal dari papan
      {
        let ln = '';
        for (const v of [0.38, 0.62]) ln += seg(A(0.06, v, Z + 0.05), A(w - 0.06, v, Z + 0.05));
        S.box(x + 0.04, y + 0.14, T, w - 0.08, 0.74, 5, wood, `<path d="${ln}" stroke="${shade(c.main, -0.2)}" stroke-width="${f1(1 * s)}"/>`);
      }
      // papan perkakas di belakang (perkakas tergantung hanya terlihat dari depan)
      {
        let fr = '';
        if (!g.back) {
          const m = (cx: number) => { const mm = onY(g, y + 0.2, x + w / 2, Z + 17); return (hx: number, vy: number) => mm(cx + hx, vy); };
          [-21, -8, 4, 18].forEach((cx, i) => (fr += TOOLS[i](m(cx), g, 1)));
        } else {
          // dari belakang: dua reng penguat
          const m = onY(g, y + 0.14, x + w / 2, Z), hw = (w / 2 - 0.08) * 32;
          for (const vy of [8, 24]) fr += g.poly([m(-hw, vy), m(hw, vy), m(hw, vy + 4), m(-hw, vy + 4)], '#B98552', 1);
        }
        S.box(x + 0.08, y + 0.14, Z, w - 0.16, 0.06, 34, C3('#D9B983'), fr, 1.3);
      }
      // ragum biru di ujung kanan
      {
        const vu = w - 0.66, iron = C3('#3F6FBF');
        S.box(x + vu, y + 0.5, Z, 0.34, 0.22, 3, iron, '', 1.1);
        S.box(x + vu + 0.03, y + 0.52, Z + 3, 0.09, 0.18, 8, iron, '', 1.1);
        S.box(x + vu + 0.2, y + 0.52, Z + 3, 0.09, 0.18, 8, iron, '', 1.1);
        S.add(x + vu + 0.29, y + 0.6, x + vu + 0.5, y + 0.62, Z + 3, Z + 12, inkLine([A(vu + 0.29, 0.61, Z + 7), A(vu + 0.46, 0.61, Z + 7)], METAL, 1.6, s) + inkLine([A(vu + 0.46, 0.61, Z + 3.4), A(vu + 0.46, 0.61, Z + 11)], METAL, 1.3, s));
      }
      // roda gigi, kaleng oli bercorong, toples sekrup
      {
        const gu = x + 0.62, gv = y + 0.6;
        let teeth = '';
        for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; teeth += seg(at3(g, gu + Math.cos(a) * 0.1, gv + Math.sin(a) * 0.1, Z + 1.6), at3(g, gu + Math.cos(a) * 0.145, gv + Math.sin(a) * 0.145, Z + 1.6)); }
        S.add(gu - 0.15, gv - 0.15, gu + 0.15, gv + 0.15, Z, Z + 2, `<path d="${teeth}" stroke="${INK}" stroke-width="${f1(3.6 * s)}"/><path d="${teeth}" stroke="${METAL}" stroke-width="${f1(2 * s)}"/>` + lathe(g, gu, gv, [[Z, 0.11], [Z + 1.6, 0.11]], STEEL, 1.1) + flatE(g, gu, gv, Z + 1.6, 0.11, METAL, 1.1) + flatE(g, gu, gv, Z + 1.6, 0.04, DARK, 0.8));
        const ou = x + 0.96, ov = y + 0.46, top = A(0.96, 0.46, Z + 11);
        S.add(ou - 0.07, ov - 0.07, ou + 0.12, ov + 0.07, Z, Z + 16, lathe(g, ou, ov, [[Z, 0.07], [Z + 8, 0.07], [Z + 11, 0.02]], c.accent, 1.2) + inkLine([top, A(1.08, 0.46, Z + 16)], METAL, 1.1, s));
        const tu = x + 0.28, tv = y + 0.5, tp = A(0.28, 0.5, Z);
        let jar = lathe(g, tu, tv, [[Z, 0.065], [Z + 9, 0.065]], '#DDF1F8', 1.1);
        for (const [dx, dz] of [[-1.6, 2], [1.4, 3], [0, 5]]) jar += dot([tp[0] + dx * s, tp[1] - dz * s], 0.9, STEEL, s, 0);
        S.add(tu - 0.07, tv - 0.07, tu + 0.07, tv + 0.07, Z, Z + 12, jar + lathe(g, tu, tv, [[Z + 9, 0.07], [Z + 11, 0.07]], '#F2C14E', 1) + flatE(g, tu, tv, Z + 11, 0.07, shade('#F2C14E', 0.2), 0.9));
      }
      return S.out();
    },
  },
  lemariperkakas: {
    label: 'Lemari perkakas beroda',
    colors: { main: '#D9453C', accent: '#C3CAD4' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // roda kecil di empat sudut
      for (const [a, b] of [[0.2, 0.28], [0.8, 0.28], [0.2, 0.72], [0.8, 0.72]]) S.add(x + a - 0.05, y + b - 0.05, x + a + 0.05, y + b + 0.05, 0, 5, dot(A(a, b, 2.7), 2.7, RUBBER, s, 1.1) + dot(A(a, b, 2.7), 0.9, METAL, s, 0));
      // laci: garis & gagang di sisi depan
      const drawers = (hw: number, z0: number, rows: number[][]) => {
        if (g.back) return '';
        const m = onY(g, y + 0.78, x + 0.5, z0);
        let o = '';
        for (const [a, b] of rows) o += g.poly([m(-hw, a), m(hw, a), m(hw, b), m(-hw, b)], shade(c.main, 0.1), 1) + inkLine([m(-hw * 0.5, (a + b) / 2 + 0.6), m(hw * 0.5, (a + b) / 2 + 0.6)], c.accent, 1.3, s);
        return o;
      };
      S.box(x + 0.14, y + 0.22, 5, 0.72, 0.56, 42, C3(c.main), drawers(9.6, 5, [[2, 12], [14, 22], [24, 32], [34, 40]]));
      // peti atas (laci tipis) dengan gagang samping
      {
        const m = onY(g, y + 0.74, x + 0.5, 47);
        const fr = g.back ? '' : g.poly([m(-8.4, 2), m(8.4, 2), m(8.4, 6.4), m(-8.4, 6.4)], shade(c.main, 0.16), 1) + g.poly([m(-8.4, 8), m(8.4, 8), m(8.4, 12.4), m(-8.4, 12.4)], shade(c.main, 0.16), 1)
          + inkLine([m(-3, 4.4), m(3, 4.4)], c.accent, 1.1, s) + inkLine([m(-3, 10.4), m(3, 10.4)], c.accent, 1.1, s);
        S.box(x + 0.18, y + 0.26, 47, 0.64, 0.48, 14, C3(shade(c.main, 0.06)), fr);
      }
      // kunci pas & obeng tergeletak di atas
      {
        const Z = 61.6, a = A(0.3, 0.44, Z), b = A(0.62, 0.52, Z);
        let h = inkLine([a, b], METAL, 1.8, s) + `<circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="${f1(2.6 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(3.2 * s)}"/><circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="${f1(2.6 * s)}" fill="none" stroke="${METAL}" stroke-width="${f1(1.6 * s)}"/>`;
        h += inkLine([A(0.5, 0.62, Z), A(0.72, 0.4, Z)], STEEL, 0.9, s) + inkLine([A(0.42, 0.7, Z), A(0.52, 0.6, Z)], '#F2C14E', 2.4, s);
        S.add(x + 0.26, y + 0.36, x + 0.74, y + 0.72, 61, 63, h);
      }
      return S.out();
    },
  },
  tumpukanban: {
    label: 'Tumpukan ban',
    colors: { main: '#3B3F55', accent: '#E8ECF1' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, p = g.iso(cu, cv), K = rk(g);
      let o = shadowE(p[0], p[1] + 1 * s, 0.44 * K, 0.22 * K);
      // ban rebah: dinding beralur, sisi atas, lubang tengah, pelek tipis
      const tyre = (du: number, dv: number, z: number, R: number, H: number) => {
        const u = cu + du, v = cv + dv, [px, py] = g.iso(u, v);
        let h = lathe(g, u, v, [[z, R - 0.03], [z + 1.6, R], [z + H - 1.6, R], [z + H, R - 0.03]], c.main, 1.5), tr = '';
        for (let k = 1; k < 13; k++) { const a = (k / 13) * Math.PI, ex = px - Math.cos(a) * R * K, ey = py + Math.sin(a) * R * K * 0.5; tr += `M${f1(ex)} ${f1(ey - (z + 1.8) * s)}L${f1(ex + 1.3 * s)} ${f1(ey - (z + H - 1.8) * s)}`; }
        h += `<path d="${tr}" stroke="${shade(c.main, 0.3)}" stroke-width="${f1(1.1 * s)}" stroke-linecap="round"/>`;
        h += flatE(g, u, v, z + H, R - 0.03, shade(c.main, 0.14), 1.4) + flatE(g, u, v, z + H, R - 0.1, 'none', 0, ` stroke="${c.accent}" stroke-width="${f1(0.9 * s)}" stroke-dasharray="${f1(3 * s)} ${f1(4 * s)}" opacity=".7"`);
        return h + flatE(g, u, v, z + H, R - 0.18, '#23263A', 1.1);
      };
      o += tyre(0, 0, 0, 0.4, SEAT / 2);
      o += tyre(0.02, -0.015, SEAT / 2, 0.39, SEAT / 2);
      return o + frontArc(g, cu + 0.02, cv - 0.015, SEAT - 2.4, 0.21, shade(c.main, 0.42), 1.1);
    },
  },
  rakhelm: {
    label: 'Rak helm',
    colors: { main: '#B98552', accent: '#F2C14E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), wood = C3(c.main), dk = C3(shade(c.main, -0.22));
      for (const [a, b] of [[0.11, 0.26], [0.83, 0.26], [0.11, 0.68], [0.83, 0.68]]) S.box(x + a, y + b, 0, 0.06, 0.06, 62, dk, '', 1.1);
      for (const z of [8, 34, 60]) S.box(x + 0.17, y + 0.24, z, 0.66, 0.52, 3, wood, '', 1.2);
      // helm: kubah bulat, kaca gelap di depan, garis di belakang
      const helm = (u: number, v: number, z: number, col: string, k = 1) => {
        let h = `<path d="M-7.4 0Q-8 -12.6 0 -13Q8 -12.6 7.4 0Q0 2.4 -7.4 0Z" fill="${col}" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>`;
        h += g.back
          ? `<path d="M0 -13V1" stroke="${shade(col, -0.3)}" stroke-width="2.4"/><path d="M0 -13V1" stroke="#FFFDF7" stroke-width="1"/>`
          : `<path d="M-6 -6.6Q0 -9.2 6 -6.6L6.5 -2.8Q0 -.8 -6.5 -2.8Z" fill="#3B3F55" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><path d="M-4.2 -5.6q2 -1.1 3.8 -1.2" fill="none" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" opacity=".7"/>`;
        h += `<path d="M-4.6 -10.4q1.6 -1.6 3.8 -1.8" fill="none" stroke="#FFFFFF" stroke-width="1.3" stroke-linecap="round" opacity=".7"/>`;
        S.add(x + u - 0.2, y + v - 0.05, x + u + 0.2, y + v + 0.05, z, z + 13 * k, atP(A(u, v, z), s * k, h));
      };
      helm(0.35, 0.62, 11, c.accent, 1.16);
      helm(0.68, 0.55, 11, '#3F7FBF', 1.16);
      helm(0.45, 0.62, 37, '#D9453C', 1.2);
      helm(0.53, 0.5, 63, '#F4EBD8', 1.3);
      // sarung tangan di rak tengah
      {
        const q = A(0.74, 0.4, 37);
        S.add(x + 0.64, y + 0.36, x + 0.84, y + 0.46, 37, 43, atP(q, s, `<path d="M-5 0v-5q0 -2 2 -2h5q2 0 2 2v1.2q2.6 -.6 2.6 1.4T4 0Z" fill="#8A5A36" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/><path d="M-2.4 -6.6v3M0 -7v3.2" stroke="${INK}" stroke-width=".8" opacity=".6"/>`));
      }
      return S.out();
    },
  },
  kompresor: {
    label: 'Kompresor angin',
    colors: { main: '#F2994A', accent: '#3B3F55' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), Z = 16, R = 9.6, dk = C3(c.accent);
      // kaki depan & roda belakang
      S.box(x + 0.66, y + 0.34, 0, 0.08, 0.32, 7, dk, '', 1.1);
      for (const v of [0.24, 0.7]) {
        const vn = near(g, v, v + 0.06);
        S.add(x + 0.1, y + v, x + 0.42, y + v + 0.06, 0, 11, hcyl(g, 'v', [x + 0.26, y + v, 5.4], [x + 0.26, y + v + 0.06, 5.4], 5.4, DARK, RUBBER, 1.2, 16) + g.poly(disc(g, 'v', [x + 0.26, y + vn, 5.4], 2.2, 10), METAL, 0.8));
      }
      // tangki rebah bergelang
      {
        let h = hcyl(g, 'u', [x + 0.13, y + 0.5, Z], [x + 0.87, y + 0.5, Z], R, c.main, shade(c.main, 0.16), 1.5, 24);
        for (const u of [0.33, 0.67]) h += thinLine(ringArc(g, 'u', [x + u, y + 0.5, Z], R), shade(c.main, -0.3), 1.3 * s);
        h += thinLine([A(0.2, 0.5, Z + R * 0.74), A(0.8, 0.5, Z + R * 0.74)].map((q) => [q[0] - 2.6 * s * (g.back ? -1 : 1), q[1] + 1 * s]), '#FFFFFF', 1.8 * s, ' opacity=".45"');
        S.add(x + 0.13, y + 0.31, x + 0.87, y + 0.69, Z - R, Z + R - 1, h);
      }
      const T = Z + R - 1;
      // gagang dorong
      S.add(x + 0.04, y + 0.32, x + 0.16, y + 0.68, T, T + 22, inkLine([A(0.16, 0.34, T - 4), A(0.06, 0.34, T + 20), A(0.06, 0.66, T + 20), A(0.16, 0.66, T - 4)], c.accent, 2.2, s));
      // motor bersirip & kepala pompa
      {
        let fin = '';
        for (const side of seenSides(g, rect(x + 0.24, y + 0.38, 0.3, 0.24), T)) for (const z of [T + 2.6, T + 5, T + 7.4]) fin += seg(side.at(0.08, z), side.at(0.92, z));
        S.box(x + 0.24, y + 0.38, T, 0.3, 0.24, 10, dk, `<path d="${fin}" stroke="${shade(c.accent, 0.35)}" stroke-width="${f1(1 * s)}"/>`, 1.2);
        S.box(x + 0.58, y + 0.42, T, 0.13, 0.16, 14, C3(STEEL), '', 1.2);
      }
      // meter tekanan
      {
        const q = A(0.78, 0.5, T + 9);
        S.add(x + 0.72, y + 0.46, x + 0.84, y + 0.54, T, T + 14, inkLine([A(0.78, 0.5, T - 1), A(0.78, 0.5, T + 5)], METAL, 1.4, s) + dot(q, 4.4, '#FFFDF7', s, 1.3) + thinLine([q, [q[0] + 2.2 * s, q[1] - 2.4 * s]], '#E0403F', 1.2 * s) + dot(q, 0.9, INK, s, 0));
      }
      // selang spiral menggantung di ujung depan
      {
        const q = A(0.9, 0.62, Z + 2);
        let hose = `M${f1(q[0])} ${f1(q[1])}`;
        for (let k = 0; k < 5; k++) hose += `q${f1(4.2 * s)} ${f1(1.2 * s)} 0 ${f1(2.6 * s)}t0 ${f1(0.2 * s)}`;
        S.add(x + 0.88, y + 0.6, x + 0.96, y + 0.66, 0, Z + 3, `<path d="${hose}" fill="none" stroke="${INK}" stroke-width="${f1(3 * s)}" stroke-linecap="round"/><path d="${hose}" fill="none" stroke="#F2C14E" stroke-width="${f1(1.5 * s)}" stroke-linecap="round"/>`);
      }
      return S.out();
    },
  },
  jerikencat: {
    label: 'Jeriken & kaleng cat',
    colors: { main: '#3F8F6E', accent: '#F2C14E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // jeriken: badan bersilang timbul, tutup & gagang
      {
        const jb = rect(x + 0.1, y + 0.26, 0.4, 0.3);
        let h = prism(g, jb, 0, 30, C3(c.main), 1.5), em = '';
        for (const side of seenSides(g, jb, 0)) em += seg(side.at(0.16, 5), side.at(0.84, 24)) + seg(side.at(0.16, 24), side.at(0.84, 5));
        h += `<path d="${em}" stroke="${shade(c.main, -0.32)}" stroke-width="${f1(1.4 * s)}" stroke-linecap="round"/>`;
        h += inkLine([A(0.14, 0.41, 30), A(0.17, 0.41, 35), A(0.3, 0.41, 35), A(0.32, 0.41, 30)], shade(c.main, -0.15), 2.2, s);
        h += lathe(g, x + 0.42, y + 0.41, [[30, 0.05], [34, 0.05]], c.accent, 1.1) + flatE(g, x + 0.42, y + 0.41, 34, 0.05, shade(c.accent, 0.25), 0.9);
        S.add(x + 0.1, y + 0.26, x + 0.5, y + 0.56, 0, 36, h);
      }
      // kaleng cat: badan berlabel warna, tutup logam, lelehan cat
      const can = (u: number, v: number, z: number, r: number, hh: number, col: string, open = false) => {
        const cu = x + u, cv = y + v, [px, py] = A(u, v, z + hh), K = rk(g);
        let h = lathe(g, cu, cv, [[z, r], [z + hh, r]], '#D5DAE2', 1.3) + lathe(g, cu, cv, [[z + 2.6, r], [z + hh - 2.6, r]], col, 0.8);
        h += flatE(g, cu, cv, z + hh, r, '#E8ECF1', 1.2) + flatE(g, cu, cv, z + hh, r - 0.025, open ? col : '#C3CAD4', 0.9);
        h += `<path d="M${f1(px - 0.5 * r * K)} ${f1(py + 0.42 * r * K)}q${f1(1.2 * s)} ${f1(5.4 * s)} ${f1(2.6 * s)} 0q${f1(1 * s)} ${f1(3 * s)} ${f1(2.2 * s)} ${f1(0.2 * s)}" fill="${col}" stroke="${INK}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/>`;
        return h;
      };
      S.add(x + 0.58, y + 0.2, x + 0.88, y + 0.5, 0, 23, can(0.73, 0.35, 0, 0.145, 12, '#3F7FBF') + can(0.74, 0.34, 12, 0.12, 10, '#E0583F'));
      {
        const u = 0.56, v = 0.78, br = [A(u - 0.2, v + 0.02, 12.6), A(u + 0.02, v - 0.02, 12.2)], tip = A(u + 0.13, v - 0.04, 12.2);
        S.add(x + u - 0.2, y + v - 0.13, x + u + 0.15, y + v + 0.13, 0, 14, can(u, v, 0, 0.125, 11, c.accent, true) + inkLine(br, KAYU, 1.8, s) + inkLine([br[1], tip], DARK, 3, s));
      }
      return S.out();
    },
  },
  drumoli: {
    label: 'Drum oli',
    colors: { main: '#3F6FBF', accent: '#F2C14E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, p = g.iso(cu, cv), K = rk(g), R = 0.3, H = 44;
      let o = shadowE(p[0], p[1] + 1 * s, R * K * 1.12, R * K * 0.56) + lathe(g, cu, cv, [[0, R], [H, R]], c.main, 1.6);
      // gelang timbul
      for (const z of [1.6, 15, 29.5, H - 1.4]) o += frontArc(g, cu, cv, z, R + 0.004, shade(c.main, -0.3), 2.4) + frontArc(g, cu, cv, z + 1.5, R + 0.004, shade(c.main, 0.22), 1);
      o += thinLine([[p[0] - R * K * 0.74, p[1] + R * K * 0.2 - 6 * s], [p[0] - R * K * 0.74, p[1] + R * K * 0.2 - 39 * s]], '#FFFFFF', 2.2 * s, ' opacity=".35"');
      // label wajik bergambar tetes (hanya di sisi depan)
      if (!g.back) o += atP([p[0] + 1.5 * s, p[1] + R * K * 0.46 - 22.5 * s], s, `<path d="M0 -8.4L7.4 0L0 8.4L-7.4 0Z" fill="${c.accent}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><path d="M0 -4.6q3.4 4.4 0 7.4q-3.4 -3 0 -7.4Z" fill="#2F3345"/>`);
      // tutup: bibir, sumbat besar & kecil
      o += flatE(g, cu, cv, H, R, shade(c.main, 0.2), 1.5) + flatE(g, cu, cv, H - 0.2, R - 0.045, shade(c.main, 0.06), 0.9);
      return o + flatE(g, cu + 0.13, cv - 0.06, H + 0.5, 0.055, c.accent, 1) + flatE(g, cu - 0.12, cv + 0.08, H + 0.4, 0.03, METAL, 0.8);
    },
  },
};

/* ------------------------------------------------------------------ */
/* Hobi (cocok di ruangan mana pun)                                     */
/* ------------------------------------------------------------------ */

const HOBI: Record<string, FurnDef> = {
  rakskateboard: {
    label: 'Rak papan luncur',
    colors: { main: '#5FB7B0', accent: '#F2C14E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), wood = C3(KAYU), dk = C3(shade(KAYU, -0.22)), Y = 0.54;
      S.box(x + 0.1, y + 0.3, 0, 0.8, 0.46, 5, wood);
      for (const u of [0.13, 0.81]) S.box(x + u, y + 0.34, 5, 0.06, 0.06, 33, dk, '', 1.1);
      S.box(x + 0.13, y + 0.34, 38, 0.74, 0.06, 3, wood, '', 1.2);
      // papan luncur berdiri bersandar: dari depan tampak bawahnya (corak, truk, roda), dari belakang amplas gelap
      const board = (cu: number, col: string, alt: string) => {
        const m = onY(g, y + Y, x + cu, 5), hw = 4.8, z1 = 47, pts: Pt[] = [];
        for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; pts.push(m(hw * Math.cos(a), z1 - hw + hw * Math.sin(a))); }
        for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI; pts.push(m(hw * Math.cos(a), hw + hw * Math.sin(a))); }
        const wheels = (r: number) => [9.5, 37.5].map((vy) => [-1, 1].map((k) => dot(m(k * 5.6, vy), r, '#FFF3D6', s, 1)).join('')).join('');
        let h = '';
        if (g.back) {
          const inner: Pt[] = [];
          for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; inner.push(m((hw - 1.3) * Math.cos(a), z1 - hw + (hw - 1.3) * Math.sin(a))); }
          for (let k = 0; k <= 8; k++) { const a = Math.PI + (k / 8) * Math.PI; inner.push(m((hw - 1.3) * Math.cos(a), hw + (hw - 1.3) * Math.sin(a))); }
          h = wheels(2.2) + g.poly(pts, col, 1.4) + g.poly(inner, '#4A5068', 0.8) + thinLine([m(-1.6, 12), m(-1.6, 34)], '#FFFFFF', 0.9 * s, ' opacity=".22"');
        }
        if (!g.back) {
          h = g.poly(pts, col, 1.4) + g.poly([m(-hw + 0.6, 18), m(hw - 0.6, 22), m(hw - 0.6, 29), m(-hw + 0.6, 25)], alt, 0.8) + dot(m(0, 33.4), 1.5, alt, s, 0.7);
          for (const vy of [9.5, 37.5]) h += inkLine([m(-5, vy), m(5, vy)], METAL, 1.5, s);
          h += wheels(2.3);
        }
        S.add(x + cu - 0.2, y + Y - 0.02, x + cu + 0.2, y + Y + 0.02, 5, 52, h);
      };
      board(0.32, c.main, '#FFFDF7');
      board(0.68, c.accent, '#E0583F');
      return S.out();
    },
  },
  raklayangan: {
    label: 'Rak layang-layang',
    colors: { main: '#E0583F', accent: '#F2C14E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), bu = x + 0.48, bv = y + 0.5;
      // keranjang bambu
      {
        let h = shadowE(g.iso(bu, bv)[0], g.iso(bu, bv)[1], 0.26 * rk(g), 0.13 * rk(g)) + lathe(g, bu, bv, [[0, 0.2], [18, 0.25]], '#D2A15E', 1.5);
        for (const z of [5, 10, 14.4]) h += frontArc(g, bu, bv, z, 0.2 + (0.05 * z) / 18, '#9C7037', 1.1);
        const [px, py] = g.iso(bu, bv), K = rk(g);
        let wv = '';
        for (let k = 1; k < 9; k++) { const a = (k / 9) * Math.PI, ex = px - Math.cos(a) * 0.22 * K, ey = py + Math.sin(a) * 0.22 * K * 0.5; wv += `M${f1(ex)} ${f1(ey - 2 * s)}v${f1(-13.4 * s)}`; }
        h += `<path d="${wv}" stroke="#B5833F" stroke-width="${f1(1.5 * s)}" stroke-linecap="round" opacity=".8"/>` + flatE(g, bu, bv, 18, 0.25, '#B9853F', 1.3) + flatE(g, bu, bv, 18, 0.2, '#6B4A2E', 0.9);
        S.add(bu - 0.25, bv - 0.25, bu + 0.25, bv + 0.25, 0, 18, h);
      }
      // layangan wajik di bidang tegak: dua warna, rangka bilah, ekor pita
      const kite = (cu: number, Y: number, cz: number, hw: number, hh: number, rot: number, c1: string, c2: string, tail: string) => {
        const m0 = onY(g, y + Y, x + cu, cz), r = (rot * Math.PI) / 180, m = (a: number, b: number) => m0(a * Math.cos(r) - b * Math.sin(r), a * Math.sin(r) + b * Math.cos(r));
        const top = m(0, hh * 0.8), rt = m(hw, hh * 0.12), bot = m(0, -hh), lf = m(-hw, hh * 0.12), mid = m(0, hh * 0.12);
        // gagang bilah turun ke keranjang
        let h = inkLine([bot, A(0.48 + (cu - 0.48) * 0.3, 0.5, 19)], '#C99A5B', 1.2, s);
        h += g.poly([top, rt, bot, lf], c1, 1.4) + g.poly([top, rt, mid], c2, 0) + g.poly([bot, lf, mid], c2, 0);
        h += `<path d="${seg(top, bot)}${seg(lf, rt)}" stroke="${INK}" stroke-width="${f1(0.9 * s)}" opacity=".7"/>` + `<polygon points="${P([top, rt, bot, lf])}" fill="none" stroke="${INK}" stroke-width="${f1(1.4 * s)}" stroke-linejoin="round"/>`;
        // ekor
        const t0 = lf, t1 = [t0[0] - 5 * s, t0[1] + 7 * s], t2 = [t0[0] - 2 * s, t0[1] + 13 * s], t3 = [t0[0] - 6 * s, t0[1] + 19 * s];
        h += thinLine([t0, t1, t2, t3], tail, 1.5 * s);
        for (const q of [t1, t2]) h += `<path d="M${f1(q[0])} ${f1(q[1])}l${f1(-2.6 * s)} ${f1(-1.8 * s)}v${f1(3.6 * s)}ZM${f1(q[0])} ${f1(q[1])}l${f1(2.6 * s)} ${f1(-1.8 * s)}v${f1(3.6 * s)}Z" fill="${tail}" stroke="${INK}" stroke-width="${f1(0.7 * s)}" stroke-linejoin="round"/>`;
        S.add(x + cu - 0.3, y + Y - 0.01, x + cu + 0.3, y + Y + 0.01, 18, cz + hh, h);
      };
      kite(0.36, 0.45, 53, 10.5, 15, -10, c.main, '#FFFDF7', '#3F7FBF');
      kite(0.66, 0.56, 44, 9.4, 13, 13, c.accent, '#3F8F6E', c.main);
      // gulungan benang (kelos kayu)
      {
        const u = x + 0.8, v = y + 0.8;
        S.add(u - 0.09, v - 0.09, u + 0.09, v + 0.09, 0, 10, lathe(g, u, v, [[0, 0.085], [1.6, 0.085]], KAYU, 1.1) + lathe(g, u, v, [[1.6, 0.06], [8, 0.06]], '#FFFDF7', 1) + frontArc(g, u, v, 4, 0.06, '#C9CED6', 0.8) + frontArc(g, u, v, 6, 0.06, '#C9CED6', 0.8) + lathe(g, u, v, [[8, 0.085], [9.6, 0.085]], KAYU, 1.1) + flatE(g, u, v, 9.6, 0.085, shade(KAYU, 0.15), 1));
      }
      return S.out();
    },
  },
  rakpancing: {
    label: 'Rak joran pancing',
    colors: { main: '#8A5A36', accent: '#3F8F6E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), wood = C3(c.main), dk = C3(shade(c.main, -0.2)), Y = 0.57;
      S.box(x + 0.12, y + 0.34, 0, 0.76, 0.3, 5, wood);
      for (const u of [0.14, 0.8]) S.box(x + u, y + 0.44, 5, 0.06, 0.08, 35, dk, '', 1.1);
      S.box(x + 0.14, y + 0.44, 40, 0.72, 0.08, 3, wood, '', 1.2);
      // tiga joran: gagang gabus, kili-kili, pelampung di ujung senar
      [[0.32, -0.05, '#3B3F55', '#E0583F'], [0.5, 0, '#B5523B', '#F2C14E'], [0.68, 0.05, '#2F6FA8', '#E0583F']].forEach(([u0, lean, col, bob], i) => {
        const u = u0 as number, du = lean as number, top = 78 + (i === 1 ? 8 : 0);
        const U = (z: number) => u + (du * (z - 5)) / 80;
        let h = inkLine([A(U(22), Y, 22), A(U(top), Y, top)], col as string, 1.3, s) + inkLine([A(U(5), Y, 5), A(U(22), Y, 22)], '#D9B983', 2.6, s);
        const rm = onY(g, y + Y + (g.back ? -0.012 : 0.012), x + U(27) + 0.06, 27);
        h += g.poly(discPts(rm, 0, 0, 3.4, 3.4, 12), METAL, 1) + g.poly(discPts(rm, 0, 0, 1.2, 1.2, 8), STEEL, 0.6);
        const tip = A(U(top), Y, top), bz = 52 + i * 5, bp = A(U(top) + 0.05, Y, bz);
        h += thinLine([tip, bp], '#9AA3B5', 0.7 * s);
        h += `<circle cx="${f1(bp[0])}" cy="${f1(bp[1])}" r="${f1(2.5 * s)}" fill="#FFFDF7" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/><path d="M${f1(bp[0] - 2.5 * s)} ${f1(bp[1])}a${f1(2.5 * s)} ${f1(2.5 * s)} 0 0 1 ${f1(5 * s)} 0Z" fill="${bob as string}" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/>`;
        S.add(x + u - 0.08, y + Y - 0.01, x + u + 0.1, y + Y + 0.01, 5, top, h);
      });
      // kotak umpan kecil
      {
        const base = rect(x + 0.56, y + 0.7, 0.3, 0.18);
        let fr = '';
        for (const side of seenSides(g, base, 0)) fr += thinLine([side.at(0, 5.4), side.at(1, 5.4)], shade(c.accent, -0.3), 1 * s) + (alongU(side) ? g.poly([side.at(0.42, 3.8), side.at(0.58, 3.8), side.at(0.58, 6.6), side.at(0.42, 6.6)], '#F2C14E', 0.8) : '');
        S.add(x + 0.56, y + 0.7, x + 0.86, y + 0.88, 0, 10, prism(g, base, 0, 8, C3(c.accent), 1.2) + fr + inkLine([A(0.66, 0.79, 8), A(0.66, 0.79, 10), A(0.76, 0.79, 10), A(0.76, 0.79, 8)], DARK, 1.1, s));
      }
      return S.out();
    },
  },
  bangkuperkakas: {
    label: 'Bangku kotak perkakas',
    colors: { main: '#D9453C', accent: '#3B3F55' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), H = SEAT - 3;
      const base = rect(x + 0.2, y + 0.26, 0.6, 0.48);
      let fr = '';
      for (const side of seenSides(g, base, 0)) {
        fr += thinLine([side.at(0, H - 3.4), side.at(1, H - 3.4)], shade(c.main, -0.32), 1.1 * s);
        if (alongU(side)) for (const t of [0.24, 0.76]) fr += g.poly([side.at(t - 0.05, H - 5.4), side.at(t + 0.05, H - 5.4), side.at(t + 0.05, H - 1.6), side.at(t - 0.05, H - 1.6)], METAL, 0.9);
        else fr += inkLine([side.at(0.3, 5.4), side.at(0.3, 3.4), side.at(0.7, 3.4), side.at(0.7, 5.4)], METAL, 1.1, s);
      }
      S.add(x + 0.2, y + 0.26, x + 0.8, y + 0.74, 0, H, prism(g, base, 0, H, C3(c.main), 1.5) + fr);
      // jok empuk di atas kotak
      S.box(x + 0.22, y + 0.28, H, 0.56, 0.44, 3, C3(c.accent), '', 1.3);
      // kunci pas tergeletak di lantai depan
      {
        const a = A(0.3, 0.87, 0.6), b = A(0.62, 0.9, 0.6);
        S.add(x + 0.26, y + 0.84, x + 0.66, y + 0.93, 0, 1.2, inkLine([a, b], METAL, 1.7, s) + `<circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="${f1(2.4 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(3 * s)}"/><circle cx="${f1(a[0])}" cy="${f1(a[1])}" r="${f1(2.4 * s)}" fill="none" stroke="${METAL}" stroke-width="${f1(1.4 * s)}"/>`);
      }
      return S.out();
    },
  },
  petikayu: {
    label: 'Tumpukan peti kayu',
    colors: { main: '#C99A5B', accent: '#E0583F' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      // peti: bilah mendatar & rangka sudut di sisi yang terlihat
      const crate = (u0: number, v0: number, wd: number, dp: number, z: number, h: number, tone: number) => {
        const base = rect(x + u0, y + v0, wd, dp), col = shade(c.main, tone);
        let o = prism(g, base, z, h, C3(col), 1.4), ln = '';
        for (const side of seenSides(g, base, z)) {
          for (const k of [1 / 3, 2 / 3]) ln += seg(side.at(0, z + h * k), side.at(1, z + h * k));
          for (const t of [0.07, 0.93]) o += g.poly([side.at(t - 0.06, z), side.at(t + 0.06, z), side.at(t + 0.06, z + h), side.at(t - 0.06, z + h)], shade(col, -0.16), 0.9);
        }
        return o + `<path d="${ln}" stroke="${shade(col, -0.34)}" stroke-width="${f1(1.1 * s)}"/>`;
      };
      S.add(x + 0.1, y + 0.14, x + 0.86, y + 0.84, 0, 20, crate(0.1, 0.14, 0.76, 0.7, 0, 20, 0));
      // peti atas terbuka: jerami, bola, gagang pemukul
      {
        const u0 = 0.2, v0 = 0.2, wd = 0.54, dp = 0.5, Z = 35;
        let h = crate(u0, v0, wd, dp, 20, 15, 0.1) + g.poly([A(u0 + 0.05, v0 + 0.05, Z), A(u0 + wd - 0.05, v0 + 0.05, Z), A(u0 + wd - 0.05, v0 + dp - 0.05, Z), A(u0 + 0.05, v0 + dp - 0.05, Z)], '#E9C46A', 1);
        let straw = '';
        for (let k = 0; k < 9; k++) { const q = A(u0 + 0.1 + rnd(k + 1) * (wd - 0.2), v0 + 0.1 + rnd(k + 11) * (dp - 0.2), Z); straw += `M${f1(q[0] - 2.4 * s)} ${f1(q[1] + 0.6 * s)}l${f1(2.4 * s)} ${f1(-2.6 * s)}l${f1(2.2 * s)} ${f1(2.2 * s)}`; }
        h += `<path d="${straw}" fill="none" stroke="#C9972E" stroke-width="${f1(1 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        h += inkLine([A(u0 + 0.16, v0 + 0.2, Z), A(u0 + 0.06, v0 + 0.12, Z + 15)], '#E3C08A', 2.2, s);
        const b = A(u0 + 0.36, v0 + 0.3, Z + 5.4);
        h += dot(b, 6, '#FFFDF7', s, 1.4) + `<path d="M${f1(b[0] - 6 * s)} ${f1(b[1])}q${f1(6 * s)} ${f1(3.4 * s)} ${f1(12 * s)} 0" fill="none" stroke="${c.accent}" stroke-width="${f1(2.2 * s)}"/><path d="M${f1(b[0] - 3.4 * s)} ${f1(b[1] - 4.9 * s)}q${f1(3.4 * s)} ${f1(2 * s)} ${f1(6.8 * s)} 0" fill="none" stroke="${c.accent}" stroke-width="${f1(1.4 * s)}"/>`;
        S.add(x + u0, y + v0, x + u0 + wd, y + v0 + dp, 20, 50, h);
      }
      return S.out();
    },
  },
};

/* ------------------------------------------------------------------ */
/* Mebel khas ruangan (tidak dijual; masuk Tas saat ruangan dibeli)     */
/* ------------------------------------------------------------------ */

const KHAS: Record<string, FurnDef> = {
  lokeratlet: {
    label: 'Loker atlet',
    colors: { main: '#3F8FB8', accent: '#F2C14E' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), H = 62;
      for (const [a, b] of [[0.16, 0.24], [0.78, 0.24], [0.16, 0.7], [0.78, 0.7]]) S.box(x + a, y + b, 0, 0.06, 0.06, 4, C3(DARK), '', 1);
      // dua pintu di sisi depan: kisi angin, gagang, handuk terselip
      let fr = '';
      if (!g.back) {
        const m = onY(g, y + 0.78, x + 0.5, 4);
        fr += thinLine([m(0, 1.5), m(0, H - 1.5)], shade(c.main, -0.38), 1.3 * s);
        let vent = '';
        for (const hx of [-5.8, 5.8]) for (const vy of [48, 51.6, 55.2]) vent += seg(m(hx - 3.2, vy), m(hx + 3.2, vy));
        fr += `<path d="${vent}" stroke="${shade(c.main, -0.38)}" stroke-width="${f1(1.3 * s)}" stroke-linecap="round"/>`;
        for (const hx of [-2.2, 2.2]) fr += g.poly([m(hx - 0.8, 27), m(hx + 0.8, 27), m(hx + 0.8, 33), m(hx - 0.8, 33)], c.accent, 0.9);
        // bintang tempel di pintu kiri
        const st = m(-6, 38);
        let star = '';
        for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + (k * Math.PI) / 5, r = (k % 2 ? 1.5 : 3.6) * s; star += `${k ? 'L' : 'M'}${f1(st[0] + Math.cos(a) * r)} ${f1(st[1] + Math.sin(a) * r)}`; }
        fr += `<path d="${star}Z" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.8 * s)}" stroke-linejoin="round"/>`;
        // handuk terselip di pintu kanan
        fr += g.poly([m(3.4, 12), m(9.4, 12), m(9.4, 22), m(8, 20.6), m(6.4, 22), m(4.8, 20.6), m(3.4, 22)], '#FFFDF7', 1) + thinLine([m(3.4, 15), m(9.4, 15)], '#F28C6A', 1.4 * s);
      }
      S.box(x + 0.14, y + 0.22, 4, 0.72, 0.56, H, C3(c.main), fr);
      const Z = 4 + H;
      // di atas loker: piala & bola
      S.add(x + 0.24, y + 0.4, x + 0.46, y + 0.6, Z, Z + 17, atP(A(0.35, 0.5, Z), s, pialaLocal(c.accent)));
      {
        const b = A(0.66, 0.52, Z + 5.6);
        S.add(x + 0.54, y + 0.42, x + 0.78, y + 0.62, Z, Z + 12, dot(b, 5.6, '#F2994A', s, 1.4) + `<path d="M${f1(b[0] - 5.6 * s)} ${f1(b[1])}h${f1(11.2 * s)}M${f1(b[0])} ${f1(b[1] - 5.6 * s)}v${f1(11.2 * s)}M${f1(b[0] - 4 * s)} ${f1(b[1] - 4 * s)}q${f1(3 * s)} ${f1(4 * s)} 0 ${f1(8 * s)}M${f1(b[0] + 4 * s)} ${f1(b[1] - 4 * s)}q${f1(-3 * s)} ${f1(4 * s)} 0 ${f1(8 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(0.8 * s)}" opacity=".75"/>`);
      }
      return S.out();
    },
  },
  kerucutparkir: {
    label: 'Kerucut & palang parkir',
    colors: { main: '#F2793A', accent: '#FFFDF7' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), PV = 0.3;
      // palang bergaris di dua kaki A
      for (const u of [0.09, 0.91]) S.add(x + u - 0.02, y + PV - 0.14, x + u + 0.02, y + PV + 0.14, 0, 30, inkLine([A(u, PV - 0.14, 0), A(u, PV, 30), A(u, PV + 0.14, 0)], '#F2C14E', 2.4, s));
      {
        const base = rect(x + 0.11, y + PV - 0.03, 0.78, 0.06);
        let h = prism(g, base, 17, 10, C3(c.accent), 1.4);
        for (const side of seenSides(g, base, 17)) if (alongU(side)) for (let t = 0.04; t < 0.9; t += 0.2) h += g.poly([side.at(t, 17), side.at(t + 0.09, 17), side.at(t + 0.15, 27), side.at(t + 0.06, 27)], c.main, 0);
        for (const side of seenSides(g, base, 17)) if (alongU(side)) h += `<polygon points="${P([side.at(0, 17), side.at(1, 17), side.at(1, 27), side.at(0, 27)])}" fill="none" stroke="${INK}" stroke-width="${f1(1.4 * s)}" stroke-linejoin="round"/>`;
        S.add(x + 0.11, y + PV - 0.03, x + 0.89, y + PV + 0.03, 17, 27, h);
      }
      // dua kerucut oranye berpita putih
      const cone = (u: number, v: number, k: number) => {
        const cu = x + u, cv = y + v, r = (z: number) => (0.1 - ((z - 2.4) / 24) * 0.076) * k, H = 26.4 * k;
        let h = shadowE(g.iso(cu, cv)[0], g.iso(cu, cv)[1], 0.17 * k * rk(g), 0.085 * k * rk(g)) + prism(g, rect(cu - 0.13 * k, cv - 0.13 * k, 0.26 * k, 0.26 * k), 0, 2.4, C3(shade(c.main, -0.12)), 1.2);
        h += lathe(g, cu, cv, [[2.4, r(2.4)], [H, r(26.4)]], c.main, 1.4);
        for (const [z0, z1] of [[9, 13.4], [17.4, 20.6]]) h += lathe(g, cu, cv, [[z0 * k, r(z0)], [z1 * k, r(z1)]], c.accent, 0.9);
        S.add(cu - 0.13 * k, cv - 0.13 * k, cu + 0.13 * k, cv + 0.13 * k, 0, H, h + flatE(g, cu, cv, H, r(26.4), shade(c.main, 0.2), 1));
      };
      cone(0.3, 0.72, 1);
      cone(0.72, 0.66, 0.86);
      return S.out();
    },
  },
};

/* ------------------------------------------------------------------ */
/* Dinding & lantai khusus ruangan                                      */
/* ------------------------------------------------------------------ */

const { onWall, WALL_H } = WALL_KIT;
const WALL_KEYS = ['cermingym', 'papanperkakas'];
const FLOOR_KEYS = ['karetgym', 'semenbengkel'];

const wallPattern: WallPattern = (g, side, a, b, wall) => {
  if (!WALL_KEYS.includes(wall.key)) return '';
  const L = side === 'L', k = Math.min(1, g.s), WH = WALL_H;
  const P2 = (u: number, v: number): Pt => { const p = onWall(g, side, u); return [p[0], p[1] - v]; };
  const quad = (u0: number, u1: number, v0: number, v1: number) => pathD([P2(u0, v0), P2(u1, v0), P2(u1, v1), P2(u0, v1)]);
  const lit = (col: string, t = 0.3) => (L ? col : shade(col, t));
  let o = '';
  if (wall.key === 'cermingym') {
    // dua garis atlet di dekat plafon, lis toska bergaris oranye di atas plint
    o += `<path d="${quad(a, b, 122, 131)}" fill="${lit(wall.accent, 0.22)}"/><path d="${quad(a, b, 134.5, 138.5)}" fill="${lit('#3FA7A0', 0.28)}"/>`;
    o += `<path d="${quad(a, b, 26, 36)}" fill="${lit('#3FA7A0', 0.28)}"/><path d="${quad(a, b, 36, 39.4)}" fill="${lit(wall.accent, 0.22)}"/><path d="${seg(P2(a, 39.4), P2(b, 39.4))}" stroke="${INK}" stroke-width="1" stroke-opacity=".4"/>`;
    // cermin besar per petak (dipotong bentang dinding), kilau miring
    let glass = '', glint = '';
    for (let u = Math.floor(a + 1e-6); u < b - 1e-6; u++) {
      const u0 = Math.max(a, u + 0.06), u1 = Math.min(b, u + 0.94);
      if (u1 - u0 < 0.12) continue;
      glass += quad(u0, u1, 46, 112);
      for (const [t0, wd] of [[0.16, 0.1], [0.32, 0.045]]) { const g0 = u + t0, g1 = g0 + wd; if (g0 >= u0 && g1 + 0.24 <= u1) glint += pathD([P2(g0, 54), P2(g1, 54), P2(g1 + 0.24, 104), P2(g0 + 0.24, 104)]); }
    }
    if (glass) o += `<path d="${glass}" fill="${lit('#CBE6F0', 0.3)}" stroke="${lit('#B98552', 0.2)}" stroke-width="${f1(2.4 * k)}" stroke-linejoin="round"/>`;
    if (glint) o += `<path d="${glint}" fill="#FFFFFF" opacity=".55"/>`;
    // palang pegangan kayu berbraket
    const rail = seg(P2(a, 63), P2(b, 63));
    let br = '';
    for (let u = Math.ceil(a - 1e-6); u <= b + 1e-6; u++) { const q = P2(u, 63); br += `M${f1(q[0])} ${f1(q[1] + 5 * k)}v${f1(-5 * k)}`; }
    o += (br ? `<path d="${br}" stroke="${lit('#8E99A8', 0.2)}" stroke-width="${f1(2.2 * k)}" stroke-linecap="round"/>` : '')
      + `<path d="${rail}" stroke="${INK}" stroke-width="${f1(5.4 * k)}" stroke-linecap="round"/><path d="${rail}" stroke="${lit('#D2A15E', 0.2)}" stroke-width="${f1(3.2 * k)}" stroke-linecap="round"/>`;
    return o;
  }
  // papan perkakas: garis siar blok, pita kuning-hitam di bawah, papan kayu berlubang, perkakas tergantung
  let ln = seg(P2(a, 120), P2(b, 120)) + seg(P2(a, 136), P2(b, 136));
  for (let n = Math.ceil(a / 0.5 - 1e-6); n * 0.5 < b - 1e-6; n++) { const u = n * 0.5; if (u > a + 1e-6) ln += seg(P2(u, n % 2 ? 120 : 136), P2(u, n % 2 ? 136 : WH - 1)) + (n % 2 ? '' : seg(P2(u, 108), P2(u, 120))); }
  o += `<path d="${ln}" stroke="${lit(shade(wall.main, -0.17), 0.3)}" stroke-width="${f1(1.2 * k)}" fill="none"/>`;
  o += `<path d="${quad(a, b, 26, 40)}" fill="${lit(wall.accent, 0.25)}"/>`;
  let hz = '';
  for (let n = Math.ceil(a / 0.3 - 1e-6); (n + 1) * 0.3 <= b + 1e-6; n++) { const u = n * 0.3; hz += pathD([P2(u, 26), P2(u + 0.13, 26), P2(u + 0.26, 40), P2(u + 0.13, 40)]); }
  if (hz) o += `<path d="${hz}" fill="${lit('#3B3F55', 0.12)}"/>`;
  o += `<path d="${seg(P2(a, 40), P2(b, 40))}" stroke="${INK}" stroke-width="1" stroke-opacity=".45"/>`;
  o += `<path d="${quad(a, b, 52, 108)}" fill="${lit('#D9B983', 0.22)}" stroke="${INK}" stroke-width="1" stroke-opacity=".5"/>`;
  let holes = '';
  for (let n = Math.ceil(a / 0.2 - 1e-6); n * 0.2 < b - 0.05; n++) { const u = n * 0.2 + 0.1; if (u < a + 0.04 || u > b - 0.04) continue; for (const v of [59, 70, 81, 92, 103]) { const q = P2(u, v); holes += `M${f1(q[0])} ${f1(q[1])}h0`; } }
  if (holes) o += `<path d="${holes}" stroke="${lit('#9C7037', 0.2)}" stroke-width="${f1(1.6 * k)}" stroke-linecap="round"/>`;
  const gk = { ...g, s: 1 } as IsoCtx;
  for (let n = Math.ceil((a + 0.3) / 0.62 - 1e-6); n * 0.62 + 0.32 <= b + 1e-6; n++) {
    const u = n * 0.62, sx = L ? -1 : 1;
    const m = (hx: number, vy: number) => P2(u + (sx * hx * k) / (32 * g.s), 80 + vy * k);
    o += `<g opacity="${L ? 0.92 : 1}">${TOOLS[((n % 4) + 4) % 4](m, gk, k)}</g>`;
  }
  return o;
};

const floorPattern: FloorPattern = (g, floor, i, j, edit) => {
  if (!FLOOR_KEYS.includes(floor.key)) return '';
  const s = g.s, q = (u: number, v: number) => g.iso(i + u, j + v), pe = ' pointer-events="none"', sw = f1(Math.min(1, s));
  const tile = P([q(0, 0), q(1, 0), q(1, 1), q(0, 1)]);
  const R = (n: number) => rnd(i * 31.7 + j * 17.3 + n * 7.1);
  if (floor.key === 'karetgym') {
    // ubin karet dua rona, tepi miring, serpihan warna
    const col = (i + j) % 2 ? floor.main : shade(floor.main, -0.08);
    let o = `<polygon points="${tile}" fill="${col}" stroke="${shade(floor.main, -0.26)}" stroke-width="1"${pe}/>`;
    if (edit) return o;
    o += `<path d="${pathD([q(0.05, 0.05), q(0.95, 0.05), q(0.95, 0.95), q(0.05, 0.95)])}" fill="none" stroke="${shade(col, 0.16)}" stroke-width="${sw}" opacity=".7"${pe}/>`;
    const cols = [floor.accent, '#FFFFFF', '#F28C6A'], dd = ['', '', ''];
    for (let n = 0; n < 7; n++) { const c = q(0.1 + 0.8 * R(n), 0.1 + 0.8 * R(n + 20)), r = (0.8 + R(n + 40) * 0.55) * s; dd[n % 3] += ellD(c[0], c[1], r, r * 0.55); }
    return o + dd.map((p, n) => `<path d="${p}" fill="${cols[n]}" opacity=".72"${pe}/>`).join('');
  }
  // semen bengkel: pelat semen, garis parkir kuning tiap tiga petak (di tengah petak), bintik, noda oli & retak halus
  let o = `<polygon points="${tile}" fill="${shade(floor.main, (R(1) - 0.5) * 0.07)}" stroke="${shade(floor.main, -0.16)}" stroke-width="1"${pe}/>`;
  if (i % 3 === 1) o += `<path d="${pathD([q(0.455, 0), q(0.545, 0), q(0.545, 1), q(0.455, 1)])}" fill="${floor.accent}" stroke="${shade(floor.accent, -0.25)}" stroke-width="${f1(0.6 * Math.min(1, s))}"${pe}/>`;
  if (edit) return o;
  let sp = '', sp2 = '';
  for (let n = 0; n < 6; n++) { const c = q(0.14 + 0.76 * R(n + 3), 0.1 + 0.8 * R(n + 13)), r = (0.7 + R(n + 23) * 0.6) * s; if (n % 2) sp += ellD(c[0], c[1], r, r * 0.55); else sp2 += ellD(c[0], c[1], r, r * 0.55); }
  o += `<path d="${sp}" fill="${shade(floor.main, -0.2)}" opacity=".7"${pe}/><path d="${sp2}" fill="${shade(floor.main, 0.35)}" opacity=".8"${pe}/>`;
  const kind = Math.floor(R(31) * 9);
  if (kind === 0) {
    const c = q(0.3 + R(32) * 0.4, 0.3 + R(33) * 0.4), r = (5 + R(34) * 3) * s;
    o += `<path d="${ellD(c[0], c[1], r, r * 0.5)}${ellD(c[0] + r * 0.9, c[1] + r * 0.2, r * 0.45, r * 0.22)}" fill="#2F3345" opacity=".2"${pe}/>`;
  } else if (kind === 4) {
    const p0 = q(0.2, 0.3 + R(35) * 0.3), p1 = q(0.45, 0.5), p2 = q(0.6, 0.42 + R(36) * 0.2), p3 = q(0.85, 0.66);
    o += `<path d="${pathD([p0, p1, p2, p3], false)}" fill="none" stroke="${shade(floor.main, -0.3)}" stroke-width="${f1(0.8 * Math.min(1, s))}" stroke-linejoin="round" opacity=".7"${pe}/>`;
  }
  return o;
};

registerSurfaces(
  {
    cermingym: { label: 'Cermin sanggar olahraga', colors: { main: '#EAF3EC', accent: '#F2994A' } },
    papanperkakas: { label: 'Papan perkakas bengkel', colors: { main: '#D9D4C7', accent: '#F2C14E' } },
  },
  {
    karetgym: { label: 'Karet olahraga berserpih', colors: { main: '#7C9CB0', accent: '#F2C14E' } },
    semenbengkel: { label: 'Semen bengkel bergaris parkir', colors: { main: '#BFC3C7', accent: '#F2C14E' } },
  },
  wallPattern,
  floorPattern,
);

/* ------------------------------------------------------------------ */
/* Ikon ruangan (dinding, lantai & mebel khas di ruang mini)            */
/* ------------------------------------------------------------------ */

registerRoomLooks({
  ruangolahraga: { label: 'Ruang Olahraga', colors: { main: '#EAF3EC', accent: '#7C9CB0' }, wall: 'cermingym', floor: 'karetgym', furn: { key: 'lokeratlet', w: 1, d: 1 } },
  garasibengkel: { label: 'Garasi & Bengkel', colors: { main: '#D9D4C7', accent: '#BFC3C7' }, wall: 'papanperkakas', floor: 'semenbengkel', furn: { key: 'kerucutparkir', w: 1, d: 1 } },
});

registerArt({}, { ...OLAHRAGA, ...GARASI, ...HOBI, ...KHAS });

/** kunci gambar paket konten 30 per kelompok (untuk uji & galeri) */
export const RUMAH_HOBI_ART = {
  olahraga: Object.keys(OLAHRAGA),
  garasi: Object.keys(GARASI),
  hobi: Object.keys(HOBI),
  khas: Object.keys(KHAS),
  wallpaper: WALL_KEYS,
  floor: FLOOR_KEYS,
  room: ['ruangolahraga', 'garasibengkel'],
};
/** tinggi dudukan mebel yang dinaiki pet dengan pose duduk (= ACTIVITY_ANIMS.duduk.lift) */
export const RUMAH_HOBI_SEAT = SEAT;
