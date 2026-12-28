// Gambar paket konten 33 "Pesanan Warga" (art-warga.ts): enam ikon resep rahasia terdaftar sebagai makanan, tergambar utuh
// di kotak 64×52, saling berbeda, tidak menyalin gambar masakan Dapur (atau ikon lain), dan warnanya bisa diganti admin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WARGA_ICON_KEYS, DAPUR_ICON_KEYS, builtinCatalog, itemIcon, type ItemKind } from '@kb/shared';

const SEMUA: readonly string[] = WARGA_ICON_KEYS;
const MASAKAN: readonly string[] = DAPUR_ICON_KEYS.masakan;
const KINDS: ItemKind[] = ['food', 'furniture', 'wear', 'wallpaper', 'floor', 'seed', 'fish', 'material', 'room', 'sahabat'];
const icon = (key: string, colors?: Record<string, string>, kind: ItemKind = 'food') =>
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
/** titik mutlak sebuah SVG: tepi kiri-atas & kanan-bawah elips, lingkaran & kotak (yang tidak diputar), awal tiap path */
function titik(svg: string): { x: number; y: number }[] {
  const out: { x: number; y: number }[] = [];
  for (const m of svg.matchAll(/<(ellipse|circle|rect)([^>]*)>/g)) {
    if (/\btransform=/.test(m[2])) continue;
    const a = (n: string) => Number(new RegExp(` ${n}="([-\\d.]+)"`).exec(m[2])?.[1] ?? NaN);
    if (m[1] === 'rect') out.push({ x: a('x'), y: a('y') }, { x: a('x') + a('width'), y: a('y') + a('height') });
    else { const rx = m[1] === 'circle' ? a('r') : a('rx'), ry = m[1] === 'circle' ? a('r') : a('ry'); out.push({ x: a('cx') - rx, y: a('cy') - ry }, { x: a('cx') + rx, y: a('cy') + ry }); }
  }
  for (const m of svg.matchAll(/ d="M([-\d.]+) ([-\d.]+)/g)) out.push({ x: +m[1], y: +m[2] });
  return out;
}
/** bentuk (isi atribut d) yang cukup panjang untuk disebut gambar, bukan sekadar garis kecil */
const bentuk = (svg: string) => new Set([...svg.matchAll(/ d="([^"]{40,})"/g)].map((m) => m[1]));
/** jumlah bentuk yang digambar */
const jumlahBentuk = (svg: string) => [...svg.matchAll(/<(path|ellipse|circle|rect)\b/g)].length;
/** semua warna isian & garis yang dipakai */
const warna = (svg: string) => new Set([...svg.matchAll(/(?:fill|stroke)="(#[0-9A-Fa-f]{6})"/g)].map((m) => m[1].toUpperCase()));

test('enam ikon Pesanan Warga terdaftar sebagai makanan (food), berlabel, berwarna main & accent, tanpa kunci bentrok', () => {
  assert.deepEqual([...SEMUA], ['wgserabikinca', 'wgnasiliwet', 'wgpudingstroberi', 'wgesmutiara', 'wgjussehat', 'wgnasibungkus']);
  const cat = builtinCatalog();
  const labels = new Set(cat.food.filter((x) => !SEMUA.includes(x.key)).map((x) => x.label));
  for (const key of SEMUA) {
    assert.match(key, /^wg[a-z]+$/, `${key}: awalan wg`);
    assert.ok(!MASAKAN.includes(key) && !(DAPUR_ICON_KEYS.bahan as readonly string[]).includes(key), `${key}: bentrok dengan kunci Dapur`);
    assert.equal(cat.food.filter((x) => x.key === key).length, 1, `${key}: belum terdaftar (tepat sekali) sebagai food`);
    // tidak ikut terdaftar sebagai jenis lain (bahan, mebel, aksesori, dinding, ...)
    for (const k of KINDS) if (k !== 'food') assert.ok(!cat[k].some((x) => x.key === key), `${key}: bentrok dengan bentuk ${k}`);
    const def = cat.food.find((x) => x.key === key)!;
    assert.ok(def.label.length >= 4 && /^[A-Z]/.test(def.label), `${key}: label "${def.label}"`);
    assert.ok(!labels.has(def.label), `${key}: label kembar "${def.label}"`);
    labels.add(def.label);
    assert.deepEqual(Object.keys(def.colors).sort(), ['accent', 'main'], `${key}: warna main & accent`);
    for (const v of Object.values(def.colors)) assert.match(v, /^#[0-9A-Fa-f]{6}$/, `${key}: warna ${v}`);
    assert.notEqual(def.colors.main.toUpperCase(), def.colors.accent.toUpperCase(), `${key}: main & accent sama`);
  }
});

test('tiap ikon Pesanan Warga tergambar utuh di kotak 64×52 (tidak kosong, tidak jatuh ke ikon cadangan)', () => {
  const fallback = icon('kunci-yang-tidak-ada');
  for (const key of SEMUA) {
    const svg = icon(key);
    assert.match(svg, /^<svg viewBox="0 0 64 52" aria-hidden="true">/, key);
    assert.ok(svg.endsWith('</svg>') && wellFormed(svg), `${key}: SVG rusak`);
    assert.ok(svg.length > 1500, `${key}: gambar terlalu sederhana (${svg.length} byte)`);
    assert.ok(svg.length < 9000, `${key}: gambar terlalu berat (${svg.length} byte)`);
    assert.notEqual(svg, fallback, `${key}: jatuh ke ikon cadangan`);
    assert.ok(svg.includes('#2B2F4A'), `${key}: garis tinta`);
    assert.ok(warna(svg).size >= 6, `${key}: terlalu sedikit warna (${warna(svg).size})`);
    // aman ditaruh berkali-kali dalam satu halaman: tanpa teks, gambar luar, kelas animasi, id, atau rujukan url(#...)
    assert.ok(!/<text|<image|class=|\bid=|url\(|<style|<script|href=/.test(svg), `${key}: hanya bentuk SVG polos`);
    // semua koordinat mutlak tetap di dalam kotak ikon (tidak ada bagian yang terpotong / terlempar)
    assert.ok(jumlahBentuk(svg) >= 12, `${key}: terlalu sedikit bentuk (${jumlahBentuk(svg)})`);
    const pts = titik(tanpaTransform(svg));
    assert.ok(pts.length >= 12, `${key}: titik gambar`);
    for (const p of pts) assert.ok(p.x >= 0 && p.x <= 64 && p.y >= 0 && p.y <= 52, `${key}: titik (${p.x}, ${p.y}) di luar kotak`);
    // gambar mengisi kartu: melebar & meninggi, bukan coretan di satu sudut
    const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
    const lebar = Math.max(...xs) - Math.min(...xs), tinggi = Math.max(...ys) - Math.min(...ys);
    assert.ok(lebar > 28 && tinggi > 26, `${key}: gambar terlalu kecil (${lebar.toFixed(1)} × ${tinggi.toFixed(1)})`);
    // ikon makanan tetap sama bila dipanggil ulang (tanpa acak)
    assert.equal(icon(key), svg, `${key}: gambar berubah-ubah`);
  }
});

test('ikon Pesanan Warga saling berbeda dan berbeda dari 22 masakan Dapur maupun ikon lama', () => {
  const cat = builtinCatalog();
  const mine = new Map(SEMUA.map((k) => [k, icon(k)]));
  assert.equal(MASAKAN.length, 22);
  // tidak ada dua yang sama persis
  assert.equal(new Set(mine.values()).size, SEMUA.length, 'ada ikon Pesanan Warga yang kembar');
  const lain: [string, string][] = [];
  for (const key of MASAKAN) {
    const svg = icon(key);
    assert.ok(svg.length > 900, `${key}: masakan Dapur pembanding kosong`);
    lain.push([key, svg]);
  }
  // juga semua ikon kecil lain (makanan lama, bahan, ikan, bibit, sahabat)
  for (const kind of ['food', 'material', 'fish', 'seed', 'sahabat'] as ItemKind[])
    for (const old of cat[kind]) if (!mine.has(old.key) && !MASAKAN.includes(old.key)) lain.push([old.key, icon(old.key, undefined, kind)]);
  assert.ok(lain.length > 60, 'pembanding terlalu sedikit');
  for (const [key, svg] of mine) {
    const b = bentuk(svg);
    assert.ok(b.size >= 1, `${key}: bentuk utama`);
    for (const [k2, s2] of [...lain, ...[...mine].filter(([k]) => k !== key)]) {
      assert.notEqual(svg, s2, `${key} sama persis dengan ${k2}`);
      // tidak menyalin gambar: tak satu pun bentuk besarnya dipakai ikon lain
      const sama = [...bentuk(s2)].filter((d) => b.has(d));
      assert.deepEqual(sama, [], `${key} memakai ulang bentuk ${k2}`);
    }
  }
  // tiap ikon punya warna khas sendiri: tidak ada dua resep dengan warna main yang sama
  const mains = SEMUA.map((k) => cat.food.find((x) => x.key === k)!.colors.main.toUpperCase());
  assert.equal(new Set(mains).size, SEMUA.length, 'warna main kembar');
  // dua minuman baru tidak memakai warna minuman Dapur yang sudah ada
  const minumDapur = ['dpesstroberi', 'dptehmelati', 'dpessemangka', 'dpesnanas', 'dpsirupmawar'].map((k) => cat.food.find((x) => x.key === k)!.colors.main.toUpperCase());
  assert.equal(minumDapur.length, 5);
  for (const k of ['wgesmutiara', 'wgjussehat']) assert.ok(!minumDapur.includes(cat.food.find((x) => x.key === k)!.colors.main.toUpperCase()), `${k}: warna minuman kembar dengan minuman Dapur`);
});

test('warna ikon Pesanan Warga bisa diganti dari admin (main & accent benar-benar dipakai)', () => {
  const cat = builtinCatalog();
  for (const key of SEMUA) {
    const def = cat.food.find((x) => x.key === key)!;
    const base = icon(key);
    assert.ok(base.includes(def.colors.main) && base.includes(def.colors.accent), `${key}: warna bawaan tidak tergambar`);
    const hasil = new Set([base]);
    for (const name of ['main', 'accent']) {
      const ganti = icon(key, { ...def.colors, [name]: '#123456' });
      assert.notEqual(ganti, base, `${key}: warna ${name} tidak berpengaruh`);
      assert.ok(ganti.includes('#123456'), `${key}: warna ${name} baru tidak tergambar`);
      assert.ok(!ganti.includes(`"${def.colors[name]}"`), `${key}: warna ${name} lama masih tertinggal`);
      assert.ok(wellFormed(ganti), `${key}: SVG rusak setelah ganti ${name}`);
      // hanya warna yang berubah: bentuknya tetap
      assert.deepEqual([...bentuk(ganti)], [...bentuk(base)], `${key}: bentuk berubah saat ganti ${name}`);
      hasil.add(ganti);
    }
    const dua = icon(key, { main: '#123456', accent: '#654321' });
    assert.ok(dua.includes('#123456') && dua.includes('#654321'), `${key}: ganti dua warna sekaligus`);
    hasil.add(dua);
    assert.equal(hasil.size, 4, `${key}: main & accent harus mengubah bagian gambar yang berbeda`);
    // warna tidak sah diabaikan (kembali ke bawaan)
    assert.equal(icon(key, { main: 'merah', accent: 'url(#x)' }), base, `${key}: warna tidak sah`);
  }
});
