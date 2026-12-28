// Gambar paket konten 32 "Dapur & Kedai-ku" (art-dapur.ts): 28 ikon terdaftar dengan jenis yang benar & saling berbeda,
// gerobak panel (gerobakSVG) & gerobak pekarangan (YARD_EXTRA.kedai) sah untuk tahap 1–3, stok 0 / ada, siang / malam,
// berbeda antartahap, dan tidak melewati tepi lantai rumah (pekarangan digambar sebelum rumah).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DAPUR_ICON_KEYS, gerobakSVG, builtinCatalog, itemIcon, YARD_EXTRA, KEDAI_YARD, kedaiYardSpot,
  houseLayout, houseYardSVG, houseYardBounds, houseIso, HOUSE_T, type ItemKind,
} from '@kb/shared';

const BAHAN: readonly string[] = DAPUR_ICON_KEYS.bahan, MASAKAN: readonly string[] = DAPUR_ICON_KEYS.masakan;
const SEMUA = [...BAHAN, ...MASAKAN];
const kindOf = (key: string): ItemKind => (BAHAN.includes(key) ? 'material' : 'food');
const icon = (key: string, kind: ItemKind = kindOf(key), colors?: Record<string, string>) =>
  itemIcon({ id: 'x', kind, name: 'x', art: { type: 'builtin', key, ...(colors ? { colors } : {}) }, data: {} });

/** semua tag SVG tertutup rapi dan tidak ada nilai rusak */
function wellFormed(svg: string) {
  const stack: string[] = [];
  for (const m of svg.matchAll(/<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g)) {
    const [, close, name, , self] = m;
    if (self) continue;
    if (close) { if (stack.pop() !== name) return false; } else stack.push(name);
  }
  return stack.length === 0 && !/undefined|NaN|Infinity|\[object/.test(svg);
}
/** titik-titik layar sebuah potongan SVG: sudut poligon / garis, pusat elips & lingkaran (dengan jari-jarinya), awal path */
function titik(svg: string): { x: number; y: number; r: number; glow: boolean }[] {
  const out: { x: number; y: number; r: number; glow: boolean }[] = [];
  for (const m of svg.matchAll(/points="([^"]+)"/g)) for (const p of m[1].trim().split(/\s+/)) { const [x, y] = p.split(',').map(Number); out.push({ x, y, r: 0, glow: false }); }
  for (const m of svg.matchAll(/<(ellipse|circle)([^>]*)>/g)) {
    const a = (n: string) => Number(new RegExp(` ${n}="([-\\d.]+)"`).exec(m[2])?.[1] ?? NaN);
    out.push({ x: a('cx'), y: a('cy'), r: m[1] === 'circle' ? a('r') : a('rx'), glow: /fill-opacity/.test(m[2]) });
  }
  for (const m of svg.matchAll(/ d="M([-\d.]+) ([-\d.]+)/g)) out.push({ x: +m[1], y: +m[2], r: 0, glow: false });
  return out;
}

/** buang isi grup ber-transform (koordinatnya lokal, bukan koordinat kotak ikon) */
function tanpaTransform(svg: string) {
  let out = '', depth = 0, last = 0;
  for (const m of svg.matchAll(/<(\/?)g\b([^>]*)>/g)) {
    if (!depth) out += svg.slice(last, m.index);
    if (m[1]) { if (depth) depth--; } else if (depth || /\btransform=/.test(m[2])) depth++;
    last = m.index! + m[0].length;
  }
  return out + (depth ? '' : svg.slice(last));
}

const TAHAP = [1, 2, 3], STOK = [0, 1, 5, 40];

test('28 ikon Dapur terdaftar: 6 bahan (material) & 22 masakan (food), berlabel, berwarna, tanpa kunci bentrok', () => {
  assert.equal(BAHAN.length, 6);
  assert.equal(MASAKAN.length, 22);
  assert.equal(new Set(SEMUA).size, 28, 'kunci ikon harus unik');
  const cat = builtinCatalog();
  const labels = new Set<string>();
  for (const key of SEMUA) {
    assert.match(key, /^dp[a-z]+$/, `${key}: awalan dp`);
    const kind = kindOf(key), other = kind === 'food' ? 'material' : 'food';
    const def = cat[kind].find((x) => x.key === key);
    assert.ok(def, `${key}: belum terdaftar sebagai ${kind}`);
    assert.ok(!cat[other].some((x) => x.key === key), `${key}: tidak boleh ikut terdaftar sebagai ${other}`);
    // tidak menimpa / tertukar dengan bentuk jenis lain (mebel, aksesori, dinding, ...)
    for (const k of ['furniture', 'wear', 'wallpaper', 'floor', 'seed', 'fish', 'room', 'sahabat'] as ItemKind[]) assert.ok(!cat[k].some((x) => x.key === key), `${key}: bentrok dengan bentuk ${k}`);
    assert.ok(def.label.length >= 4 && /^[A-Z]/.test(def.label), `${key}: label "${def.label}"`);
    assert.ok(!labels.has(def.label), `${key}: label kembar "${def.label}"`);
    labels.add(def.label);
    assert.match(def.colors.main ?? '', /^#[0-9A-Fa-f]{6}$/, `${key}: warna main`);
    for (const v of Object.values(def.colors)) assert.match(v, /^#[0-9A-Fa-f]{6}$/, `${key}: warna ${v}`);
  }
});

test('tiap ikon Dapur tergambar utuh di kotak 64×52 dan berbeda dari semua ikon lain (lama maupun baru)', () => {
  const cat = builtinCatalog();
  const fallback = icon('kunci-yang-tidak-ada', 'food');
  const mine = new Map(SEMUA.map((k) => [k, icon(k)]));
  for (const [key, svg] of mine) {
    assert.match(svg, /^<svg viewBox="0 0 64 52" aria-hidden="true">/, key);
    assert.ok(wellFormed(svg), `${key}: SVG rusak`);
    assert.ok(svg.length > 900, `${key}: gambar terlalu sederhana (${svg.length} byte)`);
    assert.ok(svg.length < 9000, `${key}: gambar terlalu berat (${svg.length} byte)`);
    assert.notEqual(svg, fallback, `${key}: jatuh ke ikon cadangan`);
    assert.ok(svg.includes('#2B2F4A'), `${key}: garis tinta`);
    assert.ok(!/<text|<image|class=/.test(svg), `${key}: ikon tanpa teks, gambar luar, atau kelas animasi`);
    // semua koordinat mutlak tetap di sekitar kotak ikon (tidak ada bagian yang terlempar jauh)
    for (const p of titik(tanpaTransform(svg))) assert.ok(p.x > -8 && p.x < 72 && p.y > -8 && p.y < 60, `${key}: titik (${p.x}, ${p.y}) di luar kotak`);
  }
  // saling berbeda
  const seen = new Map<string, string>();
  for (const [key, svg] of mine) { assert.ok(!seen.has(svg), `${key} sama persis dengan ${seen.get(svg)}`); seen.set(svg, key); }
  // dan tidak memakai ulang gambar ikon yang sudah ada
  for (const kind of ['food', 'material', 'fish', 'seed', 'sahabat'] as ItemKind[])
    for (const old of cat[kind]) {
      if (mine.has(old.key)) continue;
      const svg = icon(old.key, kind);
      assert.ok(!seen.has(svg), `${seen.get(svg)} memakai ulang gambar ${old.key}`);
    }
});

test('warna ikon Dapur bisa diganti dari admin (main & accent benar-benar dipakai)', () => {
  const cat = builtinCatalog();
  for (const key of SEMUA) {
    const def = cat[kindOf(key)].find((x) => x.key === key)!;
    const base = icon(key);
    for (const name of Object.keys(def.colors)) {
      const ganti = icon(key, kindOf(key), { ...def.colors, [name]: '#123456' });
      assert.notEqual(ganti, base, `${key}: warna ${name} tidak berpengaruh`);
      assert.ok(wellFormed(ganti), `${key}: SVG rusak setelah ganti ${name}`);
    }
    // warna tidak sah diabaikan (kembali ke bawaan)
    assert.equal(icon(key, kindOf(key), { main: 'merah' }), base, `${key}: warna tidak sah`);
  }
});

test('gerobakSVG: SVG utuh untuk tahap 1–3, stok 0 & ada, siang & malam; berbeda antartahap & antarkeadaan', () => {
  const all = new Map<string, string>();
  for (const t of TAHAP) {
    const boxes = new Set<string>();
    for (const stok of STOK) for (const night of [false, true]) {
      const svg = gerobakSVG(t, { stok, night });
      assert.ok(wellFormed(svg), `tahap ${t} stok ${stok}: SVG rusak`);
      const vb = /^<svg viewBox="([-\d.]+) ([-\d.]+) ([\d.]+) ([\d.]+)"[^>]*aria-hidden="true">/.exec(svg);
      assert.ok(vb, `tahap ${t}: awal SVG`);
      boxes.add(vb[0]);
      const [x, y, w, h] = vb.slice(1).map(Number);
      // kotak rapat: gerobak 2×1,4 petak (± 115 px) tidak diberi ruang kosong lebar
      assert.ok(w > 70 && w < 150 && h > 70 && h < 160, `tahap ${t}: kotak ${w}×${h}`);
      for (const p of titik(svg)) if (!p.glow) assert.ok(p.x >= x - 0.5 && p.x <= x + w + 0.5 && p.y >= y - 0.5 && p.y <= y + h + 0.5, `tahap ${t} stok ${stok}: titik (${p.x}, ${p.y}) di luar kotak`);
      // uap hanya bila ada stok; papan TUTUP hanya bila stok habis; pendar lampu hanya malam
      assert.equal(svg.includes('kb-asap'), stok > 0, `tahap ${t} stok ${stok}: uap`);
      assert.equal(svg.includes('yd-kedai-tutup'), stok === 0, `tahap ${t} stok ${stok}: tanda tutup`);
      assert.equal(svg.includes('#D8412F'), stok === 0, `tahap ${t} stok ${stok}: papan TUTUP`);
      assert.equal(svg.includes('kb-kelip'), night, `tahap ${t}: pendar lampu`);
      assert.equal(svg.includes('#FFE27A'), night, `tahap ${t}: lampu menyala`);
      assert.ok(!/<text|<image/.test(svg), 'tanpa teks font / gambar luar');
      all.set(`${t}|${stok}|${night}`, svg);
    }
    // kotak pembatas sama untuk semua keadaan satu tahap (panel tidak bergeser saat stok berubah)
    assert.equal(boxes.size, 1, `tahap ${t}: viewBox berubah-ubah`);
    // makin banyak stok makin penuh etalasenya
    assert.ok(all.get(`${t}|1|false`)!.length < all.get(`${t}|5|false`)!.length && all.get(`${t}|5|false`)!.length < all.get(`${t}|40|false`)!.length, `tahap ${t}: isi etalase mengikuti stok`);
  }
  assert.equal(new Set(all.values()).size, all.size, 'tiap tahap × stok × waktu punya gambar sendiri');
  // bawaan: ada stok, siang; tahap di luar 1–3 dijepit
  assert.equal(gerobakSVG(2), gerobakSVG(2, { stok: 12, night: false }));
  assert.equal(gerobakSVG(0, { stok: 3 }), gerobakSVG(1, { stok: 3 }));
  assert.equal(gerobakSVG(9, { stok: 3 }), gerobakSVG(3, { stok: 3 }));
  assert.equal(gerobakSVG(NaN, { stok: 3 }), gerobakSVG(1, { stok: 3 }));
  // ciri tiap tahap: tenda bergaris (2), atap genteng & papan nama (3)
  assert.ok(gerobakSVG(3).length > gerobakSVG(1).length && gerobakSVG(2).length > gerobakSVG(1).length);
  for (const t of TAHAP) assert.ok(gerobakSVG(t).includes(`yd-kedai-t${t}`));
});

test('gerobak hanya memakai kelas animasi yang ada di CSS game (kb-asap, kb-kelip)', () => {
  const css = readFileSync(new URL('../../game/src/app.css', import.meta.url), 'utf8');
  const used = new Set<string>();
  for (const t of TAHAP) for (const stok of [0, 9]) for (const night of [false, true])
    for (const m of (gerobakSVG(t, { stok, night }) + YARD_EXTRA.kedai!({ s: HOUSE_T / 32, iso: houseIso } as any, 0, 0, t, { stok, night })).matchAll(/class="([^"]+)"/g))
      for (const c of m[1].split(/\s+/)) used.add(c);
  const anim = [...used].filter((c) => !c.startsWith('yd-kedai'));
  assert.deepEqual(anim.sort(), ['kb-asap', 'kb-kelip']);
  for (const c of anim) {
    assert.ok(new RegExp(`\\.${c}\\s*\\{[^}]*animation`).test(css), `kelas ${c} tidak ada di app.css`);
    assert.ok(new RegExp(`reduce-motion[^{]*${c}`).test(css), `kelas ${c} harus diam saat Kurangi animasi`);
  }
});

const PLANS = {
  satu: houseLayout([{ id: 'kamar', size: 6 }]),
  kecil: houseLayout([{ id: 'kamar', size: 4 }]),
  dua: houseLayout([{ id: 'kamar', size: 6, gx: 0, gy: 0 }, { id: 'tamu', size: 5, gx: 6, gy: 0 }] as any, () => undefined, { strict: true }),
  lima: houseLayout([
    { id: 'kamar', size: 6, gx: 0, gy: 0 }, { id: 'tamu', size: 6, gx: 6, gy: 0 }, { id: 'dapur', size: 5, gx: 0, gy: 6 },
    { id: 'mandi', size: 4, gx: 6, gy: 6 }, { id: 'halaman', size: 6, theme: 'luar', gx: 10, gy: 6 },
  ] as any),
};
const G = { s: HOUSE_T / 32, iso: houseIso } as any;

test('gerobak pekarangan terdaftar & tergambar untuk tahap 1–3, stok 0 & ada, siang & malam; berbeda antartahap', () => {
  assert.equal(typeof YARD_EXTRA.kedai, 'function', 'YARD_EXTRA.kedai belum diisi art-dapur.ts');
  assert.deepEqual(KEDAI_YARD, { w: 2, d: 1.4 });
  for (const [name, plan] of Object.entries(PLANS)) {
    const [kx, ky] = kedaiYardSpot(plan);
    const tanpa = houseYardSVG(plan);
    const seen = new Set<string>();
    for (const t of TAHAP) for (const stok of [0, 7]) for (const night of [false, true]) {
      const frag = YARD_EXTRA.kedai!(G, kx, ky, t, { stok, night });
      assert.ok(frag.length > 3000, `${name} tahap ${t}: gerobak kosong`);
      assert.ok(wellFormed(frag), `${name} tahap ${t}: potongan SVG rusak`);
      assert.match(frag, new RegExp(`^<g class="yd-kedai yd-kedai-t${t} yd-kedai-${stok ? 'buka' : 'tutup'}">`));
      assert.equal(frag.includes('kb-asap'), stok > 0, `${name} tahap ${t}: uap`);
      assert.equal(frag.includes('kb-kelip'), night, `${name} tahap ${t}: pendar`);
      assert.ok(!seen.has(frag), `${name} tahap ${t} stok ${stok}: gambar kembar`);
      seen.add(frag);
      // pekarangan memuat persis potongan itu, tetap sah & ringan, dan tidak menangkap ketukan
      const yard = houseYardSVG(plan, night, { kedai: { tahap: t, stok } });
      assert.ok(yard.includes(frag), `${name} tahap ${t}: houseYardSVG tidak memuat gerobak`);
      assert.ok(wellFormed(yard), `${name} tahap ${t}: pekarangan rusak`);
      assert.match(yard, /^<g class="yard" pointer-events="none">/);
      assert.ok(yard.length < 80_000, `${name} tahap ${t}: pekarangan terlalu berat (${yard.length} byte)`);
    }
    assert.equal(seen.size, 12);
    assert.ok(!tanpa.includes('yd-kedai'), 'tanpa kedai: tidak ada gerobak');
    // tahap di luar 1–3 dijepit, tidak melempar
    assert.equal(YARD_EXTRA.kedai!(G, kx, ky, 7, { stok: 2, night: false }), YARD_EXTRA.kedai!(G, kx, ky, 3, { stok: 2, night: false }));
    assert.equal(YARD_EXTRA.kedai!(G, kx, ky, 0, { stok: 2, night: false }), YARD_EXTRA.kedai!(G, kx, ky, 1, { stok: 2, night: false }));
  }
});

test('gerobak pekarangan tidak menutupi rumah, tidak keluar tapak ± 2,4 × 1,8 petak, dan berdiri di rumput', () => {
  for (const [name, plan] of Object.entries(PLANS)) {
    const [kx, ky] = kedaiYardSpot(plan);
    const X1 = Math.max(...plan.rooms.map((r) => r.gx + r.w));
    const yb = houseYardBounds(plan);
    // kotak layar dari balok tapak yang diizinkan (u −0,2…2,28 = sampai garis pagar; v −0,22…1,6; tinggi 0…96 px)
    const cs: number[][] = [];
    for (const u of [-0.2, 2.28]) for (const v of [-0.22, 1.6]) for (const z of [0, 96]) { const p = houseIso(kx + u, ky + v); cs.push([p[0], p[1] - z * G.s]); }
    const bx0 = Math.min(...cs.map((p) => p[0])) - 2, bx1 = Math.max(...cs.map((p) => p[0])) + 2, by0 = Math.min(...cs.map((p) => p[1])) - 2, by1 = Math.max(...cs.map((p) => p[1])) + 2;
    for (const t of TAHAP) for (const stok of [0, 7]) for (const night of [false, true]) {
      const pts = titik(YARD_EXTRA.kedai!(G, kx, ky, t, { stok, night }));
      assert.ok(pts.length > 60, `${name} tahap ${t}: titik gambar`);
      let lowest = -Infinity;
      for (const p of pts) {
        // Pekarangan digambar sebelum rumah: titik di kiri-atas garis tepi kanan lantai (x = X1) akan tertimpa lantai rumah.
        // Di layar garis itu memenuhi px + 2·py = 68·X1; jarak ke kanannya (dalam petak) harus tetap positif.
        const jarak = (p.x + 2 * p.y) / (2 * HOUSE_T) - X1 - p.r / 30.4;
        assert.ok(jarak > 0.08, `${name} tahap ${t}${night ? ' malam' : ''}: titik (${p.x}, ${p.y}) r ${p.r} melewati tepi rumah (${jarak.toFixed(2)} petak)`);
        assert.ok(p.x - p.r >= yb.x && p.x + p.r <= yb.x + yb.w && p.y - p.r >= yb.y && p.y + p.r <= yb.y + yb.h, `${name} tahap ${t}: titik di luar pekarangan`);
        if (!p.glow) {
          assert.ok(p.x >= bx0 && p.x <= bx1 && p.y >= by0 && p.y <= by1, `${name} tahap ${t}: titik (${p.x}, ${p.y}) di luar tapak 2,4 × 1,8 petak`);
          lowest = Math.max(lowest, p.y);
        }
      }
      // menapak tanah: titik terbawah gambar ada di sekitar sisi depan tapak (bukan melayang di atasnya)
      const depan = houseIso(kx + KEDAI_YARD.w / 2, ky + KEDAI_YARD.d)[1];
      assert.ok(lowest > depan - 14 && lowest < depan + 24, `${name} tahap ${t}: dasar gambar ${lowest} vs tapak ${depan}`);
    }
  }
});

test('tinggi gambar naik menurut tahap: gerobak dorong < gerobak beratap < kedai kecil', () => {
  const [kx, ky] = kedaiYardSpot(PLANS.satu);
  const top = (t: number) => Math.min(...titik(YARD_EXTRA.kedai!(G, kx, ky, t, { stok: 5, night: false })).filter((p) => !p.glow).map((p) => p.y));
  assert.ok(top(1) > top(2) + 4 && top(2) > top(3) + 6, `puncak ${top(1)}, ${top(2)}, ${top(3)}`);
});
