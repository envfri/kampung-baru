<script lang="ts">
  // Di dalam toko: pet sudah berjalan ke sini dari peta. Yang dijual hanya barang toko ini.
  // Toko pakaian (Butik Benang): tab per bagian tubuh, manekin, "Coba" di pet sendiri & Kaca Pas (beli sekaligus).
  import { onMount } from 'svelte';
  import ItemCard from '../components/ItemCard.svelte';
  import { G, canBuy, effText, fmt, owned, hasItem, run, post, toast, switchRoom, settings, serverNow, fx, mutiara, promoNow, promoNext, musimNow, tahunLewat, item as itemOf } from '../lib/game.svelte';
  import { footprint, itemIcon, renderPet, mannequinSVG, shade, PREMIUM_SETS, PREMIUM_SET_BY_KEY, setPrice, promosOf, PROMO_SCOPE_LABEL, growText, isEdisi, EDISI_SPESIAL, EDISI_EFEK, EDISI_NATAL, sisaWaktu, tanggalWIB, keeperMusim } from '@kb/shared';
  import { api } from '../lib/api';
  import { COIN, PEARL, I } from '../lib/icons';
  import { sfx } from '../lib/sfx';
  import ExpandRooms from '../components/ExpandRooms.svelte';
  import { SAHABAT_BY_ITEM, SAHABAT_INFO, WARGA } from '@kb/shared';
  import { ownsSp, openSahabat } from '../lib/sahabat.svelte';
  import { KD, kedaiOn, loadPesanan, antarPesanan } from '../lib/kedai.svelte';

  /** sapaan penjaga toko; nama, rupa & busananya dari daftar warga (@kb/shared warga.ts) */
  const GREET: Record<string, string> = {
    pasar: 'Jajanan hangat, bibit segar! Mau beli apa hari ini?',
    mebel: 'Mebel kayu jati asli kampung. Pilih yang cocok buat rumahmu!',
    butik: 'Ada model baru, lho. Coba yang mana?',
    mutiara: 'Barang istimewa, khusus dibeli dengan Mutiara.',
    jamu: 'Kurang enak badan? Minum jamu, besok segar lagi!',
    bangunan: 'Mau tambah ruangan, atau perluas ruangan yang ada? Pak Tukang siap!',
  };
  const KEEPERS: Record<string, { name: string; look: any; greet: string; wear?: string[] }> = Object.fromEntries(
    WARGA.map((w) => [w.id, { name: w.name, look: w.look, wear: w.wear, greet: GREET[w.id] ?? `Selamat datang!` }]));
  const KIND_LABEL: Record<string, string> = { food: 'Makanan', seed: 'Bibit', furniture: 'Mebel', wallpaper: 'Dinding', floor: 'Lantai', wear: 'Pakaian', room: 'Ruangan', material: 'Lainnya', fish: 'Ikan', sahabat: 'Sahabat' };
  /** bagian tubuh pakaian, urut seperti tab Butik */
  const SLOT_LABEL: Record<string, string> = { body: 'Baju', head: 'Kepala', face: 'Wajah', neck: 'Leher', back: 'Punggung', hand: 'Dibawa' };
  const SLOT_ORDER = Object.keys(SLOT_LABEL);
  /** celetukan penjaga saat barang dicoba (pendek supaya muat di gelembung) */
  const TRY_LINE: Record<string, string> = {
    body: 'Wah, cocok! Bajunya pas sekali.', head: 'Manis! Coba padukan dengan baju juga.', face: 'Makin bergaya! Mau coba yang lain?',
    neck: 'Serasi sekali di lehernya!', back: 'Keren dilihat dari belakang juga!', hand: 'Pas dibawa jalan-jalan!',
  };

  const loc = $derived((G.catalog?.locations ?? []).find((l: any) => l.id === G.shopId));
  const keeper = $derived(KEEPERS[loc?.id] ?? { name: 'Penjaga toko', look: { color: '#A8D8A0', ear: 'tunas' }, greet: `Selamat datang di ${loc?.name ?? 'toko'}!` });
  /** Natal / Malam Tahun Baru: penjaga berbusana musiman (kupluk, syal, topi pesta) dengan sapaan musiman */
  const keeperM = $derived(G.now > 0 ? keeperMusim(loc?.id, musimNow(), tahunLewat(), String(settings().hitungMundur?.tahun ?? '')) : null);
  const all = $derived((G.catalog?.items ?? []).filter((i) => i.shop === loc?.id && canBuy(i)));
  const cats = $derived([...new Set(all.map((i) => i.kind))]);
  const slotOf = (it: any): string => it?.data?.slot ?? 'head';
  // jam kasar (per menit) supaya status "Baru" tidak memicu hitung ulang tiap detik
  const nowMin = $derived(Math.floor(serverNow() / 60_000));
  const isNew = (it: any) => (it?.new_until ?? 0) > nowMin * 60_000;
  // toko khusus pakaian: tab per bagian tubuh (bukan per jenis)
  const wearShop = $derived(all.length > 0 && all.every((i) => i.kind === 'wear'));
  const slots = $derived(wearShop ? SLOT_ORDER.filter((s) => all.some((i) => slotOf(i) === s)) : []);
  const newIn = (s: string) => all.filter((i) => slotOf(i) === s && isNew(i)).length;
  const anyNew = $derived(all.some(isNew));
  // Edisi Spesial (Toko Mutiara): barang dengan efek bergerak, tab sendiri; terbuka langsung bila ada yang baru
  const edisi = $derived(loc?.kind === 'pearl' ? all.filter(isEdisi) : []);
  // tab Edisi Spesial hanya dibuka langsung bila barang edisi adalah yang terbaru di toko ini (bukan saat ada barang lain yang lebih baru)
  const newest = (edi: boolean) => Math.max(0, ...(G.catalog?.items ?? []).filter((i) => i.shop === G.shopId && isEdisi(i) === edi && isNew(i) && canBuy(i)).map((i) => Number(i.new_until)));
  let cat = $state(newest(true) > 0 && newest(true) >= newest(false) ? 'edisi' : '');
  // koleksi baju baru: tab Baju langsung terbuka
  let slot = $state((G.catalog?.items ?? []).some((i) => i.shop === G.shopId && i.kind === 'wear' && slotOf(i) === 'body' && isNew(i)) ? 'body' : '');
  let confirm = $state('');
  const list = $derived.by(() => {
    if (cat === 'set') return [];
    const l = cat === 'edisi' ? edisi : all.filter((i) => (!cat || i.kind === cat) && (!wearShop || !slot || slotOf(i) === slot));
    // barang baru tampil lebih dulu (yang paling baru di atas); sisanya tetap urutan katalog
    return [...l].sort((a, b) => (isNew(b) ? Number(b.new_until) : 0) - (isNew(a) ? Number(a.new_until) : 0));
  });
  // Edisi Natal (sahabat besar, paket konten 24) di tab Edisi Spesial: spanduk musim dingin & batas jualnya
  const natal = $derived(edisi.filter((i) => i.kind === 'sahabat' && SAHABAT_INFO[SAHABAT_BY_ITEM[i.id]]?.edisi === 'natal'));
  const natalUntil = $derived(natal.map((i) => i.available_to).filter(Boolean).sort()[0] ?? null);
  // set premium (Toko Mutiara): paket semua item yang belum dimiliki dengan diskon, bonus suasana di ruangan
  // set yang barangnya baru (label "Baru!") tampil paling atas; urutan set lain tetap
  const sets = $derived(loc?.kind === 'pearl' ? PREMIUM_SETS.map((st) => {
    const its = st.items.map((id) => all.find((i) => i.id === id)).filter(Boolean) as any[];
    const left = its.filter((i) => !hasItem(i.id));
    return { st, its, left, fresh: its.some(isNew), bp: setPrice(left, Number(settings().premium?.bundleDiscount ?? 20), promosOf(settings()), nowMin * 60_000) };
  }).filter((x) => x.its.length).sort((a, b) => Number(b.fresh) - Number(a.fresh)) : []);
  // promo diskon Mutiara (jadwal dari admin): spanduk di Toko Mutiara + harga coret di kartu barang
  const promo = $derived(nowMin > 0 ? promoNow()[0] ?? null : null);
  const soon = $derived.by(() => { const p = nowMin > 0 ? promoNext() : null; return p && new Date(p.from).getTime() - nowMin * 60_000 < 3 * 86_400_000 ? p : null; });
  function promoText(p: any) {
    const what = p.scope === 'set' ? 'untuk barang set premium' : p.scope === 'pilih' ? 'untuk barang pilihan' : 'untuk semua barang Mutiara';
    return `Diskon ${p.pct}% ${what}${p.edisi ? '' : ' (kecuali Edisi Spesial)'}`;
  }
  async function buySet(x: (typeof sets)[number]) {
    if (confirm !== 'set:' + x.st.key) { confirm = 'set:' + x.st.key; sfx.tap(); return; }
    confirm = '';
    const r: any = await run(() => post('/api/shop/bundle', { set: x.st.key, price: x.bp.price }));
    if (!r) return;
    sfx.level();
    toast(`${x.st.name}: ${r.items.length} item masuk Tas. Pasang 3 atau lebih di satu ruangan untuk suasananya!`, 'good');
  }
  const sellable = $derived(Object.entries(G.me.inventory ?? {}).map(([id, n]) => ({ it: itemOf(id), n: n as number })).filter((x) => x.it && x.it.sell_coin > 0));
  const eventIds = $derived(new Set((G.me.events ?? []).map((e: any) => e.id)));
  const rooms = $derived<any[]>(G.me.rooms ?? []);
  const maxRooms = $derived(settings().house?.maxRooms ?? 18);
  const body = $derived(loc?.style?.body ?? '#FDF1D6');
  const roof = $derived(loc?.style?.roof ?? '#3FA06A');

  onMount(() => { if (!loc?.sells_back) G.shopTab = 'buy'; if (kedaiOn()) loadPesanan(); });
  /** Pesanan Warga: pesanan penjaga toko ini yang belum diantar hari ini (bisa diantar langsung di tokonya) */
  const pesan = $derived.by(() => {
    if (!kedaiOn() || !loc) return null;
    const o = (KD.pesanan?.list ?? []).find((x) => x.npc === loc.id && !x.done);
    const it = o ? itemOf(o.dish) : null;
    return o && it ? { ...o, it, punya: Number(G.me.inventory?.[o.dish] ?? 0) } : null;
  });
  async function antarDiToko() {
    if (!pesan) return;
    const r = await antarPesanan(pesan.slot);
    // naik tahap keakraban: kartu perayaannya ada di panel Kedai-ku
    if (r?.naik) { G.sheetArg = { tab: 'pesanan' }; G.sheet = 'kedai'; }
  }
  function masakDulu() { if (!pesan) return; sfx.tap(); KD.sorot = pesan.dish; G.sheetArg = { tab: 'dapur' }; G.sheet = 'kedai'; }

  function sub(it: any) {
    if (it.kind === 'food') return (it.data?.cure ? 'Menyembuhkan · ' : '') + effText(it.data?.effects);
    const setName = PREMIUM_SET_BY_KEY[it.data?.set]?.name;
    // Edisi Spesial: ukuran / jenis + efeknya
    if (isEdisi(it)) {
      const ef = EDISI_EFEK[it.art?.key] ?? 'Efek bergerak';
      if (it.kind === 'furniture') { const f = footprint(it); return `${f.w}×${f.d} · ✦ ${ef}`; }
      if (it.kind === 'sahabat') return `Sahabat besar · ✦ ${ef}`;
      return `${it.kind === 'floor' ? 'Lantai' : it.kind === 'wallpaper' ? 'Dinding' : KIND_LABEL[it.kind] ?? ''} · ✦ ${ef}`;
    }
    if (it.kind === 'furniture') { const f = footprint(it); return `Ukuran ${f.w}×${f.d}${f.flat ? ' · karpet' : ''}${setName ? ` · ${setName}` : ''}`; }
    if ((it.kind === 'wallpaper' || it.kind === 'floor') && setName) return `${it.kind === 'floor' ? 'Lantai' : 'Dinding'} · ${setName}`;
    if (it.kind === 'seed') return seedLock(it) ? `Terbuka di Lv ${seedLock(it)}` : `Panen dalam ${growText(Number(it.data?.growMinutes) || 1)}`;
    if (it.kind === 'wear') return [SLOT_LABEL[slotOf(it)] ?? '', it.data?.outfit ? `Set ${it.data.outfit}` : ''].filter(Boolean).join(' · ');
    if (it.kind === 'wallpaper') return 'Dinding';
    if (it.kind === 'floor') return 'Lantai';
    if (it.kind === 'room') return `${it.data?.theme === 'luar' ? 'Halaman' : 'Ruangan'} ${it.data?.size ?? 6}×${it.data?.size ?? 6}`;
    // Sahabat Mungil: sifatnya (jadi sahabat, bukan barang di Tas)
    if (it.kind === 'sahabat') { const sp = SAHABAT_BY_ITEM[it.id]; return sp ? SAHABAT_INFO[sp].sifat : 'Sahabat mungil'; }
    return it.description ?? '';
  }
  const ownRoom = (id: string) => rooms.find((r) => r.item === id);
  /** barang bonus ruangan (data.bonusItems): mebel khas disebut namanya, dinding & lantai khusus diringkas */
  function bonusText(ids: unknown) {
    const its = (Array.isArray(ids) ? ids : []).map((id) => itemOf(String(id))).filter(Boolean) as any[];
    const names = its.filter((i) => i.kind !== 'wallpaper' && i.kind !== 'floor').map((i) => i.name);
    const deco = its.some((i) => i.kind === 'wallpaper') && its.some((i) => i.kind === 'floor') ? 'dinding & lantai khusus' : its.some((i) => i.kind === 'wallpaper') ? 'dinding khusus' : its.some((i) => i.kind === 'floor') ? 'lantai khusus' : '';
    return [...names, deco].filter(Boolean).join(' + ');
  }
  /** bibit kebun yang belum terbuka untuk level pet sekarang: level yang dibutuhkan, atau 0 */
  const seedLock = (it: any) => (it.kind === 'seed' && Number(it.data?.minLevel) > (G.me.pet?.level ?? 1) ? Number(it.data.minLevel) : 0);

  async function buy(it: any, currency: 'coin' | 'pearl') {
    // harga Mutiara setelah promo dikirim ke server: bila promo baru saja berakhir/berubah, server menolak (price_changed) dan tidak memotong
    const price = currency === 'coin' ? it.price_coin : mutiara(it).price;
    if ((currency === 'pearl' || price >= 150 || it.kind === 'room') && confirm !== it.id + currency) { confirm = it.id + currency; sfx.tap(); return; }
    confirm = '';
    const r: any = await run(() => post('/api/shop/buy', { itemId: it.id, currency, price }));
    if (!r) return;
    sfx.coin();
    if (it.kind === 'room') { sfx.level(); const inc = bonusText(r.bonus); toast(inc ? `${it.name} sudah dibangun! ${inc[0].toUpperCase()}${inc.slice(1)} sudah masuk Tas. Ketuk Lihat untuk masuk.` : `${it.name} sudah dibangun! Ketuk Lihat untuk masuk.`, 'good', inc ? 4800 : undefined); }
    else if (it.kind === 'sahabat') { sfx.level(); toast(`${r.buddy?.name ?? it.name} si ${it.name} jadi sahabatmu! Atur di Tas › Sahabat Mungil.`, 'good', 3600); }
    else if (isEdisi(it)) { sfx.level(); toast(`✦ ${it.name} masuk Tas. ${it.kind === 'furniture' ? 'Pasang lewat Atur' : 'Pakai dari Tas'} untuk melihat efeknya!`, 'good'); }
    else toast(`${it.name} masuk Tas`, 'good');
  }
  async function sell(it: any) {
    if (confirm !== 'sell:' + it.id) { confirm = 'sell:' + it.id; sfx.tap(); return; }
    confirm = '';
    const r: any = await run(() => post('/api/shop/sell', { itemId: it.id }));
    if (r) { sfx.coin(); toast(`Terjual +${r.earned} koin`, 'good'); }
  }
  function leave() { sfx.tap(); G.view = 'map'; }

  /* ---------- Coba & Kaca Pas: pakaian dicoba di pet sendiri (satu per bagian tubuh), dibeli sekaligus ---------- */
  let tried = $state<Record<string, string>>({});
  let lastTry = $state('');
  const triedItems = $derived(Object.values(tried).map((id) => itemOf(id)).filter(Boolean) as any[]);
  const toBuy = $derived(triedItems.filter((i) => !hasItem(i.id) && canBuy(i)));
  const total = $derived(toBuy.reduce((t, i) => (i.price_coin > 0 ? { ...t, coin: t.coin + i.price_coin } : { ...t, pearl: t.pearl + mutiara(i).price }), { coin: 0, pearl: 0 }));
  const short = $derived(G.me.wallet.coin < total.coin || G.me.wallet.pearl < total.pearl);
  function tryOn(it: any) {
    const s = slotOf(it);
    const next = { ...tried };
    if (next[s] === it.id) delete next[s]; else { next[s] = it.id; lastTry = s; }
    tried = next;
    confirm = '';
    sfx.pop();
  }
  function untry(s: string) { const next = { ...tried }; delete next[s]; tried = next; confirm = ''; sfx.tap(); }
  function clearTried() { tried = {}; confirm = ''; sfx.tap(); }
  async function buyTried() {
    if (confirm !== 'kacapas') { confirm = 'kacapas'; sfx.tap(); return; }
    confirm = '';
    const n = toBuy.length;
    const r: any = await run(() => post('/api/shop/buy-many', { items: toBuy.map((i) => i.id), total }));
    if (!r) return;
    sfx.coin();
    toast(`${n} barang masuk Tas. Ketuk Pakai semua untuk langsung memakainya.`, 'good');
  }
  async function wearTried() {
    const r = await run(() => api.post('/api/pet/look', { wear: { ...tried } }));
    if (!r) return;
    sfx.pop(); fx('hearts');
    toast(`${G.me.pet.name} memakai ${triedItems.length} barang baru!`, 'good');
    tried = {};
  }
  // pakaian set padu-padan lengkap dicoba bersama → celetukan khusus
  const outfitDone = $derived.by(() => {
    const names = triedItems.map((i) => i.data?.outfit).filter(Boolean) as string[];
    return names.find((n) => names.filter((x) => x === n).length >= 2) ?? '';
  });
  const greet = $derived(
    triedItems.length ? (outfitDone ? `Set ${outfitDone}! Cocok sekali.` : TRY_LINE[lastTry] ?? TRY_LINE.body)
      : keeperM ? keeperM.greet : loc?.id === 'butik' && newIn('body') ? 'Koleksi baju baru sudah datang! Mau coba yang mana?' : keeper.greet,
  );
  const fitSvg = $derived.by(() => {
    if (!triedItems.length) return '';
    const p = G.me.pet;
    const wear = { ...(p.wear ?? {}), ...tried };
    return renderPet(p, Object.values(wear).map((id) => itemOf(id as string)).filter(Boolean) as any[], { mood: 'senang', chub: p.chub ?? 0 });
  });

  /** etalase: beberapa barang toko dipajang di rak (rak bawah hanya sisi kiri: tengah ada penjaga, kanan gelembung sapaan) */
  const SLOTS = [[62, 50], [120, 50], [178, 50], [236, 50], [294, 50], [62, 112], [120, 112]];
  const shelfIcon = (it: any, i: number) => itemIcon(it).replace('<svg ', `<svg x="${SLOTS[i][0]}" y="${SLOTS[i][1]}" width="50" height="40" `);
  // daftar id (string) dulu: gambar etalase hanya dibuat ulang bila isinya berubah, bukan tiap detik jam
  const shelfIds = $derived.by(() => {
    // Butik: rak atas memajang aksesori (baru lebih dulu); rak bawah diganti manekin
    if (wearShop) return all.filter((i) => slotOf(i) !== 'body').sort((a, b) => Number(isNew(b)) - Number(isNew(a))).slice(0, 5).map((i) => i.id).join(' ');
    // Toko Mutiara: barang Edisi Spesial dipajang lebih dulu (bergerak di etalase)
    const pool = edisi.length ? [...edisi, ...all.filter((i) => !isEdisi(i))] : all;
    // saat mencoba, rak bawah kiri dipakai pet
    return pool.slice(0, triedItems.length ? 5 : SLOTS.length).map((i) => i.id).join(' ');
  });
  const shelf = $derived(shelfIds.split(' ').map((id) => itemOf(id)).filter(Boolean).map(shelfIcon).join(''));
  /** dua manekin memajang baju, bergiliran setiap hari (baru lebih dulu) */
  const dummyIds = $derived.by(() => {
    if (!wearShop) return '';
    const bodies = all.filter((i) => slotOf(i) === 'body');
    const fresh = bodies.filter(isNew);
    const pool = fresh.length >= 2 ? fresh : bodies;
    if (!pool.length) return '';
    const d = Math.floor(nowMin / 1440);
    return [pool[(d * 2) % pool.length], pool[(d * 2 + 1) % pool.length]].map((i) => i.id).join(' ');
  });
  const dummies = $derived(dummyIds ? dummyIds.split(' ').map((id) => itemOf(id)).filter(Boolean).map((it) => mannequinSVG(it!)) : []);
  // busana musiman menggantikan pakaian penjaga di bagian tubuh yang sama (kebaya Mbak Benang tetap)
  const keeperSvg = $derived.by(() => {
    const base = (keeper.wear ?? []).map((id) => itemOf(id)).filter(Boolean) as any[];
    const extra = keeperM?.wear ?? [];
    const slots = new Set(extra.map((w: any) => w.data?.slot));
    return renderPet(keeper.look, [...base.filter((w) => !slots.has(w.data?.slot)), ...extra]);
  });
</script>

<div class="shop" class:wide={wearShop} style="--body:{body};--roof:{roof};--roofdk:{shade(roof, -0.25)}">
  <div class="front">
    <svg class="scene" class:edfx={edisi.length > 0} viewBox="0 0 400 260" preserveAspectRatio="xMidYMax meet" role="img" aria-label="Di dalam {loc?.name}">
      <rect x="0" y="0" width="400" height="260" fill="var(--body)" />
      <rect x="0" y="196" width="400" height="64" fill={shade(body, -0.18)} />
      <!-- rak barang -->
      <!-- Butik: rak bawah diganti manekin; saat mencoba, rak bawah kiri memberi tempat untuk pet -->
      {#each wearShop ? [92] : [92, 154] as y}{@const cut = y === 154 && !!fitSvg}<rect x={cut ? 140 : 50} y={y} width={cut ? 210 : 300} height="9" rx="3" fill="#B98B4E" stroke="#2B2F4A" stroke-width="2.5" />{/each}
      {@html shelf}
      {#if fitSvg}
        <!-- pet sendiri memakai barang yang sedang dicoba -->
        <g transform="translate(66 197) scale(.66)"><g class="pet-bob">{@html fitSvg}</g></g>
        <g transform="translate(66 106)"><rect x="-36" y="-10" width="72" height="19" rx="9.5" fill="#8FD3A7" stroke="#2B2F4A" stroke-width="2" /><text x="0" y="4" text-anchor="middle" font-family="'Baloo 2',system-ui,sans-serif" font-weight="800" font-size="11" fill="#2B2F4A">Lagi dicoba</text></g>
        {#each [[24, 130], [108, 122], [112, 160]] as [x, y]}<path class="twinkle" d="M{x} {y - 5}l1.5 3.5 3.5 1.5-3.5 1.5-1.5 3.5-1.5-3.5-3.5-1.5 3.5-1.5Z" fill="#F2C94C" stroke="#2B2F4A" stroke-width="1" />{/each}
      {:else if dummies[0]}
        <g transform="translate(60 198) scale(.56)">{@html dummies[0]}</g>
      {/if}
      {#if dummies[1]}<g transform="translate(122 198) scale(.56)">{@html dummies[1]}</g>{/if}
      <!-- tenda/kanopi -->
      <path d="M0 0H400V26H0Z" fill="var(--roof)" stroke="#2B2F4A" stroke-width="3" />
      {#each Array(10) as _, i}<path d="M{i * 40} 24q20 22 40 0Z" fill={i % 2 ? '#FFFDF7' : roof} stroke="#2B2F4A" stroke-width="2.5" stroke-linejoin="round" />{/each}
      <!-- penjaga di balik meja -->
      <g transform="translate(200 192) scale(.82)"><g class="pet-bob">{@html keeperSvg}</g></g>
      <rect x="96" y="196" width="208" height="56" rx="8" fill="#C8955A" stroke="#2B2F4A" stroke-width="3" />
      <rect x="96" y="196" width="208" height="12" rx="6" fill="#E3B370" stroke="#2B2F4A" stroke-width="3" />
      <rect x="150" y="222" width="100" height="22" rx="11" fill="#FFFDF7" stroke="#2B2F4A" stroke-width="2.5" />
      <text x="200" y="238" text-anchor="middle" font-family="'Baloo 2',system-ui,sans-serif" font-weight="800" font-size="13.5" fill="#2B2F4A">{keeper.name}</text>
      <!-- gelembung sapaan di samping penjaga -->
      <path d="M252 132l-14 8 16 2Z" fill="#FFFDF7" stroke="#2B2F4A" stroke-width="2.5" stroke-linejoin="round" />
      <foreignObject x="250" y="98" width="144" height="74"><p class="bubble" xmlns="http://www.w3.org/1999/xhtml">{greet}</p></foreignObject>
      {#if anyNew}
        <!-- pita BARU! di pojok etalase selama ada barang baru -->
        <g class="ribbon"><path d="M0 40L40 0H70L0 70Z" fill="#E0583F" stroke="#2B2F4A" stroke-width="2.5" stroke-linejoin="round" /><path d="M0 46L46 0M0 64L64 0" stroke="#FFFDF7" stroke-width="1.4" stroke-dasharray="3 3" />
          <text transform="translate(27 31) rotate(-45)" text-anchor="middle" font-family="'Baloo 2',system-ui,sans-serif" font-weight="800" font-size="14" fill="#FFFDF7" stroke="#2B2F4A" stroke-width="3" paint-order="stroke">BARU!</text></g>
      {/if}
    </svg>
    <button class="btn sm back" onclick={leave}>{@html I.back} Keluar</button>
  </div>

  <section class="panel" aria-label="Barang di {loc?.name}">
    {#if pesan && !triedItems.length}
      <div class="pesan" role="region" aria-label="Pesanan {keeper.name}">
        <span class="pi">{@html itemIcon(pesan.it)}</span>
        <span class="pt"><b>Pesanan {keeper.name}</b><small>{pesan.qty}× {pesan.it.name} · di Tas: {pesan.punya}</small></span>
        {#if pesan.punya >= pesan.qty}<button class="btn sm hot" disabled={G.busy} onclick={antarDiToko}>Antar <span class="amt">{@html COIN}{fmt(pesan.coin)}</span></button>
        {:else}<button class="btn sm" onclick={masakDulu}>Masak dulu</button>{/if}
      </div>
    {/if}
    {#if triedItems.length && (G.shopTab === 'buy' || !loc?.sells_back)}
      <!-- Kaca Pas: bilah lengket berisi barang yang dicoba -->
      <div class="fit" role="region" aria-label="Kaca Pas">
        <div class="fh"><b>Kaca Pas</b><span>{triedItems.length} dicoba</span><button class="clear" onclick={clearTried}>Lepas semua</button></div>
        <div class="tchips">
          {#each SLOT_ORDER.filter((s) => tried[s]) as s (s)}
            {@const it = itemOf(tried[s])}
            {#if it}<span class="tchip"><span class="tci">{@html itemIcon(it)}</span><span class="tn">{it.name}</span>{#if hasItem(it.id)}<i class="own">Punya</i>{/if}<button class="tx" aria-label="Lepas {it.name}" onclick={() => untry(s)}>×</button></span>{/if}
          {/each}
        </div>
        {#if toBuy.length}
          <button class="btn sm hot buyall" disabled={G.busy || short} onclick={buyTried}>
            {confirm === 'kacapas' ? 'Yakin? Beli' : 'Beli'} {toBuy.length} item ·{#if total.coin}<span class="amt">{@html COIN}{fmt(total.coin)}</span>{/if}{#if total.pearl}<span class="amt">{@html PEARL}{fmt(total.pearl)}</span>{/if}
          </button>
          {#if short}<p class="fnote">{total.coin > G.me.wallet.coin ? 'Koin' : 'Mutiara'} belum cukup untuk semuanya. Lepas beberapa dulu.</p>{/if}
        {:else}
          <button class="btn sm green buyall" disabled={G.busy} onclick={wearTried}>Pakai semua</button>
        {/if}
      </div>
    {/if}
    <header>
      <h2>{loc?.name ?? 'Toko'}</h2>
      <span class="wallet"><span>{@html COIN}<b>{fmt(G.me.wallet.coin)}</b></span><span>{@html PEARL}<b>{fmt(G.me.wallet.pearl)}</b></span></span>
    </header>
    {#if loc?.sells_back}
      <div class="seg">
        <button class:on={G.shopTab === 'buy'} onclick={() => (G.shopTab = 'buy')}>Beli</button>
        <button class:on={G.shopTab === 'sell'} onclick={() => (G.shopTab = 'sell')}>Jual</button>
      </div>
    {/if}
    {#if loc?.kind === 'pearl'}
      <button class="btn block pearlbuy" onclick={() => (G.sheet = 'pearls')}>{@html PEARL} Tambah Mutiara</button>
      {#if promo}
        <div class="promoban" role="note">
          <span class="ptag">-{promo.pct}%</span>
          <div><b>{promo.name}</b><p>{promoText(promo)}{#if sisaWaktu(promo.to, nowMin * 60_000)}{' '}· <span class="pleft">{sisaWaktu(promo.to, nowMin * 60_000)}</span>{/if}</p></div>
        </div>
      {:else if soon}
        <p class="hint psoon">Segera: <b>{soon.name}</b>, diskon {soon.pct}% {PROMO_SCOPE_LABEL[soon.scope as 'semua'].toLowerCase()} mulai {tanggalWIB(soon.from)}.</p>
      {/if}
    {/if}

    {#if G.shopTab === 'buy' || !loc?.sells_back}
      {#if wearShop && slots.length > 1}
        <div class="tabbar slots" role="tablist">
          <button role="tab" aria-selected={!slot} class:on={!slot} onclick={() => (slot = '')}>Semua</button>
          {#each slots as s}<button role="tab" aria-selected={slot === s} class:on={slot === s} onclick={() => (slot = s)}>{SLOT_LABEL[s]}{#if newIn(s) && s === 'body'}<i class="nb">Baru!</i>{/if}</button>{/each}
        </div>
      {:else if cats.length > 1}
        <div class="tabbar" role="tablist">
          <button role="tab" aria-selected={!cat} class:on={!cat} onclick={() => (cat = '')}>Semua</button>
          {#if edisi.length}<button role="tab" class="edtab" aria-selected={cat === 'edisi'} class:on={cat === 'edisi'} onclick={() => (cat = 'edisi')}>{EDISI_SPESIAL.badge}{#if edisi.some(isNew)}<i class="nb">Baru!</i>{/if}</button>{/if}
          {#if sets.length}<button role="tab" class="settab" aria-selected={cat === 'set'} class:on={cat === 'set'} onclick={() => (cat = 'set')}>Set ✦{#if sets.some((x) => x.fresh)}<i class="nb">Baru!</i>{/if}</button>{/if}
          {#each cats as k}<button role="tab" aria-selected={cat === k} class:on={cat === k} onclick={() => (cat = k)}>{KIND_LABEL[k] ?? k}</button>{/each}
        </div>
      {/if}
      {#if wearShop && !triedItems.length}
        {@const n = list.filter(isNew).length}
        <p class="hint">{n ? `${n} ${slot === 'body' ? 'baju' : 'barang'} baru! ` : ''}Ketuk <b>Coba</b> untuk melihatnya di {G.me.pet.name} sebelum membeli.</p>
      {/if}
      {#if cat === 'edisi'}
        <div class="edban" role="note">
          <svg class="edstars edfx" viewBox="0 0 120 40" aria-hidden="true">{#each [[14, 12, 5, 0], [40, 28, 3.6, 0.5], [70, 10, 4.4, 1], [96, 26, 3.2, 0.3], [110, 9, 2.8, 0.8]] as [x, y, r, d]}<g transform="translate({x} {y})"><g class="ed-twinkle" style="animation-delay:-{d}s"><path d="M0 {-r}Q{r * 0.18} {-r * 0.18} {r} 0Q{r * 0.18} {r * 0.18} 0 {r}Q{-r * 0.18} {r * 0.18} {-r} 0Q{-r * 0.18} {-r * 0.18} 0 {-r}Z" fill="#FFE27A" /></g></g>{/each}</svg>
          <b>{EDISI_SPESIAL.badge}</b>
          <p>{EDISI_SPESIAL.desc}</p>
        </div>
        {#if natal.length}
          <div class="natban" role="note">
            <svg class="natsnow edfx" viewBox="0 0 120 40" aria-hidden="true">{#each [[12, 12, 3.4, 0], [38, 28, 2.6, -1.6], [66, 10, 3, -0.8], [94, 26, 2.4, -2.4], [110, 9, 2.8, -3.2]] as [x, y, r, d]}<g transform="translate({x} {y})"><g class="nt-flake" style="animation-delay:{d}s"><path d="M0 {-r}V{r}M{-r * 0.87} {-r / 2}L{r * 0.87} {r / 2}M{-r * 0.87} {r / 2}L{r * 0.87} {-r / 2}" stroke="#FFFFFF" stroke-width="1.4" stroke-linecap="round" /></g></g>{/each}</svg>
            <b>✦ {EDISI_NATAL.name}</b>
            <p>{natal.map((i) => i.name).join(' & ')}: {EDISI_NATAL.desc}{natalUntil ? ` Dijual sampai ${tanggalWIB(natalUntil)}.` : ''}</p>
          </div>
        {/if}
      {/if}
      {#if cat === 'set'}
        <p class="hint">Paket berisi semua item set yang belum kamu punya, hemat {settings().premium?.bundleDiscount ?? 20}%{#if promo}{' '}(selama promo kamu dapat harga yang lebih murah: diskon paket atau diskon promo, tidak ditumpuk){/if}. Pasang {settings().premium?.bonusMin ?? 3} item atau lebih dari set yang sama di satu ruangan untuk efek suasana.</p>
        {#each sets as x (x.st.key)}
          <div class="set" style="--sc:{x.st.color}">
            <div class="sh"><b>{x.st.name}{#if x.fresh}<i class="nb inl">Baru!</i>{/if}</b><span>{x.its.length - x.left.length}/{x.its.length} dimiliki</span></div>
            <p class="sd">{x.st.desc}</p>
            <div class="sicons">{#each x.its as i (i.id)}<span class:own={hasItem(i.id)} title={i.name}>{@html itemIcon(i)}</span>{/each}</div>
            <p class="sb">✦ Suasana: {x.st.bonus}</p>
            {#if x.left.length}
              <button class="btn hot sbuy" class:sure={confirm === 'set:' + x.st.key} disabled={G.busy || G.me.wallet.pearl < x.bp.price} onclick={() => buySet(x)}>
                {#if confirm === 'set:' + x.st.key}Yakin? {@html PEARL}{x.bp.price}{:else}Beli paket {x.left.length} item · {@html PEARL}{x.bp.price}{#if x.bp.total > x.bp.price}<s>{x.bp.total}</s>{/if}{/if}
              </button>
            {:else}<span class="chip done">Set lengkap ✓</span>{/if}
          </div>
        {/each}
      {:else if list.length === 0}<p class="muted">Belum ada barang di toko ini.</p>{/if}
      {#if loc?.id === 'bangunan' && !cat}
        <div class="expand"><b>Perluas ruangan</b><ExpandRooms /></div>
      {/if}
      {#if list.some((i) => i.kind === 'room')}<p class="hint">Ruangan baru langsung jadi bagian rumahmu ({rooms.length}/{maxRooms} ruangan). Pindah ruangan lewat tombol nama ruangan di Rumah.</p>{/if}
      <div class="grid">
        {#each list as it (it.id)}
          {@const mine = it.kind === 'room' ? ownRoom(it.id) : null}
          {@const buddyOwned = it.kind === 'sahabat' && ownsSp(SAHABAT_BY_ITEM[it.id] ?? '')}
          {@const on = it.kind === 'wear' && tried[slotOf(it)] === it.id}
          {@const left = isEdisi(it) ? sisaWaktu(it.available_to, nowMin * 60_000) : ''}
          {@const pp = mutiara(it)}
          <ItemCard {it} sub={sub(it)} tried={on} badge={it.event_id && eventIds.has(it.event_id) ? 'Event' : mine || buddyOwned ? 'Punya' : owned(it.id) ? `×${owned(it.id)}` : isNew(it) ? 'Baru' : ''}>
            {#if left}<span class="cd" title="Edisi terbatas">⏳ {left}</span>{/if}
            {#if pp.promo}<span class="pcut" title={pp.promo.name}>Diskon {pp.promo.pct}%</span>{/if}
            {#if it.kind === 'room' && bonusText(it.data?.bonusItems)}<p class="incl"><b>Termasuk:</b> {bonusText(it.data?.bonusItems)}</p>{/if}
            <div class="acts">
              {#if it.kind === 'wear'}
                <button class="btn sm try" class:on aria-pressed={on} onclick={() => tryOn(it)}>{#if on}✓ Dicoba{:else}{@html I.hanger}Coba{/if}</button>
              {/if}
              {#if mine}
                <button class="btn sm" onclick={() => { switchRoom(mine.id); G.view = 'home'; }}>Lihat</button>
              {:else if buddyOwned}
                <button class="btn sm" onclick={() => openSahabat('saya')}>Lihat</button>
              {:else if it.kind === 'room' && rooms.length >= maxRooms}
                <button class="btn sm" disabled>Rumah penuh</button>
              {:else if seedLock(it)}
                <button class="btn sm" disabled>Lv {seedLock(it)}</button>
              {:else}
                {#if it.price_coin > 0}
                  <button class="btn sm" class:hot={confirm === it.id + 'coin'} disabled={G.busy || G.me.wallet.coin < it.price_coin} onclick={() => buy(it, 'coin')}>
                    {#if confirm === it.id + 'coin'}Yakin?{:else}{@html COIN}{fmt(it.price_coin)}{/if}
                  </button>
                {/if}
                {#if it.price_pearl > 0}
                  <button class="btn sm" class:hot={confirm === it.id + 'pearl'} disabled={G.busy || G.me.wallet.pearl < pp.price} onclick={() => buy(it, 'pearl')}>
                    {#if confirm === it.id + 'pearl'}Yakin?{:else}{@html PEARL}{fmt(pp.price)}{#if pp.promo}<s class="was">{fmt(pp.base)}</s>{/if}{/if}
                  </button>
                {/if}
              {/if}
            </div>
          </ItemCard>
        {/each}
      </div>
    {:else}
      {#if sellable.length === 0}<p class="muted">Tidak ada barang yang bisa dijual. Hasil kebun, ikan, dan barang bekas bisa dijual di sini.</p>{/if}
      <div class="grid">
        {#each sellable as { it, n } (it!.id)}
          <ItemCard it={it!} sub="Punya {n}">
            <button class="btn sm" class:hot={confirm === 'sell:' + it!.id} disabled={G.busy} onclick={() => sell(it)}>
              {#if confirm === 'sell:' + it!.id}Jual?{:else}+{@html COIN}{it!.sell_coin}{/if}
            </button>
          </ItemCard>
        {/each}
      </div>
    {/if}
  </section>
</div>

<style>
  .set { display: flex; flex-direction: column; gap: 6px; border: 2.5px solid var(--ink); border-radius: 18px; padding: 10px 12px; background: var(--paper); box-shadow: 0 3px 0 var(--ink); border-top: 8px solid var(--sc); }
  .sh { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; }
  .sh b { font-size: 17px; font-weight: 800; }
  .sh span { font-size: 13px; font-weight: 700; color: var(--muted); }
  .sd, .sb { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
  .sb { color: var(--ink); }
  .sicons { display: grid; grid-template-columns: repeat(6, 1fr); gap: 4px; }
  .sicons span { aspect-ratio: 1; border-radius: 10px; background: var(--soft); display: grid; place-items: center; opacity: .55; }
  .sicons span.own { opacity: 1; box-shadow: inset 0 0 0 2px #3FA06A; }
  .sicons :global(svg) { width: 100%; height: 100%; }
  .sbuy { gap: 4px; }
  .sbuy :global(svg) { width: 18px; height: 18px; }
  .sbuy s { margin-left: 4px; opacity: .6; font-weight: 700; }
  .chip.done { align-self: flex-start; background: #DCEFE8; color: #1E7A63; font-weight: 800; border-radius: 999px; padding: 2px 10px; }
  .shop { position: absolute; inset: 0; display: flex; flex-direction: column; background: var(--body); }
  .front { position: relative; flex: 0 0 auto; height: min(44dvh, 380px); padding-top: calc(var(--safe-t) + 100px); }
  .scene { display: block; width: 100%; height: 100%; }
  .bubble { margin: 0; box-sizing: border-box; max-height: 72px; overflow: hidden; background: var(--paper); border: 2px solid var(--ink); border-radius: 12px; padding: 4px 8px; font-weight: 700; font-size: 11.5px; line-height: 1.2; text-align: left; color: var(--ink); font-family: var(--font); }
  .back { position: absolute; left: max(10px, var(--safe-l)); bottom: 10px; }
  .panel { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; display: flex; flex-direction: column; gap: 12px; background: var(--paper); border-top: 3px solid var(--ink); border-radius: 24px 24px 0 0; padding: 14px max(14px, var(--safe-r)) calc(var(--safe-b) + 96px) max(14px, var(--safe-l)); }
  .panel > :global(*) { flex-shrink: 0; }
  header { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
  h2 { margin: 0; font-size: 22px; font-weight: 800; }
  .wallet { display: flex; gap: 6px; }
  .wallet span { display: inline-flex; align-items: center; gap: 4px; border: 2px solid var(--ink); border-radius: 999px; padding: 1px 8px 1px 4px; font-weight: 800; font-size: 15px; background: var(--soft); }
  .wallet :global(svg) { width: 20px; height: 20px; }
  .seg { display: flex; border: 2.5px solid var(--ink); border-radius: 12px; overflow: hidden; }
  .seg button { flex: 1; border: 0; background: var(--paper); font-weight: 800; font-size: 15px; min-height: 38px; cursor: pointer; }
  .seg button.on { background: var(--coin); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 10px; }
  .pearlbuy { background: #ECE6F6; }
  .hint { margin: 0; font-size: 13.5px; font-weight: 600; background: #E6F3EC; border-radius: 10px; padding: 6px 10px; overflow-wrap: anywhere; }
  .muted { margin: 0; }
  /* tombol di kartu: Coba + harga, turun ke baris baru bila kartu sempit */
  .acts { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px; margin-top: 2px; }
  .try { background: #fff; gap: 4px; padding: 4px 8px; }
  .try.on { background: #8FD3A7; }
  .try :global(svg) { width: 18px; height: 18px; }
  @media (max-width: 380px) { .try :global(svg) { display: none; } }
  /* lencana "Baru!" di tab Baju */
  .slots > button { position: relative; }
  .nb { position: absolute; top: -9px; right: -9px; font-style: normal; background: var(--low); color: #fff; border: 2px solid var(--ink); border-radius: 9px; font-size: 10.5px; font-weight: 800; padding: 0 5px; line-height: 15px; transform: rotate(8deg); white-space: nowrap; }
  .slots { padding-top: 8px; }
  /* Kaca Pas: lengket di atas panel saat digulir */
  .pesan { display: flex; align-items: center; gap: 8px; background: #FFF4D6; border: 2.5px solid var(--ink); border-radius: 16px; padding: 7px 10px; margin-bottom: 8px; }
  .pesan .pi { flex: none; width: 40px; height: 40px; display: grid; place-items: center; background: #FFFDF7; border: 2px solid var(--ink); border-radius: 10px; }
  .pesan .pi :global(svg) { width: 34px; height: 34px; }
  .pesan .pt { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.15; }
  .pesan .pt b { font-size: 14px; }
  .pesan .pt small { font-size: 12.5px; font-weight: 600; color: var(--muted); }
  .pesan .btn { flex: none; }
  .pesan .amt { display: inline-flex; align-items: center; gap: 2px; margin-left: 3px; }
  .pesan .amt :global(svg) { width: 15px; height: 15px; }
  .fit { position: sticky; top: 0; z-index: 3; display: flex; flex-direction: column; gap: 6px; background: #E6F3EC; border: 2.5px solid var(--ink); border-radius: 16px; padding: 8px 10px; box-shadow: 0 3px 0 var(--ink); }
  /* tutup celah padding di atas bilah supaya kartu yang digulir tidak terlihat di atasnya */
  .fit::before { content: ''; position: absolute; left: -20px; right: -20px; top: -17px; height: 14.5px; background: var(--paper); }
  .fh { display: flex; align-items: baseline; gap: 8px; min-width: 0; }
  .fh b { font-size: 17px; font-weight: 800; }
  .fh span { font-size: 13px; font-weight: 700; color: var(--muted); }
  .clear { margin-left: auto; border: 0; background: none; padding: 2px 0; font: 700 13px var(--font); color: #A93A27; text-decoration: underline; cursor: pointer; min-height: 28px; }
  .tchips { display: flex; gap: 6px; flex-wrap: wrap; }
  .tchip { display: inline-flex; align-items: center; gap: 4px; min-width: 0; max-width: 100%; background: #fff; border: 2px solid var(--ink); border-radius: 10px; padding: 1px 2px; font-weight: 700; font-size: 13px; line-height: 1.15; }
  .tn { min-width: 0; overflow-wrap: anywhere; }
  .tci { width: 34px; height: 22px; background: var(--tint); border-radius: 6px; display: grid; place-items: center; }
  .tci :global(svg) { width: 32px; height: 21px; }
  .own { font-style: normal; font-size: 11px; font-weight: 800; color: #1E7A4C; }
  .tx { border: 0; background: none; font: 800 16px var(--font); color: var(--muted); width: 26px; height: 26px; padding: 0; cursor: pointer; }
  .buyall { align-self: stretch; gap: 5px; flex-wrap: wrap; }
  .buyall .amt { display: inline-flex; align-items: center; gap: 3px; }
  .buyall :global(svg) { width: 18px; height: 18px; }
  .fnote { margin: 0; font-size: 12.5px; font-weight: 700; color: #A93A27; }
  /* layar pendek: Kaca Pas lebih ringkas supaya kartu tetap terlihat */
  @media (max-height: 700px) {
    .fit { padding: 5px 8px; gap: 4px; }
    .fh b { font-size: 15px; }
    .tci { display: none; }
    .tchip { padding: 1px 2px 1px 7px; }
    .buyall { min-height: 32px; }
  }
  .twinkle { animation: twinkle 1.6s ease-in-out infinite; transform-box: fill-box; transform-origin: center; }
  .twinkle:nth-of-type(2n) { animation-delay: -.8s; }
  @keyframes twinkle { 50% { opacity: .35; transform: scale(.7); } }
  @media (prefers-reduced-motion: reduce) { .twinkle { animation: none; } }
  /* Pengaturan › Kurangi animasi (pilihan di game) */
  :global(:root.reduce-motion) .twinkle { animation: none; }
  @media (min-width: 900px) and (min-aspect-ratio: 1/1) {
    .shop { flex-direction: row; }
    .front { flex: 1; height: auto; padding: calc(var(--safe-t) + 96px) 0 96px; }
    .back { bottom: 110px; left: 20px; }
    .panel { flex: 0 0 460px; margin: calc(var(--safe-t) + 108px) 14px 96px 0; border: 3px solid var(--ink); border-radius: 22px; box-shadow: 0 5px 0 var(--ink); padding-bottom: 16px; }
    /* Butik: panel lebih lebar; kartu cukup lebar untuk Coba + harga dalam satu baris */
    .wide .panel { flex-basis: min(800px, 54vw); }
    .wide .grid { grid-template-columns: repeat(auto-fill, minmax(166px, 1fr)); }
    .wide .acts { gap: 5px; }
    .wide .acts .btn.sm { padding: 4px 8px; }
  }
  /* label "Baru!" di tab Set & di judul kartu set yang barangnya baru */
  .tabbar > button.settab { position: relative; }
  .nb.inl { position: static; display: inline-block; margin-left: 6px; vertical-align: 2px; transform: rotate(-4deg); }
  /* Edisi Spesial: tab bercahaya emas, spanduk malam berbintang, hitung mundur */
  .tabbar > button.edtab { position: relative; background: #2B3A6B; color: #FFE27A; }
  .tabbar > button.edtab.on { background: #FFE27A; color: #2B3A6B; box-shadow: inset 0 0 0 2px #2B3A6B; }
  .edban { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 2px; border: 2.5px solid var(--ink); border-radius: 16px; padding: 8px 12px 10px; background: linear-gradient(120deg, #22305E, #3B3F8C 60%, #6A3D7A); color: #FFFDF7; box-shadow: 0 3px 0 var(--ink); }
  .edban b { position: relative; font-size: 17px; font-weight: 800; color: #FFE27A; }
  .edban p { position: relative; margin: 0; font-size: 13px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
  .edstars { position: absolute; right: 6px; top: 4px; width: 120px; height: 40px; opacity: .9; pointer-events: none; }
  .natban { position: relative; overflow: hidden; display: flex; flex-direction: column; gap: 2px; border: 2.5px solid var(--ink); border-radius: 16px; padding: 8px 12px 10px; background: linear-gradient(120deg, #1F5A3D, #2E7A50 55%, #A8322A); color: #FFFDF7; box-shadow: 0 3px 0 var(--ink); }
  .natban b { position: relative; font-size: 17px; font-weight: 800; color: #FFE27A; }
  .natban p { position: relative; margin: 0; font-size: 13px; font-weight: 600; line-height: 1.3; overflow-wrap: anywhere; }
  .natsnow { position: absolute; right: 6px; top: 4px; width: 120px; height: 40px; opacity: .9; pointer-events: none; }
  .pcut { font-size: 12px; font-weight: 800; color: #fff; background: #C8372D; border-radius: 999px; padding: 0 8px; align-self: flex-start; }
  .was { margin-left: 4px; font-weight: 700; opacity: 0.7; font-size: 0.85em; }
  .promoban { display: flex; gap: 10px; align-items: center; margin: 8px 0 4px; padding: 10px 12px; border-radius: 14px; background: linear-gradient(135deg, #FFF0D9, #FFE1E1); border: 2px solid #E0583F; color: #4A2418; }
  .promoban .ptag { flex: none; font-size: 18px; font-weight: 900; color: #fff; background: #C8372D; border-radius: 12px; padding: 6px 9px; transform: rotate(-4deg); }
  .promoban b { font-size: 15px; }
  .promoban p { margin: 2px 0 0; font-size: 13px; line-height: 1.35; }
  .promoban .pleft { font-weight: 800; color: #8E2A1E; white-space: nowrap; }
  .psoon { margin-top: 6px; }
  .cd { font-size: 12px; font-weight: 800; color: #8E2A1E; background: #FFE9D6; border: 1.5px solid #E0583F; border-radius: 999px; padding: 0 8px; }
  .incl { margin: 0; font-size: 12px; font-weight: 700; line-height: 1.2; color: #6B3FA0; background: #F1EAFB; border-radius: 8px; padding: 2px 6px; overflow-wrap: anywhere; }
  .incl b { font-weight: 800; }
  .expand { display: flex; flex-direction: column; gap: 6px; background: #FFF4D6; border: 2px solid var(--ink); border-radius: 14px; padding: 8px 10px; margin-bottom: 8px; }
  .expand b { font-size: 15px; }
</style>
