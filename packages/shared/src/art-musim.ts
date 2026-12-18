// Gambar paket konten 27 (musim liburan akhir tahun): Set Natal Hangat & Set Malam Tahun Baru (Mutiara),
// barang koin Butik (kupluk pompom, sweter kepingan salju, topi kerucut, kacamata kembang api) & Pasar Pagi
// (kue putri salju). Orisinal: garis INK, isian datar, warna bisa diganti dari admin. Tanpa tokoh & tanpa simbol
// keagamaan: cemara berlampu, rajutan, kepingan salju, kue kering di toples, jam hitung mundur, balon, bola disko
// bambu, tirai lampu, konfeti.
//
// 4 arah: mebel memakai "scene" (SCENE_KIT, art-toko3.ts) jadi urutan tumpuk benar dari depan maupun belakang; hiasan
// yang hanya ada di sisi depan (muka jam, motif bantal) dicek dengan g.back. Lampu berkelip memakai kelas kb-kelip
// (CSS game) dan glow (Room.svelte); semuanya diam bila Kurangi animasi.
import {
  INK, P, shade, registerArt, registerWear, registerSurfaces, natalBulb, WALL_KIT, C3, f1, at3, rk, inkLine, thinLine, prism, lathe, flatE, onY, discPts, glowC,
  type IsoCtx, type FurnDef, type IconDef, type WallPattern, type FloorPattern,
} from './art';
import { SCENE_KIT } from './art-toko3';
import { starPath } from './art-akhirtahun';

const { scene, faces, rect } = SCENE_KIT;
type Pt = number[];
type Scene = ReturnType<typeof scene>;

const f2 = (v: number) => Math.round(v * 100) / 100;
const GOLD = '#F2C94C';
const PINE = '#2E7A55';
const KNIT_RED = '#C8463D';
const CREAM = '#F4EBD8';
const NAVY = '#2C3A6B';
const SILVER = '#D9DEE6';
/** warna lampu hias & konfeti */
const LAMPU = ['#E0583F', GOLD, '#7FC4E8', '#E7A1C9', '#FFF3C4', '#8FD3A7'];
const KONFETI = [GOLD, '#E86A92', '#7FD0E8', '#FFFDF7', '#8FD3A7'];

/* ------------------------------------------------------------------ */
/* Bantuan kecil                                                         */
/* ------------------------------------------------------------------ */

const seg = (a: Pt, b: Pt) => `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}`;
const pathD = (pts: Pt[], close = true) => `M${P(pts).replace(/ /g, 'L')}${close ? 'Z' : ''}`;
/** <g> di titik layar (x, y) dengan skala k (gambar "papan" yang selalu menghadap kamera) */
const atXY = (x: number, y: number, k: number, inner: string) => `<g transform="translate(${f1(x)} ${f1(y)}) scale(${f2(k)})">${inner}</g>`;
/** bohlam kecil berkelip (titik layar) */
const kelip = (x: number, y: number, r: number, c: string, i: number, sw = 0.9) =>
  `<g class="kb-kelip" style="animation-delay:-${f2((i * 0.41) % 1.6)}s"><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r * 2)}" fill="${c}" opacity=".28"/><circle cx="${f1(x)}" cy="${f1(y)}" r="${f1(r)}" fill="${c}" stroke="${INK}" stroke-width="${f1(sw)}"/></g>`;

/**
 * Kepingan salju enam cabang sebagai path garis. m memetakan titik bidang (a, b) ke layar, jadi sama untuk kepingan
 * tegak (papan) maupun yang rebah di lantai (lewat g.iso).
 */
function flakeMap(m: (a: number, b: number) => Pt, r: number, rot = 0) {
  let d = '';
  const o = m(0, 0);
  for (let k = 0; k < 6; k++) {
    const a = ((rot + k * 60) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
    const q = (t: number, off: number) => m(ca * t - sa * off, sa * t + ca * off);
    const e = q(r, 0), b = q(r * 0.55, 0), l = q(r * 0.84, r * 0.26), rr = q(r * 0.84, -r * 0.26);
    d += seg(o, e) + `M${f1(l[0])} ${f1(l[1])}L${f1(b[0])} ${f1(b[1])}L${f1(rr[0])} ${f1(rr[1])}`;
  }
  return d;
}
const flake = (cx: number, cy: number, r: number, rot = 0) => flakeMap((a, b) => [cx + a, cy + b], r, rot);

/**
 * Sisi tegak alas segi-banyak yang menghadap kamera (logika sama dengan prism): fungsi titik (t sepanjang sisi, z) &
 * titik ujung alasnya, untuk corak di sisi itu (renda taplak, pita kado).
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

/** kado isometrik kecil (balok + pita di sisi yang terlihat + simpul) sebagai satu bagian scene */
const WRAPS: [string, string][] = [[KNIT_RED, GOLD], [PINE, '#FFFDF7'], ['#F2C94C', KNIT_RED], ['#3F6FBF', '#FFFDF7'], ['#FFFDF7', KNIT_RED]];
function kadoIso(S: Scene, g: IsoCtx, u: number, v: number, sz: number, h: number, i: number) {
  const [b, r] = WRAPS[i % WRAPS.length], s = g.s;
  const base = rect(u, v, sz, sz);
  let o = prism(g, base, 0, h, C3(b), 1.3);
  for (const side of seenSides(g, base, 0)) o += g.poly([side.at(0.44, 0), side.at(0.56, 0), side.at(0.56, h), side.at(0.44, h)], shade(r, -0.08), 0.7);
  const A = (a: number, c: number) => at3(g, u + a * sz, v + c * sz, h);
  o += g.poly([A(0.44, 0), A(0.56, 0), A(0.56, 1), A(0.44, 1)], r, 0.7) + g.poly([A(0, 0.44), A(1, 0.44), A(1, 0.56), A(0, 0.56)], r, 0.7);
  const [tx, ty] = A(0.5, 0.5);
  o += `<path d="M${f1(tx)} ${f1(ty)}c${f1(-4 * s)} ${f1(-6 * s)} ${f1(-10 * s)} ${f1(-4 * s)} ${f1(-7 * s)} 0c${f1(2 * s)} ${f1(2 * s)} ${f1(5 * s)} 0 ${f1(7 * s)} 0c${f1(2 * s)} 0 ${f1(5 * s)} ${f1(2 * s)} ${f1(7 * s)} 0c${f1(3 * s)} ${f1(-4 * s)} ${f1(-3 * s)} ${f1(-6 * s)} ${f1(-7 * s)} 0Z" fill="${r}" stroke="${INK}" stroke-width="${f1(1.1 * s)}" stroke-linejoin="round"/>`;
  S.add(u, v, u + sz, v + sz, 0, h + 6, o);
}

/** bantal empuk tegak di bidang (m: px ke samping, px ke atas), lebar ±hw, tinggi hh */
function pillowPath(m: (hx: number, vy: number) => Pt, hw: number, hh: number) {
  const p = (a: number, b: number) => { const q = m(a, b); return `${f1(q[0])} ${f1(q[1])}`; };
  return `M${p(-hw, 0)}Q${p(0, 2.6)} ${p(hw, 0)}Q${p(hw + 2.6, hh / 2)} ${p(hw, hh)}Q${p(0, hh - 2.6)} ${p(-hw, hh)}Q${p(-hw - 2.6, hh / 2)} ${p(-hw, 0)}Z`;
}

/* ------------------------------------------------------------------ */
/* Pohon cemara besar (px lokal: kaki di 0,0, tinggi ±160)              */
/* ------------------------------------------------------------------ */

const TIERS = [
  { y0: -34, y1: -96, w: 114 },
  { y0: -68, y1: -122, w: 94 },
  { y0: -98, y1: -142, w: 72 },
  { y0: -122, y1: -150, w: 48 },
];
/** satu tingkat daun: alas bergelombang, sisi sedikit cekung ke puncak */
function tierPath(y0: number, y1: number, w: number) {
  const h = w / 2, n = 6, st = w / n, cy = y0 + (y1 - y0) * 0.45;
  let d = `M${f1(-h)} ${f1(y0)}`;
  for (let k = 0; k < n; k++) d += `Q${f1(-h + st * k + st / 2)} ${f1(y0 + 7)} ${f1(-h + st * (k + 1))} ${f1(y0)}`;
  return d + `Q${f1(h * 0.42)} ${f1(cy)} 0 ${f1(y1)}Q${f1(-h * 0.42)} ${f1(cy)} ${f1(-h)} ${f1(y0)}Z`;
}
/** salju tipis di ujung-ujung dahan (selang-seling) */
function tierSnow(y0: number, w: number, odd: number) {
  const h = w / 2, n = 6, st = w / n;
  let d = '';
  for (let k = odd; k < n; k += 2) { const a = -h + st * k + 2.2, b = -h + st * (k + 1) - 2.2; d += `M${f1(a)} ${f1(y0 + 1.2)}Q${f1((a + b) / 2)} ${f1(y0 + 6.2)} ${f1(b)} ${f1(y0 + 1.2)}`; }
  return `<path d="${d}" fill="none" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round"/>`;
}
/** untaian lampu melengkung (dari a ke b, melendut sag) */
function untai(xa: number, ya: number, xb: number, yb: number, sag: number, i0: number, n = 6) {
  const pts: Pt[] = [];
  for (let k = 0; k <= n; k++) { const t = k / n; pts.push([xa + (xb - xa) * t, ya + (yb - ya) * t + Math.sin(t * Math.PI) * sag]); }
  let o = `<path d="M${pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join('L')}" fill="none" stroke="${INK}" stroke-width="1.1" opacity=".75"/>`;
  pts.slice(1, -1).forEach((p, k) => (o += kelip(p[0], p[1] + 2.4, 2.7, LAMPU[(i0 + k) % LAMPU.length], i0 + k)));
  return o;
}
/** rumbai emas (tinsel) melengkung */
function rumbai(xa: number, ya: number, xb: number, yb: number, sag: number) {
  let d = '', ticks = '';
  for (let k = 0; k <= 12; k++) {
    const t = k / 12, x = xa + (xb - xa) * t, y = ya + (yb - ya) * t + Math.sin(t * Math.PI) * sag;
    d += `${k ? 'L' : 'M'}${f1(x)} ${f1(y)}`;
    ticks += `M${f1(x - 1.6)} ${f1(y - 1.8)}L${f1(x + 1.6)} ${f1(y + 1.8)}`;
  }
  return `<path d="${d}" fill="none" stroke="${INK}" stroke-width="4.6" stroke-linecap="round" opacity=".55"/><path d="${d}" fill="none" stroke="${GOLD}" stroke-width="3" stroke-linecap="round"/><path d="${ticks}" stroke="#FFF6C9" stroke-width="1.1"/>`;
}
const bola = (x: number, y: number, c: string, r = 4.4) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${INK}" stroke-width="1.4"/><circle cx="${f1(x - r * 0.32)}" cy="${f1(y - r * 0.32)}" r="${f1(r * 0.28)}" fill="#FFFFFF" opacity=".75"/>`;
/** bintang anyaman bambu (krem bergaris dalam) */
const bintangAnyam = (x: number, y: number, r: number) =>
  `<path d="${starPath(x, y, r)}" fill="#F1D9A6" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round"/><path d="${starPath(x, y, r * 0.5)}" fill="none" stroke="#B9853F" stroke-width="1"/>`;
const pitaMerah = (x: number, y: number) =>
  `<path d="M${x} ${y}l-5 -3v6Zm0 0l5 -3v6Z" fill="${KNIT_RED}" stroke="${INK}" stroke-width="1.1" stroke-linejoin="round"/><path d="M${x} ${y}l-2.4 5M${x} ${y}l2.4 5" stroke="${KNIT_RED}" stroke-width="1.8" stroke-linecap="round"/>`;

/** pohon cemara besar berhias, keranjang bambu & pita kain (px lokal) */
export function cemaraBesarLocal(c: { main: string; accent: string } = { main: PINE, accent: GOLD }) {
  const fills = [shade(c.main, -0.16), c.main, shade(c.main, 0.07), shade(c.main, 0.14)];
  const decor = [
    () => untai(-47, -57, 46, -43, 6, 0, 7) + bola(-34, -44, KNIT_RED) + bola(-12, -52, c.accent) + bola(12, -45, '#3F6FBF') + bola(36, -48, KNIT_RED, 4) + bintangAnyam(-20, -40, 6.2) + bintangAnyam(26, -38, 5.6) + pitaMerah(0, -41),
    () => rumbai(-38, -76, 36, -88, 5) + bola(-24, -82, '#3F6FBF', 4) + bola(4, -76, KNIT_RED) + bola(24, -80, c.accent, 4) + bintangAnyam(-8, -88, 5.4),
    () => untai(-28, -104, 27, -113, 4, 3, 5) + bola(-12, -105, c.accent, 3.8) + bola(14, -106, KNIT_RED, 3.6) + pitaMerah(2, -113),
    () => rumbai(-16, -128, 15, -136, 3) + bola(-6, -131, KNIT_RED, 3.2) + bola(8, -128, '#3F6FBF', 3),
  ];
  let o = '';
  TIERS.forEach((t, i) => {
    o += `<path d="${tierPath(t.y0, t.y1, t.w)}" fill="${fills[i]}" stroke="${INK}" stroke-width="2.4" stroke-linejoin="round"/>` + tierSnow(t.y0, t.w, i % 2);
    // keranjang bambu digambar setelah tingkat pertama: menutup pangkal daun
    if (i === 0) {
      o += `<path d="M-27 -26H27L22.5 -3Q0 2 -22.5 -3Z" fill="#D2A15E" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/>`;
      let wv = '';
      for (const [y, off] of [[-21, 0], [-14, 3], [-7.5, 0]]) for (let x = -22 + off; x <= 22; x += 6) wv += `M${x} ${y - 2.6}v5.2`;
      o += `<path d="M-25 -17.5H25M-23.8 -10.8H23.8" stroke="#9C7037" stroke-width="1.2"/><path d="${wv}" stroke="#B5833F" stroke-width="2" stroke-linecap="round"/>`;
      o += `<rect x="-31" y="-31" width="62" height="7" rx="3.5" fill="#B9853F" stroke="${INK}" stroke-width="2"/>`;
      o += `<path d="M-25.6 -16H25.6L25 -12.5H-25Z" fill="${KNIT_RED}" stroke="${INK}" stroke-width="1.2"/>` + pitaMerah(0, -14);
    }
    o += decor[i]();
  });
  // bintang emas di puncak, bersinar pelan
  o += `<g class="kb-kelip" style="animation-delay:-.5s"><circle cx="0" cy="-150" r="13" fill="${c.accent}" opacity=".3"/></g><path d="${starPath(0, -150, 9.5)}" fill="${c.accent}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="M-2 -153l1.6 -3" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" opacity=".8"/>`;
  return o;
}

/* ------------------------------------------------------------------ */
/* Mebel                                                                */
/* ------------------------------------------------------------------ */

const FURN_MUSIM: Record<string, FurnDef> = {
  /* ---------------- Set Natal Hangat ---------------- */
  cemarabesar: {
    label: 'Pohon cemara besar',
    colors: { main: PINE, accent: GOLD },
    draw(g, x, y, w, d, c) {
      const S = scene(g), k = Math.min(w, d) / 2, p = g.iso(x + w / 2, y + d / 2), R = rk(g) * k;
      S.add(x, y, x + w, y + d, 0, 0, `<ellipse cx="${f1(p[0])}" cy="${f1(p[1])}" rx="${f1(R * 0.82)}" ry="${f1(R * 0.41)}" fill="${INK}" opacity=".13"/>`);
      // kanopi tembus pandang bila ada pet / benda di belakangnya
      S.add(x + 0.3 * w, y + 0.3 * d, x + 0.7 * w, y + 0.7 * d, 0, 160, `<g class="canopy">${atXY(p[0], p[1], g.s * k, cemaraBesarLocal({ main: c.main, accent: c.accent }))}</g>`);
      // kado di depan pohon (dari belakang: tertutup pohon)
      kadoIso(S, g, x + 0.31 * w, y + 0.74 * d, 0.36 * k, 13, 0);
      kadoIso(S, g, x + 0.75 * w, y + 0.32 * d, 0.32 * k, 11, 1);
      kadoIso(S, g, x + 0.72 * w, y + 0.7 * d, 0.28 * k, 9, 2);
      return S.out();
    },
  },
  sofarajut: {
    label: 'Sofa rajut',
    colors: { main: '#3F7A5A', accent: CREAM },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z);
      const up = C3(c.main), soft = C3(shade(c.main, 0.1)), wood = C3('#7A4A2A');
      const B0 = 0.1, B1 = 0.4, F = d - 0.08, ZB = 44;
      for (const [a, b] of [[0.1, 0.14], [w - 0.18, 0.14], [0.1, d - 0.2], [w - 0.18, d - 0.2]]) S.box(x + a, y + b, 0, 0.08, 0.08, 6, wood, '', 1.1);
      // sandaran + selimut rajut tersampir (menjuntai ke sisi yang terlihat)
      {
        const tu0 = w * 0.54, tu1 = w * 0.82, zt = ZB + 0.6;
        let thr = g.poly([A(tu0, B0 - 0.02, zt), A(tu1, B0 - 0.02, zt), A(tu1, B1 + 0.02, zt), A(tu0, B1 + 0.02, zt)], c.accent, 1.2);
        const V = g.back ? B0 - 0.02 : B1 + 0.02, zb = g.back ? 12 : 22;
        const m = (t: number, z: number) => A(tu0 - 0.02 + (tu1 - tu0 + 0.04) * t, V, z);
        thr += g.poly([A(tu0, V, zt), A(tu1, V, zt), m(1, zb), m(0, zb)], shade(c.accent, -0.06), 1.2);
        // pilinan rajut (kabel) tegak & rumbai di ujung
        let cab = '', fr = '';
        for (const t of [0.22, 0.5, 0.78]) for (let z = zt - 4; z > zb + 3; z -= 4.2) { const a = m(t - 0.07, z + 1.6), b = m(t, z - 0.6), e = m(t + 0.07, z + 1.6); cab += `M${f1(a[0])} ${f1(a[1])}L${f1(b[0])} ${f1(b[1])}L${f1(e[0])} ${f1(e[1])}`; }
        for (let t = 0.06; t < 1; t += 0.11) fr += seg(m(t, zb), m(t + 0.01, zb - 5));
        thr += `<path d="${cab}" fill="none" stroke="${shade(c.accent, -0.22)}" stroke-width="${f1(1.1 * s)}" stroke-linejoin="round"/><path d="${fr}" stroke="${shade(c.accent, -0.12)}" stroke-width="${f1(1.6 * s)}" stroke-linecap="round"/>`;
        // kancing jok di sandaran depan
        let btn = '';
        if (!g.back) for (const u of [w * 0.2, w * 0.36]) { const q = A(u, B1, 32); btn += `<circle cx="${f1(q[0])}" cy="${f1(q[1])}" r="${f1(1.6 * s)}" fill="${shade(c.main, -0.3)}"/>`; }
        S.box(x + 0.06, y + B0, 6, w - 0.12, B1 - B0, ZB - 6, up, btn + thr);
      }
      // dudukan & lengan (di depan sandaran, tidak saling menembus)
      S.box(x + 0.06, y + B1, 6, 0.26, F - B1, 22, up);
      S.box(x + w - 0.32, y + B1, 6, 0.26, F - B1, 22, up);
      S.box(x + 0.32, y + B1, 6, w - 0.64, F - B1, 12, up);
      const cw = (w - 0.64) / 2 - 0.02;
      S.box(x + 0.33, y + B1 + 0.02, 18, cw, F - B1 - 0.06, 6, soft);
      S.box(x + 0.35 + cw + 0.02, y + B1 + 0.02, 18, cw - 0.02, F - B1 - 0.06, 6, soft);
      // dua bantal kecil bersandar: merah berkepingan salju & krem bergaris zig-zag hijau
      const Y = y + B1 + 0.06;
      for (const [cu, fill, motif] of [[x + w * 0.3, KNIT_RED, 'salju'], [x + w * 0.7, c.accent, 'zigzag']] as [number, string, string][]) {
        const m = onY(g, Y, cu, 24);
        let h = `<path d="${pillowPath(m, 9, 17)}" fill="${fill}" stroke="${INK}" stroke-width="${f1(1.4 * s)}" stroke-linejoin="round"/>`;
        if (!g.back) {
          if (motif === 'salju') h += `<path d="${flakeMap((a, b) => m(a, 8.5 + b), 5.6)}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.3 * s)}" stroke-linecap="round"/>`;
          else {
            let z = '';
            for (const vy of [5, 12]) { const pts: Pt[] = []; for (let i = 0; i <= 6; i++) pts.push(m(-8 + i * (16 / 6), vy + (i % 2 ? 2 : 0))); z += pathD(pts, false); }
            h += `<path d="${z}" fill="none" stroke="#3F7A5A" stroke-width="${f1(1.6 * s)}" stroke-linejoin="round"/>`;
          }
        }
        S.add(cu - 0.32, Y - 0.01, cu + 0.32, Y + 0.05, 24, 42, h);
      }
      return S.out();
    },
  },
  mejakue: {
    label: 'Meja kue Natal',
    colors: { main: '#A8703F', accent: KNIT_RED },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), dk = C3(shade(c.main, -0.15)), T = 28;
      for (const [a, b] of [[0.16, 0.18], [w - 0.24, 0.18], [0.16, d - 0.26], [w - 0.24, d - 0.26]]) S.box(x + a, y + b, 0, 0.08, 0.08, T - 8, dk);
      // taplak renda krem menjuntai + taplak tengah merah
      {
        const u0 = 0.08, u1 = w - 0.08, v0 = 0.1, v1 = d - 0.1, rv0 = 0.36 * d, rv1 = 0.64 * d;
        const base = [[x + u0, y + v0], [x + u1, y + v0], [x + u1, y + v1], [x + u0, y + v1]];
        let cloth = prism(g, base, T - 8, 9, ['#FFFDF7', '#F1E9D8', '#E2D6C0'], 1.3);
        for (const side of seenSides(g, base, T - 8)) {
          // renda: lengkung kecil di tepi bawah & lubang-lubang
          const n = Math.max(6, Math.round(Math.hypot(side.b[0] - side.a[0], side.b[1] - side.a[1]) * 9));
          let lace = '', holes = '';
          for (let i = 0; i < n; i++) {
            const a = side.at(i / n, T - 8), b = side.at((i + 1) / n, T - 8), m = side.at((i + 0.5) / n, T - 8);
            lace += `M${f1(a[0])} ${f1(a[1])}Q${f1(m[0])} ${f1(m[1] + 5 * s)} ${f1(b[0])} ${f1(b[1])}`;
            const hp = side.at((i + 0.5) / n, T - 4.5);
            holes += `M${f1(hp[0] - 1.1 * s)} ${f1(hp[1])}a${f1(1.1 * s)} ${f1(1.1 * s)} 0 1 0 ${f1(2.2 * s)} 0a${f1(1.1 * s)} ${f1(1.1 * s)} 0 1 0 ${f1(-2.2 * s)} 0Z`;
          }
          cloth += `<path d="${lace}" fill="#FFFDF7" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/><path d="${holes}" fill="#D9CCB2"/>`;
          // ujung taplak tengah merah menjuntai di sisi pendek
          if (Math.abs(side.a[0] - side.b[0]) < 1e-6) {
            const t0 = (y + rv0 - side.a[1]) / (side.b[1] - side.a[1]), t1 = (y + rv1 - side.a[1]) / (side.b[1] - side.a[1]);
            cloth += g.poly([side.at(t0, T + 1.05), side.at(t1, T + 1.05), side.at(t1, T - 10), side.at(t0, T - 10)], shade(c.accent, -0.08), 1);
            cloth += `<path d="${seg(side.at(t0, T - 7), side.at(t1, T - 7))}" stroke="${GOLD}" stroke-width="${f1(1.4 * s)}"/>`;
          }
        }
        cloth += g.poly([A(u0, rv0, T + 1.05), A(u1, rv0, T + 1.05), A(u1, rv1, T + 1.05), A(u0, rv1, T + 1.05)], c.accent, 1);
        cloth += `<path d="${seg(A(u0, rv0 + 0.04, T + 1.1), A(u1, rv0 + 0.04, T + 1.1))}${seg(A(u0, rv1 - 0.04, T + 1.1), A(u1, rv1 - 0.04, T + 1.1))}" stroke="${GOLD}" stroke-width="${f1(1.2 * s)}"/>`;
        S.add(x + u0, y + v0, x + u1, y + v1, T - 8, T + 1, cloth);
      }
      const Z = T + 1.1;
      // toples kaca: nastar (tutup merah) & putri salju (tutup hijau)
      const toples = (cu: number, cv: number, lid: string, isi: 'nastar' | 'salju') => {
        const r = 0.13, [cx, cy] = A(cu, cv, Z), R = r * rk(g);
        let h = lathe(g, x + cu, y + cv, [[Z, r], [Z + 15, r]], '#E4F1F6', 1.2);
        for (let i = 0; i < 7; i++) {
          const px = cx + (((i * 5) % 7) / 6 - 0.5) * R * 1.4, py = cy - (2.6 + (i % 3) * 4 + (i > 4 ? 2 : 0)) * s;
          h += isi === 'nastar'
            ? `<circle cx="${f1(px)}" cy="${f1(py)}" r="${f1(2.6 * s)}" fill="#E9B949" stroke="${INK}" stroke-width="${f1(0.7 * s)}"/><path d="M${f1(px - 0.8 * s)} ${f1(py - 2.4 * s)}l${f1(0.8 * s)} ${f1(-1.3 * s)}l${f1(0.8 * s)} ${f1(1.3 * s)}" stroke="#6B4A2B" stroke-width="${f1(0.8 * s)}" fill="none"/>`
            : `<path d="M${f1(px - 3 * s)} ${f1(py + 0.6 * s)}Q${f1(px)} ${f1(py - 3.4 * s)} ${f1(px + 3 * s)} ${f1(py + 0.6 * s)}Q${f1(px)} ${f1(py - 1 * s)} ${f1(px - 3 * s)} ${f1(py + 0.6 * s)}Z" fill="#FFFDF7" stroke="${INK}" stroke-width="${f1(0.7 * s)}"/>`;
        }
        h += thinLine([[cx - R * 0.62, cy - 3 * s], [cx - R * 0.62, cy - 12 * s]], '#FFFFFF', 1.6 * s, ' opacity=".8"');
        h += lathe(g, x + cu, y + cv, [[Z + 15, r + 0.012], [Z + 19, r + 0.012]], lid, 1.2) + flatE(g, x + cu, y + cv, Z + 19, r + 0.012, shade(lid, 0.12), 1.2);
        h += flatE(g, x + cu, y + cv, Z + 20.2, 0.035, GOLD, 1);
        S.add(x + cu - r, y + cv - r, x + cu + r, y + cv + r, Z, Z + 21, h);
      };
      toples(0.42, 0.5 * d, KNIT_RED, 'nastar');
      toples(w - 0.42, 0.5 * d, '#3F7A5A', 'salju');
      // piring lapis legit & cangkir teh
      {
        const pu = w / 2, pv = 0.6 * d;
        S.add(x + pu - 0.2, y + pv - 0.2, x + pu + 0.2, y + pv + 0.2, Z, Z + 0.5, flatE(g, x + pu, y + pv, Z, 0.2, '#FFFFFF', 1.2) + flatE(g, x + pu, y + pv, Z + 0.3, 0.13, '#F1ECE2', 0));
        for (const [du, dv] of [[-0.12, -0.04], [0.03, 0.02]]) {
          const u0 = x + pu + du, v0 = y + pv + dv, bs = rect(u0, v0, 0.1, 0.08);
          let l = prism(g, bs, Z + 0.5, 6, C3('#E9B949'), 1);
          for (const side of seenSides(g, bs, Z + 0.5)) for (const z of [Z + 2, Z + 3.6, Z + 5.2]) l += thinLine([side.at(0, z), side.at(1, z)], '#7A4A26', 0.9 * s);
          S.add(u0, v0, u0 + 0.1, v0 + 0.08, Z + 0.5, Z + 6.5, l);
        }
        const tu = w / 2 + 0.06, tv = 0.24 * d;
        let h = lathe(g, x + tu, y + tv, [[Z, 0.05], [Z + 6, 0.065]], '#FFFDF7', 1.1) + flatE(g, x + tu, y + tv, Z + 6, 0.065, '#B5652B', 1);
        const [hx, hy] = A(tu + 0.075, tv, Z + 3);
        h += `<path d="M${f1(hx)} ${f1(hy - 1.6 * s)}q${f1(3 * s)} ${f1(0.6 * s)} 0 ${f1(3.4 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(1.2 * s)}"/>`;
        S.add(x + tu - 0.07, y + tv - 0.07, x + tu + 0.07, y + tv + 0.07, Z, Z + 7, h);
      }
      return S.out();
    },
  },
  karpetsalju: {
    label: 'Karpet rajut kepingan salju',
    colors: { main: CREAM, accent: KNIT_RED },
    draw(g, x, y, w, d, c) {
      const s = g.s, cu = x + w / 2, cv = y + d / 2, R = (Math.min(w, d) / 2) * 0.94;
      const ring = (r: number, fill: string) => flatE(g, cu, cv, 0, r * R, fill, 0);
      // jahitan rajut: elips putus-putus mengikuti lingkaran
      const stitch = (r: number, col: string) => flatE(g, cu, cv, 0, r * R, 'none', 0, ` stroke="${col}" stroke-width="${f1(1.3 * s)}" stroke-dasharray="${f1(2.2 * s)} ${f1(2.2 * s)}"`);
      let o = flatE(g, cu, cv, 0, R + 0.03, INK, 0);
      o += ring(1, c.main) + stitch(0.92, shade(c.main, -0.14));
      o += ring(0.82, '#3F7A5A') + stitch(0.76, shade('#3F7A5A', 0.25));
      o += ring(0.7, c.main) + stitch(0.6, shade(c.main, -0.14));
      o += ring(0.5, c.accent) + stitch(0.44, shade(c.accent, 0.25));
      o += ring(0.38, c.main);
      // kepingan salju rebah di lantai: satu besar di tengah, enam kecil di lingkar krem
      let fl = flakeMap((a, b) => at3(g, cu + a, cv + b, 0.2), 0.3 * R, 0);
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + 0.3, mu = cu + Math.cos(ang) * 0.61 * R, mv = cv + Math.sin(ang) * 0.61 * R;
        fl += flakeMap((a, b) => at3(g, mu + a, mv + b, 0.2), 0.11 * R, k * 10);
      }
      o += `<path d="${fl}" fill="none" stroke="${c.accent}" stroke-width="${f1(1.5 * s)}" stroke-linecap="round"/>`;
      // pom-pom kecil di sepanjang tepi
      let pom = '';
      for (let k = 0; k < 16; k++) {
        const ang = (k / 16) * Math.PI * 2, p = at3(g, cu + Math.cos(ang) * (R + 0.02), cv + Math.sin(ang) * (R + 0.02), 0);
        pom += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(2.2 * s)}" fill="${k % 2 ? c.accent : c.main}" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`;
      }
      return o + pom;
    },
  },
  lenterasalju: {
    label: 'Lentera salju',
    colors: { main: '#3B4A63', accent: '#FFE7A0' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2, metal = C3(c.main), wood = C3('#8A5A36');
      S.box(cu - 0.22, cv - 0.22, 0, 0.44, 0.44, 5, wood);
      S.box(cu - 0.05, cv - 0.05, 5, 0.1, 0.1, 30, metal);
      S.box(cu - 0.2, cv - 0.2, 35, 0.4, 0.4, 3, metal);
      // kaca bercahaya dengan nyala lilin di dalam
      {
        const gb = rect(cu - 0.17, cv - 0.17, 0.34, 0.34);
        let h = prism(g, gb, 38, 24, ['#FFF6D5', '#FFE7A0', '#F7D57A'], 1.2);
        const [fx, fy] = at3(g, cu, cv, 46);
        h += glowC(fx, fy - 4 * s, 13 * s, c.accent, 0.5);
        h += `<rect x="${f1(fx - 2.4 * s)}" y="${f1(fy - 2 * s)}" width="${f1(4.8 * s)}" height="${f1(8 * s)}" fill="#FFFDF7" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`;
        h += `<path class="kb-kelip" d="M${f1(fx)} ${f1(fy - 2 * s)}c${f1(-3 * s)} ${f1(-3 * s)} ${f1(-2 * s)} ${f1(-6 * s)} 0 ${f1(-9 * s)}c${f1(2 * s)} ${f1(3 * s)} ${f1(3 * s)} ${f1(6 * s)} 0 ${f1(9 * s)}Z" fill="#F2994A" stroke="${INK}" stroke-width="${f1(0.8 * s)}"/>`;
        let posts = '';
        for (const [a, b] of [[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]]) posts += seg(at3(g, cu + a, cv + b, 38), at3(g, cu + a, cv + b, 62));
        h += `<path d="${posts}" stroke="${c.main}" stroke-width="${f1(2 * s)}"/>`;
        S.add(cu - 0.17, cv - 0.17, cu + 0.17, cv + 0.17, 38, 62, h);
      }
      // atap limas bersalju + cincin gantungan
      {
        const u0 = cu - 0.24, u1 = cu + 0.24, v0 = cv - 0.24, v1 = cv + 0.24, z = 62, za = 78;
        let h = faces(g, [
          { pts: [[u0, v0, z], [u1, v0, z], [cu, cv, za]], n: [0, -1], c3: metal },
          { pts: [[u1, v0, z], [u1, v1, z], [cu, cv, za]], n: [1, 0], c3: metal },
          { pts: [[u1, v1, z], [u0, v1, z], [cu, cv, za]], n: [0, 1], c3: metal },
          { pts: [[u0, v1, z], [u0, v0, z], [cu, cv, za]], n: [-1, 0], c3: metal },
        ], 1.4);
        let snow = '';
        for (const side of seenSides(g, rect(u0, v0, 0.48, 0.48), z)) {
          const pts: Pt[] = [];
          const q = at3(g, cu, cv, za - 3);
          for (let i = 0; i <= 8; i++) { const p = side.at(i / 8, z + 1.2), t = i % 2 ? 0.16 : 0.08; pts.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
          snow += pathD(pts, false);
        }
        h += `<path d="${snow}" fill="none" stroke="#FFFFFF" stroke-width="${f1(3.4 * s)}" stroke-linecap="round" stroke-linejoin="round"/>`;
        const [rx, ry] = at3(g, cu, cv, za + 3);
        h += `<circle cx="${f1(rx)}" cy="${f1(ry)}" r="${f1(3 * s)}" fill="none" stroke="${INK}" stroke-width="${f1(2.6 * s)}"/><circle cx="${f1(rx)}" cy="${f1(ry)}" r="${f1(3 * s)}" fill="none" stroke="${shade(c.main, 0.3)}" stroke-width="${f1(1.2 * s)}"/>`;
        S.add(u0, v0, u1, v1, z, za + 6, h);
      }
      // ranting cemara & pita merah di alas
      {
        const [px, py] = at3(g, cu + 0.12, cv + 0.16, 5);
        let h = '';
        for (const [a, l] of [[-150, 13], [-120, 11], [-35, 12]]) {
          const r = (a * Math.PI) / 180, ex = px + Math.cos(r) * l * s, ey = py + Math.sin(r) * l * s * 0.6;
          h += inkLine([[px, py], [ex, ey]], PINE, 2.2, s);
          for (let t = 0.3; t < 1; t += 0.22) { const nx = px + (ex - px) * t, ny = py + (ey - py) * t; h += `<path d="M${f1(nx)} ${f1(ny)}l${f1(-1.5 * s)} ${f1(-2.6 * s)}M${f1(nx)} ${f1(ny)}l${f1(1.5 * s)} ${f1(-2.6 * s)}" stroke="${shade(PINE, 0.15)}" stroke-width="${f1(1.2 * s)}" stroke-linecap="round"/>`; }
        }
        h += atXY(px, py - 1 * s, s, pitaMerah(0, 0));
        S.add(cu - 0.05, cv + 0.12, cu + 0.25, cv + 0.22, 5, 9, h);
      }
      return S.out();
    },
  },

  /* ---------------- Set Malam Tahun Baru ---------------- */
  jamhitung: {
    label: 'Jam hitung mundur',
    colors: { main: '#7A4A2A', accent: GOLD },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2, wood = C3(c.main), dk = C3(shade(c.main, -0.18));
      S.box(cu - 0.3, cv - 0.3, 0, 0.6, 0.6, 8, dk);
      // badan: jendela bandul di depan (bidang y = cv + 0.26)
      {
        let fr = '';
        if (!g.back) {
          const m = onY(g, cv + 0.26, cu, 8);
          const win: Pt[] = [m(-6, 8), m(6, 8)];
          for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; win.push(m(6 * Math.cos(a), 40 + 6 * Math.sin(a))); }
          fr += g.poly(win, '#2E2648', 1.2);
          const top = m(0, 42), bob = m(0, 16);
          fr += thinLine([top, bob], c.accent, 1.6 * s) + `<circle cx="${f1(bob[0])}" cy="${f1(bob[1])}" r="${f1(4.2 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(1 * s)}"/>`;
          fr += thinLine([m(-4, 34), m(-2, 26)], '#FFFFFF', 1.2 * s, ' opacity=".55"');
        }
        S.box(cu - 0.26, cv - 0.26, 8, 0.52, 0.52, 58, wood, fr);
      }
      // kepala jam: muka bulat di depan, bintang emas di angka 12, jarum hampir tengah malam
      {
        let fc = '';
        if (!g.back) {
          const m = onY(g, cv + 0.32, cu, 66), fx = g.flip ? -1 : 1;
          fc += g.poly(discPts(m, 0, 15, 9.2, 9.2, 28), c.accent, 1.3) + g.poly(discPts(m, 0, 15, 7.6, 7.6, 28), '#FFF8E6', 1);
          let ticks = '';
          for (let i = 1; i < 12; i++) { const a = (i / 12) * Math.PI * 2; ticks += seg(m(Math.sin(a) * 6, 15 + Math.cos(a) * 6), m(Math.sin(a) * 7.1, 15 + Math.cos(a) * 7.1)); }
          fc += `<path d="${ticks}" stroke="${INK}" stroke-width="${f1(0.9 * s)}"/>`;
          const st = m(0, 21.2);
          fc += `<path d="${starPath(st[0], st[1], 2 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(0.6 * s)}"/>`;
          const hand = (deg: number, len: number, wd: number) => { const a = (deg * Math.PI) / 180; return inkLine([m(0, 15), m(fx * Math.sin(a) * len, 15 + Math.cos(a) * len)], INK, wd, s * 0.5); };
          const ctr = m(0, 15);
          fc += hand(-12, 5.8, 1.1) + hand(-1, 4, 1.8) + `<circle cx="${f1(ctr[0])}" cy="${f1(ctr[1])}" r="${f1(1.2 * s)}" fill="${KNIT_RED}"/>`;
        }
        S.box(cu - 0.32, cv - 0.32, 66, 0.64, 0.64, 30, wood, fc);
      }
      S.box(cu - 0.24, cv - 0.24, 96, 0.48, 0.48, 4, dk);
      // bintang emas di puncak (berkelip) & rumbai kertas warna-warni
      {
        const [px, py] = at3(g, cu, cv, 100);
        let h = '';
        for (let i = 0; i < 5; i++) {
          const a = ((-150 + i * 30) * Math.PI) / 180, ex = px + Math.cos(a) * 12 * s, ey = py - 4 * s + Math.sin(a) * 9 * s;
          h += `<path d="M${f1(px)} ${f1(py - 4 * s)}Q${f1((px + ex) / 2 + 3 * s)} ${f1((py + ey) / 2)} ${f1(ex)} ${f1(ey)}" fill="none" stroke="${KONFETI[i]}" stroke-width="${f1(1.8 * s)}" stroke-linecap="round"/>`;
        }
        h += `<g class="kb-kelip"><circle cx="${f1(px)}" cy="${f1(py - 9 * s)}" r="${f1(10 * s)}" fill="${c.accent}" opacity=".3"/></g><path d="${starPath(px, py - 9 * s, 7 * s)}" fill="${c.accent}" stroke="${INK}" stroke-width="${f1(1.4 * s)}" stroke-linejoin="round"/>`;
        S.add(cu - 0.1, cv - 0.1, cu + 0.1, cv + 0.1, 100, 118, h);
      }
      return S.out();
    },
  },
  mejapesta: {
    label: 'Meja pesta tahun baru',
    colors: { main: NAVY, accent: GOLD },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), A = (u: number, v: number, z: number) => at3(g, x + u, y + v, z), dk = C3('#5A3A22'), T = 30;
      for (const [a, b] of [[0.16, 0.18], [w - 0.24, 0.18], [0.16, d - 0.26], [w - 0.24, d - 0.26]]) S.box(x + a, y + b, 0, 0.08, 0.08, T - 9, dk);
      // taplak biru malam berbintik konfeti, rumbai emas di tepi bawah
      {
        const u0 = 0.08, u1 = w - 0.08, v0 = 0.1, v1 = d - 0.1;
        const base = [[x + u0, y + v0], [x + u1, y + v0], [x + u1, y + v1], [x + u0, y + v1]];
        let cloth = prism(g, base, T - 9, 10, C3(c.main), 1.3);
        for (const side of seenSides(g, base, T - 9)) {
          const n = Math.max(8, Math.round(Math.hypot(side.b[0] - side.a[0], side.b[1] - side.a[1]) * 14));
          const pts: Pt[] = [];
          for (let i = 0; i <= n; i++) { const p = side.at(i / n, T - 9); pts.push([p[0], p[1] + (i % 2 ? 4 * s : 0)]); }
          const zz = pathD(pts, false);
          let dots = '';
          for (let i = 0; i < n; i++) { const p = side.at((i + 0.5) / n, T - 3 + ((i * 7) % 3) * 1.6); dots += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(1 * s)}" fill="${KONFETI[i % KONFETI.length]}"/>`; }
          cloth += `<path d="${zz}" fill="none" stroke="${INK}" stroke-width="${f1(3.4 * s)}" stroke-linejoin="round"/><path d="${zz}" fill="none" stroke="${c.accent}" stroke-width="${f1(2 * s)}" stroke-linejoin="round"/>` + dots;
        }
        let tops = '';
        for (let i = 0; i < 14; i++) { const p = A(u0 + 0.06 + ((i * 0.37) % 1) * (u1 - u0 - 0.12), v0 + 0.05 + ((i * 0.61) % 1) * (v1 - v0 - 0.1), T + 1.1); tops += `<circle cx="${f1(p[0])}" cy="${f1(p[1])}" r="${f1(1 * s)}" fill="${KONFETI[i % KONFETI.length]}"/>`; }
        S.add(x + u0, y + v0, x + u1, y + v1, T - 9, T + 1, cloth + tops);
      }
      const Z = T + 1.1;
      // terompet kertas tergeletak
      const trompet = (u: number, v: number, rot: number, col: string) => {
        const [px, py] = A(u, v, Z + 3);
        const h = `<g transform="translate(${f1(px)} ${f1(py)}) rotate(${rot}) scale(${f2(s)})"><path d="M-14 -1.4L-14 1.4L10 5Q13 0 10 -5Z" fill="${col}" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"/><path d="M-8 -2.2l1 4.4M-2 -3.2l1 6.4M4 -4.2l1 8.4" stroke="${c.accent}" stroke-width="1.8"/><ellipse cx="10.4" cy="0" rx="2" ry="5" fill="${shade(col, -0.25)}" stroke="${INK}" stroke-width="1.2"/><path d="M12 -4l4 -2M12.5 0h4.5M12 4l4 2" stroke="${KONFETI[1]}" stroke-width="1.3" stroke-linecap="round"/></g>`;
        S.add(x + u - 0.18, y + v - 0.06, x + u + 0.18, y + v + 0.06, Z, Z + 5, h);
      };
      trompet(0.42, 0.3 * d, -14, '#3F5FBF');
      trompet(w - 0.4, 0.74 * d, 10, KNIT_RED);
      // piring jagung bakar
      {
        const pu = w * 0.5, pv = 0.5 * d;
        let h = flatE(g, x + pu, y + pv, Z, 0.21, '#FFFFFF', 1.2);
        const [cx, cy] = A(pu, pv, Z + 2);
        for (const [dx, dy, rot] of [[-4, -1, -18], [5, 2, -24]]) {
          h += `<g transform="translate(${f1(cx + dx * s)} ${f1(cy + dy * s)}) rotate(${rot}) scale(${f2(s * 0.62)})"><path d="M-10 0q-6 -6 -9 -4q4 2 5 4q-1 2 -5 4q3 2 9 -4Z" fill="#7FB04A" stroke="${INK}" stroke-width="1.4"/><rect x="-11" y="-4" width="24" height="8" rx="4" fill="#F2C94C" stroke="${INK}" stroke-width="1.6"/><path d="M-4 -3.8l-1 7.6M3 -3.8l-1 7.6M9 -3.4l-1 6.8" stroke="#8A5A36" stroke-width="1.8"/></g>`;
        }
        S.add(x + pu - 0.21, y + pv - 0.21, x + pu + 0.21, y + pv + 0.21, Z, Z + 6, h);
      }
      // dua gelas sirup merah bersedotan & semangkuk kacang
      for (const [gu, gv] of [[0.34, 0.72 * d], [w - 0.62, 0.3 * d]]) {
        const r = 0.06;
        let h = lathe(g, x + gu, y + gv, [[Z, r], [Z + 12, r * 1.25]], '#D9455C', 1.1) + flatE(g, x + gu, y + gv, Z + 12, r * 1.25, '#F27A8C', 1);
        const [sx, sy] = A(gu, gv, Z + 12);
        h += thinLine([[sx + 1 * s, sy], [sx + 4 * s, sy - 9 * s]], '#FFFFFF', 2.4 * s) + thinLine([[sx + 1 * s, sy], [sx + 4 * s, sy - 9 * s]], '#7FC4E8', 1.2 * s, ' stroke-dasharray="1.6 1.6"');
        S.add(x + gu - r * 1.25, y + gv - r * 1.25, x + gu + r * 1.25, y + gv + r * 1.25, Z, Z + 13, h);
      }
      {
        const bu = w - 0.3, bv = 0.34 * d;
        let h = lathe(g, x + bu, y + bv, [[Z, 0.06], [Z + 5, 0.12]], '#F4EBD8', 1.1) + flatE(g, x + bu, y + bv, Z + 5, 0.12, '#C98A4B', 1);
        const [kx, ky] = A(bu, bv, Z + 5);
        for (let i = 0; i < 6; i++) h += `<ellipse cx="${f1(kx + (((i * 3) % 5) - 2) * 2.2 * s)}" cy="${f1(ky + ((i % 3) - 1) * 1.2 * s)}" rx="${f1(1.6 * s)}" ry="${f1(1.1 * s)}" fill="#E7B47A" stroke="${INK}" stroke-width="${f1(0.5 * s)}"/>`;
        S.add(x + bu - 0.12, y + bv - 0.12, x + bu + 0.12, y + bv + 0.12, Z, Z + 6, h);
      }
      return S.out();
    },
  },
  balonemas: {
    label: 'Rangkaian balon emas',
    colors: { main: GOLD, accent: '#7A5AC0' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2;
      // pemberat: kotak ungu berpita emas
      {
        const u = cu - 0.13, v = cv - 0.13, sz = 0.26, base = rect(u, v, sz, sz);
        let h = prism(g, base, 0, 9, C3(c.accent), 1.3);
        for (const side of seenSides(g, base, 0)) h += g.poly([side.at(0.42, 0), side.at(0.58, 0), side.at(0.58, 9), side.at(0.42, 9)], c.main, 0.7);
        const A2 = (a: number, b: number) => at3(g, u + a * sz, v + b * sz, 9);
        h += g.poly([A2(0.42, 0), A2(0.58, 0), A2(0.58, 1), A2(0.42, 1)], c.main, 0.7) + g.poly([A2(0, 0.42), A2(1, 0.42), A2(1, 0.58), A2(0, 0.58)], c.main, 0.7);
        S.add(u, v, u + sz, v + sz, 0, 9, h);
      }
      // balon: tali dari pemberat, balon emas / perak / ungu & satu balon bintang
      {
        const [px, py] = at3(g, cu, cv, 9);
        const B: [number, number, string, number][] = [[-20, -102, SILVER, 0], [21, -98, c.main, 1], [-3, -88, c.accent, 2], [-17, -64, c.main, 3], [14, -70, SILVER, 4]];
        let strings = '';
        for (const [kx, ky] of [...B.map((b) => [b[0], b[1] + 13]), [3, -100]]) strings += `M0 0C${f1(kx * 0.2 + 6)} ${f1(ky * 0.3)} ${f1(kx * 0.8 - 6)} ${f1(ky * 0.6)} ${f1(kx)} ${f1(ky)}`;
        let balls = `<path d="${strings}" fill="none" stroke="#6B6F86" stroke-width="1.1"/>`;
        // balon bintang (foil) paling belakang
        balls += `<path d="${starPath(3, -112, 13)}" fill="${c.main}" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><path d="${starPath(3, -112, 7)}" fill="none" stroke="#FFF6C9" stroke-width="1.3" opacity=".8"/>`;
        for (const [bx, by, col, i] of B) {
          balls += `<path d="M${bx - 2.6} ${by + 14.6}l2.6 -2.8l2.6 2.8Z" fill="${shade(col, -0.12)}" stroke="${INK}" stroke-width="1.2" stroke-linejoin="round"/>`;
          balls += `<ellipse cx="${bx}" cy="${by}" rx="10.5" ry="12.6" fill="${col}" stroke="${INK}" stroke-width="2"/><ellipse cx="${bx - 3.6}" cy="${by - 4.4}" rx="2.6" ry="4" transform="rotate(24 ${bx - 3.6} ${by - 4.4})" fill="#FFFFFF" opacity="${col === SILVER ? 0.95 : 0.6}"/>`;
          if (i === 1 || i === 3) balls += `<path d="M${bx - 7} ${by + 4}Q${bx} ${by + 8} ${bx + 7} ${by + 4}" fill="none" stroke="${shade(col, -0.18)}" stroke-width="1.2" opacity=".7"/>`;
        }
        S.add(cu - 0.05, cv - 0.05, cu + 0.05, cv + 0.05, 9, 140, atXY(px, py, s, balls));
      }
      return S.out();
    },
  },
  diskokampung: {
    label: 'Bola disko kampung',
    colors: { main: '#C9D1DC', accent: '#C99A5B' },
    draw(g, x, y, w, d, c) {
      const s = g.s, S = scene(g), cu = x + w / 2, cv = y + d / 2;
      // bintik cahaya warna-warni di lantai
      {
        let h = '';
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.4, rr = 0.3 + (i % 2) * 0.12;
          h += `<g class="kb-kelip" style="animation-delay:-${f2((i * 0.53) % 1.6)}s">${flatE(g, cu + Math.cos(a) * rr, cv + Math.sin(a) * rr, 0, 0.06, LAMPU[i % LAMPU.length], 0, ' opacity=".55"')}</g>`;
        }
        S.add(x, y, x + w, y + d, 0, 0, h);
      }
      // pengeras suara kayu di sudut belakang
      {
        let sp = '';
        if (!g.back) {
          const m = onY(g, y + 0.36, x + 0.24, 0);
          sp += g.poly(discPts(m, 0, 15, 4.4, 4.4, 16), '#3B3F55', 1) + g.poly(discPts(m, 0, 15, 1.8, 1.8, 12), '#9AA3B5', 0.8);
          sp += g.poly(discPts(m, 0, 6, 2.6, 2.6, 14), '#3B3F55', 0.9);
        }
        S.box(x + 0.08, y + 0.08, 0, 0.32, 0.28, 22, C3('#8A5A36'), sp);
      }
      // tiang tripod bambu & bola cermin
      {
        const top = at3(g, cu, cv, 98);
        let h = '';
        for (let i = 0; i < 3; i++) {
          const a = (i / 3) * Math.PI * 2 + Math.PI / 2, f = at3(g, cu + Math.cos(a) * 0.36, cv + Math.sin(a) * 0.36, 0);
          h += inkLine([f, top], c.accent, 2.6, s);
          let nodes = '';
          for (const t of [0.3, 0.6]) { const nx = f[0] + (top[0] - f[0]) * t, ny = f[1] + (top[1] - f[1]) * t; nodes += `M${f1(nx - 2 * s)} ${f1(ny)}h${f1(4 * s)}`; }
          h += `<path d="${nodes}" stroke="${shade(c.accent, -0.35)}" stroke-width="${f1(1.2 * s)}"/>`;
        }
        h += `<ellipse cx="${f1(top[0])}" cy="${f1(top[1] + 2 * s)}" rx="${f1(4 * s)}" ry="${f1(2.4 * s)}" fill="#B5833F" stroke="${INK}" stroke-width="${f1(1 * s)}"/>`;
        const [bx, by] = at3(g, cu, cv, 72), R = 13 * s;
        h += thinLine([[top[0], top[1] + 2 * s], [bx, by - R]], INK, 1.2 * s);
        h += `<circle cx="${f1(bx)}" cy="${f1(by)}" r="${f1(R)}" fill="${c.main}" stroke="${INK}" stroke-width="${f1(1.6 * s)}"/>`;
        let grid = '';
        for (const ph of [-0.9, -0.45, 0, 0.45, 0.9]) { const yy = by + Math.sin(ph) * R, hc = Math.cos(ph) * R; grid += `M${f1(bx - hc)} ${f1(yy)}Q${f1(bx)} ${f1(yy + R * 0.16)} ${f1(bx + hc)} ${f1(yy)}`; }
        grid += `M${f1(bx)} ${f1(by - R)}V${f1(by + R)}`;
        h += `<path d="${grid}" fill="none" stroke="${shade(c.main, -0.3)}" stroke-width="${f1(0.8 * s)}"/>`;
        for (const rx of [0.5, 0.86]) h += `<ellipse cx="${f1(bx)}" cy="${f1(by)}" rx="${f1(R * rx)}" ry="${f1(R)}" fill="none" stroke="${shade(c.main, -0.3)}" stroke-width="${f1(0.8 * s)}"/>`;
        // kilau di keping cermin & bintik cahaya beterbangan
        let sp = '';
        for (const [dx, dy, col] of [[-5, -6, '#FFFFFF'], [4, -2, '#BFE3F5'], [-2, 5, '#FFFFFF'], [7, 6, '#F7D9EC']] as [number, number, string][]) sp += `<rect x="${f1(bx + dx * s - 1.6 * s)}" y="${f1(by + dy * s - 1.6 * s)}" width="${f1(3.2 * s)}" height="${f1(3.2 * s)}" fill="${col}"/>`;
        h += `<g class="kb-kelip">${sp}</g>`;
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + 0.2, rr = R * (1.7 + (i % 3) * 0.35), px = bx + Math.cos(a) * rr, py = by + Math.sin(a) * rr * 0.8, r4 = (i % 2 ? 2.2 : 3) * s;
          h += `<path class="kb-kelip" style="animation-delay:-${f2((i * 0.37) % 1.6)}s" d="M${f1(px)} ${f1(py - r4)}L${f1(px + r4 * 0.3)} ${f1(py - r4 * 0.3)}L${f1(px + r4)} ${f1(py)}L${f1(px + r4 * 0.3)} ${f1(py + r4 * 0.3)}L${f1(px)} ${f1(py + r4)}L${f1(px - r4 * 0.3)} ${f1(py + r4 * 0.3)}L${f1(px - r4)} ${f1(py)}L${f1(px - r4 * 0.3)} ${f1(py - r4 * 0.3)}Z" fill="${LAMPU[i % LAMPU.length]}"/>`;
        }
        S.add(cu - 0.08, cv - 0.08, cu + 0.08, cv + 0.08, 0, 100, h);
      }
      return S.out();
    },
  },
  tirailampu: {
    label: 'Tirai lampu bintang',
    colors: { main: NAVY, accent: '#FFF3C4' },
    draw(g, x, y, w, d, c) {
      const s = g.s, Y = y + d / 2, cu = x + w / 2, half = (w / 2 - 0.12) * 32, m = onY(g, Y, cu, 0), H = 108;
      const bamboo = '#C99A5B';
      let o = '';
      for (const hx of [-half, half]) o += prism(g, rect(cu + hx / 32 - 0.06, Y - 0.08, 0.12, 0.16), 0, 4, C3('#8A5A36'), 1.2);
      // tirai tipis bergelombang
      const curtain: Pt[] = [];
      const cw = half - 2;
      for (let i = 0; i <= 12; i++) curtain.push(m(-cw + (2 * cw * i) / 12, H - 3 - (i % 2 ? 2 : 0)));
      for (let i = 12; i >= 0; i--) curtain.push(m(-cw + (2 * cw * i) / 12 + (i % 2 ? 1.2 : -1.2), 6));
      o += `<polygon points="${P(curtain)}" fill="${c.main}" fill-opacity=".55" stroke="${INK}" stroke-width="${f1(1.2 * s)}" stroke-linejoin="round"/>`;
      let folds = '';
      for (let i = 1; i < 12; i += 2) { const hx = -cw + (2 * cw * i) / 12; folds += seg(m(hx, H - 6), m(hx + 1, 8)); }
      o += `<path d="${folds}" stroke="${shade(c.main, 0.35)}" stroke-width="${f1(1.2 * s)}" opacity=".6"/>`;
      // tiang bambu & palang
      for (const hx of [-half, half]) o += inkLine([m(hx, 0), m(hx, H + 6)], bamboo, 2.8, s);
      o += inkLine([m(-half - 2, H), m(half + 2, H)], bamboo, 2.6, s);
      // untaian lampu tegak; selang-seling berujung bintang emas
      const n = 8;
      for (let j = 0; j < n; j++) {
        const hx = -cw + 3 + ((2 * cw - 6) * j) / (n - 1), len = 46 + ((j * 37) % 5) * 9;
        o += thinLine([m(hx, H), m(hx, H - len)], '#6B6F86', 0.9 * s);
        for (let z = H - 9, i = 0; z > H - len + 4; z -= 11, i++) { const p = m(hx, z); o += kelip(p[0], p[1], 2 * s, i % 2 ? GOLD : c.accent, j * 3 + i, 0.7 * s); }
        if (j % 2 === 0) { const p = m(hx, H - len - 3); o += `<path d="${starPath(p[0], p[1], 4.4 * s)}" fill="${GOLD}" stroke="${INK}" stroke-width="${f1(0.9 * s)}" stroke-linejoin="round"/>`; }
      }
      return o;
    },
  },
};

/* ------------------------------------------------------------------ */
/* Dinding & lantai                                                     */
/* ------------------------------------------------------------------ */

const { onWall, WALL_H } = WALL_KIT;
/** Dinding Kepingan Salju: biru musim dingin, lis rajut merah di bawah, kepingan salju, untaian daun cemara & lampu */
const wallPattern: WallPattern = (g, side, a, b, wall) => {
  if (wall.key !== 'kepingsalju') return '';
  const L = side === 'L', at = (u: number) => onWall(g, side, u), up = (p: number[], v: number) => [p[0], p[1] - v], k = Math.min(1, g.s), kk = 0.45 + 0.55 * k;
  const lit = (col: string, t = 0.3) => (L ? col : shade(col, t));
  const quad = (u0: number, u1: number, v0: number, v1: number) => pathD([up(at(u0), v0), up(at(u1), v0), up(at(u1), v1), up(at(u0), v1)]);
  let o = `<path d="${quad(a, b, 26, 40)}" fill="${lit(wall.accent, 0.2)}" stroke="${INK}" stroke-width="1" stroke-opacity=".45"/>`;
  // zig-zag rajut krem
  const zz: Pt[] = [];
  let i = 0;
  for (let u = a; u <= b + 1e-6; u += 0.1, i++) zz.push(up(at(Math.min(b, u)), i % 2 ? 29.5 : 36.5));
  o += `<path d="${pathD(zz, false)}" fill="none" stroke="${lit(CREAM, 0.1)}" stroke-width="${f1(1.6 * kk)}" stroke-linejoin="round"/>`;
  // kepingan salju berselang-seling
  let big = '', small = '', dots = '', row = 0;
  for (let v = 54; v < WALL_H - 28; v += 27, row++)
    for (let u = a + 0.3 + (row % 2) * 0.35; u < b - 0.12; u += 0.7) {
      const p = up(at(u), v), n = row * 7 + Math.round(u * 10);
      if (n % 3 === 0) big += flake(p[0], p[1], 6.4 * kk, (n * 13) % 60);
      else small += flake(p[0], p[1], 4.2 * kk, (n * 11) % 60);
      const q = up(at(Math.min(b - 0.05, u + 0.35)), v + 13);
      dots += `M${f1(q[0] - 1.3 * kk)} ${f1(q[1])}a${f1(1.3 * kk)} ${f1(1.3 * kk)} 0 1 0 ${f1(2.6 * kk)} 0a${f1(1.3 * kk)} ${f1(1.3 * kk)} 0 1 0 ${f1(-2.6 * kk)} 0Z`;
    }
  if (dots) o += `<path d="${dots}" fill="#FFFFFF" opacity=".7"/>`;
  if (small) o += `<path d="${small}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.3 * kk)}" stroke-linecap="round" opacity=".75"/>`;
  if (big) o += `<path d="${big}" fill="none" stroke="#FFFFFF" stroke-width="${f1(1.8 * kk)}" stroke-linecap="round"/>`;
  // untaian daun cemara melengkung di dekat plafon, bohlam di tiap lengkung
  const vt = WALL_H - 14;
  let gar = '', bulbs = '', j = 0;
  for (let u = a; u < b - 0.05; u += 1, j++) {
    const u1 = Math.min(b, u + 1), p0 = up(at(u), vt), p1 = up(at(u1), vt), mx = (p0[0] + p1[0]) / 2, my = (p0[1] + p1[1]) / 2 + 8 * kk;
    gar += `M${f1(p0[0])} ${f1(p0[1])}Q${f1(mx)} ${f1(my + 8 * kk)} ${f1(p1[0])} ${f1(p1[1])}`;
    bulbs += natalBulb(mx, my, j + (L ? 0 : 2), 0.8 * kk);
  }
  o += `<path d="${gar}" fill="none" stroke="${INK}" stroke-width="${f1(7.4 * kk)}" stroke-linecap="round"/><path d="${gar}" fill="none" stroke="${lit(PINE, 0.15)}" stroke-width="${f1(5 * kk)}" stroke-linecap="round"/><path d="${gar}" fill="none" stroke="${lit(shade(PINE, 0.25), 0.15)}" stroke-width="${f1(1.6 * kk)}" stroke-dasharray="${f1(2 * kk)} ${f1(3 * kk)}"/>`;
  return o + bulbs;
};
/** Lantai Konfeti Emas: tegel ungu malam bercatur, nat emas, konfeti & pita kertas (tetap per petak) */
const floorPattern: FloorPattern = (g, floor, i, j, edit) => {
  if (floor.key !== 'konfeti') return '';
  const s = g.s, q = (u: number, v: number) => g.iso(i + u, j + v), pe = ' pointer-events="none"', kk = Math.max(0.55, Math.min(1, s));
  const cell = (u0: number, v0: number, du: number, dv: number) => pathD([q(u0, v0), q(u0 + du, v0), q(u0 + du, v0 + dv), q(u0, v0 + dv)]);
  let o = `<polygon points="${P([q(0, 0), q(1, 0), q(1, 1), q(0, 1)])}" fill="${floor.main}" stroke="${shade(floor.main, -0.25)}" stroke-width="1"${pe}/>`;
  o += `<path d="${cell(0, 0, 0.5, 0.5)}${cell(0.5, 0.5, 0.5, 0.5)}" fill="${shade(floor.main, 0.1)}"${pe}/>`;
  o += `<path d="${seg(q(0.5, 0), q(0.5, 1))}${seg(q(0, 0.5), q(1, 0.5))}" stroke="${floor.accent}" stroke-width="${f1(0.9 * Math.min(1, s))}" opacity=".55"${pe}/>`;
  if (edit) return o;
  const fr = (t: number) => { const v = Math.sin(t) * 43758.5453; return v - Math.floor(v); };
  const cols = [floor.accent, ...KONFETI.slice(1)];
  const dd = cols.map(() => '');
  for (let n = 0; n < 6; n++) {
    const h1 = fr(i * 12.9898 + j * 78.233 + n * 37.719), h2 = fr(i * 39.346 + j * 11.135 + n * 83.155), h3 = fr(i * 7.13 + j * 3.71 + n * 5.3);
    const [cx, cy] = q(0.1 + 0.8 * h1, 0.1 + 0.8 * h2), a = h3 * Math.PI, la = 2.8 * kk, lb = 1.3 * kk, ca = Math.cos(a), sa = Math.sin(a);
    dd[n % cols.length] += pathD([[cx - la * ca + lb * sa, cy - la * sa * 0.6 - lb * ca], [cx + la * ca + lb * sa, cy + la * sa * 0.6 - lb * ca], [cx + la * ca - lb * sa, cy + la * sa * 0.6 + lb * ca], [cx - la * ca - lb * sa, cy - la * sa * 0.6 + lb * ca]]);
  }
  o += dd.map((p, n) => (p ? `<path d="${p}" fill="${cols[n]}"${pe}/>` : '')).join('');
  // pita kertas keriting (serpentin), satu per petak
  const [sx, sy] = q(0.2 + 0.6 * fr(i * 3.7 + j * 9.1), 0.25 + 0.5 * fr(i * 5.9 + j * 1.3)), z = 3.4 * kk;
  o += `<path d="M${f1(sx - 2 * z)} ${f1(sy)}q${f1(z / 2)} ${f1(-z)} ${f1(z)} 0t${f1(z)} 0t${f1(z)} 0t${f1(z)} 0" fill="none" stroke="${cols[(i + j) % cols.length]}" stroke-width="${f1(1.2 * kk)}" stroke-linecap="round"${pe}/>`;
  return o;
};

registerSurfaces(
  { kepingsalju: { label: 'Kepingan salju & untaian cemara', colors: { main: '#BFD9EA', accent: KNIT_RED } } },
  { konfeti: { label: 'Konfeti emas', colors: { main: '#3E3570', accent: GOLD } } },
  wallPattern,
  floorPattern,
);

/* ------------------------------------------------------------------ */
/* Ikon makanan (64×52)                                                 */
/* ------------------------------------------------------------------ */

const ICON_MUSIM: Record<string, IconDef> = {
  putrisalju: {
    label: 'Kue putri salju', kinds: ['food'], colors: { main: '#FBF7EE', accent: '#E9C98A' },
    draw: (c) => {
      let o = `<ellipse cx="32" cy="41" rx="27" ry="8.5" fill="#FFFFFF" stroke="${INK}" stroke-width="2.4"/>`;
      // alas kertas renda
      let lace = '';
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2, b = ((k + 1) / 18) * Math.PI * 2, m = (a + b) / 2;
        lace += `${k ? '' : `M${f1(32 + Math.cos(a) * 21)} ${f1(39.5 + Math.sin(a) * 6.2)}`}Q${f1(32 + Math.cos(m) * 24)} ${f1(39.5 + Math.sin(m) * 7.4)} ${f1(32 + Math.cos(b) * 21)} ${f1(39.5 + Math.sin(b) * 6.2)}`;
      }
      o += `<path d="${lace}Z" fill="#FFFDF7" stroke="#D9CCB2" stroke-width="1.2"/>`;
      // kue sabit bertabur gula halus
      for (const [x, yy, r] of [[19, 38, -16], [45, 38, 18], [32, 40, 4], [25, 30, -8], [39, 30, 10], [32, 22, 0]]) {
        o += `<g transform="translate(${x} ${yy}) rotate(${r})"><path d="M-9.5 2Q0 -10.5 9.5 2Q0 -2 -9.5 2Z" fill="${c.main}" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/><path d="M-6.5 1.6Q0 -1.2 6.5 1.6" fill="none" stroke="${c.accent}" stroke-width="1.4"/><circle cx="-2" cy="-2.6" r=".8" fill="#E2D6C0"/><circle cx="3" cy="-2" r=".7" fill="#E2D6C0"/></g>`;
      }
      o += `<g fill="#FFFFFF" stroke="#D9CCB2" stroke-width=".5"><circle cx="12" cy="44" r="1.2"/><circle cx="52" cy="43" r="1.1"/><circle cx="46" cy="46" r=".9"/><circle cx="17" cy="47" r=".9"/></g>`;
      return o;
    },
  },
};

registerArt(ICON_MUSIM, FURN_MUSIM);

/* ------------------------------------------------------------------ */
/* Aksesori & baju (koordinat pet: kaki di 0,0)                         */
/* ------------------------------------------------------------------ */

const SW = (w = 2.6) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`;
/** leher bulat baju (sama dengan baju Butik): y -24 di tengah, y -34 di sisi badan */
const NECK = 'M-62 -42Q0 -6 62 -42';
const TEE = `${NECK}V8H-62Z`;
const within = (id: string, d: string, inner: string) => `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`;
const sleeves = (fill: string, cuff: string) =>
  [-1, 1].map((k) => `<g transform="scale(${k} 1)"><path d="M38 -33Q56 -34 55 -21Q52 -14 40 -16Z" fill="${fill}" ${SW(2.6)}/><path d="M54.2 -25.5Q51 -16 45 -15.4" fill="none" stroke="${cuff}" stroke-width="3.4" stroke-linecap="round"/></g>`).join('');
/** pompom berbulu (lingkaran bergerigi halus) */
function pompom(cx: number, cy: number, r: number, fill: string) {
  const n = 14;
  let d = `M${f1(cx + r)} ${f1(cy)}`;
  for (let k = 1; k <= n; k++) {
    const a = (k / n) * Math.PI * 2, m = ((k - 0.5) / n) * Math.PI * 2;
    d += `Q${f1(cx + Math.cos(m) * r * 1.18)} ${f1(cy + Math.sin(m) * r * 1.18)} ${f1(cx + Math.cos(a) * r)} ${f1(cy + Math.sin(a) * r)}`;
  }
  return `<path d="${d}Z" fill="${fill}" ${SW(2.2)}/><path d="M${f1(cx - r * 0.4)} ${f1(cy - r * 0.2)}l${f1(r * 0.25)} ${f1(-r * 0.3)}M${f1(cx + r * 0.1)} ${f1(cy + r * 0.3)}l${f1(r * 0.3)} ${f1(-r * 0.2)}M${f1(cx - r * 0.1)} ${f1(cy - r * 0.55)}l${f1(r * 0.2)} ${f1(-r * 0.15)}" stroke="${shade(fill, -0.18)}" stroke-width="1.4" stroke-linecap="round"/>`;
}

registerWear({
  kuplukpompom: {
    label: 'Kupluk pompom salju', slot: 'head', colors: { main: CREAM, accent: KNIT_RED, motif: '#3F7A5A' },
    draw: (c) => {
      let o = '';
      // penutup telinga & tali kepang (di bawah kubah)
      for (const k of [-1, 1]) {
        o += `<path d="M${k * 38} -66L${k * 39.5} -50Q${k * 36} -42 ${k * 30} -46L${k * 27} -64Z" fill="${c.accent}" ${SW(2.6)}/>`;
        const br = `M${k * 34} -45Q${k * 37} -38 ${k * 33.5} -32Q${k * 30.5} -27 ${k * 34} -21`;
        o += `<path d="${br}" fill="none" stroke="${INK}" stroke-width="5.4" stroke-linecap="round"/><path d="${br}" fill="none" stroke="${c.main}" stroke-width="2.8" stroke-linecap="round" stroke-dasharray="3.2 1.6"/>`;
        o += `<circle cx="${k * 34}" cy="-19" r="3.4" fill="${c.accent}" ${SW(1.6)}/>`;
      }
      // kubah rajut
      o += `<path d="M-38 -64Q-38 -108 0 -108Q38 -108 38 -64Z" fill="${c.main}" ${SW(3)}/>`;
      let v = '';
      for (const [y, w] of [[-97, 24], [-102, 16]]) for (let x = -w; x <= w; x += 8) v += `M${x - 2} ${y - 2}L${x} ${y + 1}L${x + 2} ${y - 2}`;
      o += `<path d="${v}" fill="none" stroke="${shade(c.main, -0.16)}" stroke-width="1.2" stroke-linejoin="round"/>`;
      // pita motif: merah berkepingan salju, garis hijau di tepinya
      o += `<path d="M-37.2 -76L-34 -88Q0 -84 34 -88L37.2 -76Q0 -71 -37.2 -76Z" fill="${c.accent}"/>`;
      o += `<path d="M-34 -88Q0 -84 34 -88M37.2 -76Q0 -71 -37.2 -76" fill="none" stroke="${c.motif}" stroke-width="2"/>`;
      o += `<path d="${flake(-22, -81.6, 4.2, 0) + flake(0, -80.6, 4.6, 30) + flake(22, -81.6, 4.2, 0)}" fill="none" stroke="${c.main}" stroke-width="1.4" stroke-linecap="round"/>`;
      o += `<g fill="${c.main}"><circle cx="-11" cy="-80.6" r="1.2"/><circle cx="11" cy="-80.6" r="1.2"/><circle cx="-31" cy="-82" r="1.1"/><circle cx="31" cy="-82" r="1.1"/></g>`;
      // lingkar rib di bawah
      let rib = '';
      for (let x = -36; x <= 36; x += 4.5) rib += `M${x} -70.5V-61.5`;
      o += `<rect x="-41" y="-72" width="82" height="12" rx="5" fill="${c.main}" ${SW(2.6)}/><path d="${rib}" stroke="${shade(c.main, -0.16)}" stroke-width="1.3"/>`;
      return o + pompom(0, -110, 10, c.accent);
    },
  },
  swetersalju: {
    label: 'Sweter kepingan salju', slot: 'body', colors: { main: KNIT_RED, accent: CREAM, motif: '#3F7A5A' },
    draw: (c) => {
      let tex = '';
      for (let y = -40, r = 0; y <= 6; y += 6.5, r++) for (let x = -58 + (r % 2) * 4; x <= 58; x += 8) tex += `M${x - 2.2} ${y - 2}L${x} ${y + 1}L${x + 2.2} ${y - 2}`;
      // pita krem di bawah dada: zig-zag hijau & titik merah; kepingan salju krem di dada
      let zz = '', dots = '';
      for (let x = -62, k = 0; x <= 62; x += 5, k++) { zz += `${k ? 'L' : 'M'}${x} ${k % 2 ? -12.4 : -8.2}`; if (k % 2) dots += `<circle cx="${x}" cy="-8.6" r="1.1"/>`; }
      const band = `<rect x="-62" y="-14.5" width="124" height="12" fill="${c.accent}"/><path d="M-62 -14.5H62" stroke="${shade(c.accent, -0.3)}" stroke-width="1"/>` +
        `<path d="${zz}" fill="none" stroke="${c.motif}" stroke-width="1.6" stroke-linejoin="round"/><g fill="${c.main}">${dots}</g>`;
      const chest = `<path d="${flake(-24, -19.6, 3.2) + flake(0, -17.4, 2.7, 30) + flake(24, -19.6, 3.2)}" fill="none" stroke="${c.accent}" stroke-width="1.3" stroke-linecap="round"/>`;
      // kerah rib
      let rib = '';
      for (let x = -54; x <= 54; x += 5) { const t = (x + 62) / 124, y0 = -42 + 72 * t * (1 - t), y1 = -38 + 72 * t * (1 - t); rib += `M${x} ${f1(y0 + 0.7)}V${f1(y1 - 0.5)}`; }
      return within('kbm-sweter', TEE, `<rect x="-62" y="-50" width="124" height="60" fill="${c.main}"/><path d="${tex}" fill="none" stroke="${shade(c.main, -0.14)}" stroke-width="1"/>${band}${chest}`) +
        `<path d="${NECK}L62 -38Q0 -2 -62 -38Z" fill="${shade(c.main, -0.08)}" ${SW(2.2)}/><path d="${rib}" stroke="${shade(c.main, -0.3)}" stroke-width="1"/>`;
    },
    back: (c) => sleeves(c.main, c.accent),
  },
  topikerucut: {
    label: 'Topi kerucut rumbai', slot: 'head', colors: { main: NAVY, accent: GOLD },
    draw: (c) => {
      let o = '';
      // semburan pita kertas di puncak (tetap di bawah y -123 supaya tidak terpotong di kartu pet)
      const st = [[-4, -125, -13, -118], [14, -125, 22, -118], [-6, -116, -15, -110], [16, -116, 25, -110]];
      st.forEach(([mx, my, ex, ey], i) => { const dd = `M5 -114Q${mx} ${my} ${ex} ${ey}`; o += `<path d="${dd}" fill="none" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="${dd}" fill="none" stroke="${KONFETI[(i + 1) % KONFETI.length]}" stroke-width="2.2" stroke-linecap="round"/>`; });
      o += `<path d="M-19 -71L5 -113L24 -71Q3 -64 -19 -71Z" fill="${c.main}" ${SW(3)}/>`;
      o += `<path d="M-5 -78L7 -104" stroke="#FFFFFF" stroke-width="3" stroke-linecap="round" opacity=".3"/>`;
      for (const [x, y, r] of [[10, -84, 4.2], [-6, -89, 3.2], [11, -96, 2.8], [4, -104, 2.2], [-10, -77, 2.4]]) o += `<path d="${starPath(x, y, r)}" fill="${c.accent}" stroke="${INK}" stroke-width=".8" stroke-linejoin="round"/>`;
      // pita rumbai perak di tepi bawah
      o += `<path d="M-22 -73Q3 -65 27 -73L27.6 -67Q3 -58.6 -22.6 -67Z" fill="${SILVER}" ${SW(2)}/>`;
      let fr = '';
      for (let x = -19; x <= 24; x += 3.4) { const t = (x + 22) / 49, y = -70 + 14.4 * t * (1 - t) * 0.6; fr += `M${f1(x)} ${f1(y - 2.4)}l1.2 4.6`; }
      o += `<path d="${fr}" stroke="#9AA3B5" stroke-width="1.1" stroke-linecap="round"/>`;
      return o + pompom(5, -114, 4.6, '#E86A92');
    },
  },
  kacamatakembangapi: {
    label: 'Kacamata kembang api', slot: 'face', colors: { main: '#E86A92', accent: GOLD },
    draw: (c) => {
      let o = '';
      for (const [cx, col, alt] of [[-15, c.main, c.accent], [15, c.accent, c.main]] as [number, string, string][]) {
        let ink = '', a1 = '', a2 = '', tips = '';
        for (let k = 0; k < 12; k++) {
          const a = ((k * 30 + 15) * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
          if (ca * Math.sign(-cx) > 0.55) continue; // ke arah hidung: kosong
          const r0 = 11.8, r1 = k % 2 ? 15.6 : 18.4, ln = `M${f1(cx + ca * r0)} ${f1(-46 + sa * r0)}L${f1(cx + ca * r1)} ${f1(-46 + sa * r1)}`;
          ink += ln;
          if (k % 2) a2 += ln;
          else { a1 += ln; tips += `<circle cx="${f1(cx + ca * (r1 + 1.8))}" cy="${f1(-46 + sa * (r1 + 1.8))}" r="1.5" fill="${alt}" stroke="${INK}" stroke-width=".7"/>`; }
        }
        o += `<path d="${ink}" stroke="${INK}" stroke-width="4" stroke-linecap="round"/><path d="${a1}" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/><path d="${a2}" stroke="${alt}" stroke-width="2.2" stroke-linecap="round"/>${tips}`;
        o += `<circle cx="${cx}" cy="-46" r="10" fill="${col}" fill-opacity=".22" stroke="${INK}" stroke-width="2.6"/><circle cx="${cx}" cy="-46" r="8.3" fill="none" stroke="${col}" stroke-width="1.6"/>`;
        o += `<path d="M${cx - 5} -49.5q1.6 -2.6 4.4 -3.2" fill="none" stroke="#FFFFFF" stroke-width="1.6" stroke-linecap="round" opacity=".8"/>`;
      }
      return o + `<path d="M-5 -47q5 -4 10 0" fill="none" stroke="${INK}" stroke-width="2.4"/>`;
    },
  },
});

/** kunci gambar paket konten 27 (untuk uji) */
export const MUSIM_ART = {
  furniture: Object.keys(FURN_MUSIM),
  wear: ['kuplukpompom', 'swetersalju', 'topikerucut', 'kacamatakembangapi'],
  food: Object.keys(ICON_MUSIM),
  wallpaper: ['kepingsalju'],
  floor: ['konfeti'],
};
