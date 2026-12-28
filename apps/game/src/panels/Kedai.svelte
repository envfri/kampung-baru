<script lang="ts">
  // Kedai-ku: rak & laci gerobak (tab Kedai), memasak (tab Dapur), Pesanan Warga (tab Pesanan), dan Buku Resep.
  // Pembeli dihitung server; panel memuat ulang sendiri saat pembeli berikutnya datang selama panel terbuka.
  import { onMount } from 'svelte';
  import Sheet from '../components/Sheet.svelte';
  import { itemIcon, gerobakSVG, petSVG, isGrup, BAHAN_GRUP, punyaBahan, maksPorsi, wibJam, KEDAI_TAHAP_NAMA, kedaiTahap, WARGA, WARGA_BY_ID, AKRAB_NAMA, AKRAB_RESEP, pesananTeks, wargaWear, type Warga } from '@kb/shared';
  import { G, items, goTo, fmt, serverNow } from '../lib/game.svelte';
  import { KD, loadKedai, masakan, masak, isiRak, tarikRak, ambilLaci, loadPesanan, antarPesanan, pesananBaru, pesananDilihat, resepTerbuka, akrabNama } from '../lib/kedai.svelte';
  import { COIN, PEARL } from '../lib/icons';
  import { sfx } from '../lib/sfx';

  onMount(() => {
    if (G.sheetArg?.tab) KD.tab = G.sheetArg.tab;
    // dibuka dari toko lewat "Masak dulu": resepnya sudah disorot, gulir ke sana
    if (KD.sorot) { const d = KD.sorot; setTimeout(() => document.querySelector(`.r[data-dish="${d}"]`)?.scrollIntoView({ block: 'center' }), 500); setTimeout(() => { if (KD.sorot === d) KD.sorot = null; }, 3200); }
    if (!buka) return;
    loadKedai();
    loadPesanan();
    // pembeli datang selagi panel terbuka: muat ulang beberapa detik sesudah waktunya
    const t = setInterval(() => { const n = KD.view?.nextSaleAt; if (n && serverNow() > n + 2500 && !G.busy) loadKedai(); }, 5000);
    return () => clearInterval(t);
  });

  /** fitur menyala & pet sudah cukup level (kalau belum, panel menjelaskan syaratnya) */
  const buka = $derived(!!G.me?.kedai?.on && !!G.me?.kedai?.open);
  const v = $derived(KD.view);
  const all = $derived(masakan());
  const inv = $derived<Record<string, number>>(G.me?.inventory ?? {});
  const cat = $derived([...items().values()]);
  const nameOf = (id: string) => (isGrup(id) ? BAHAN_GRUP[id].label : items().get(id)?.name ?? id);
  const menit = (ms: number) => { const m = Math.max(1, Math.ceil((ms - serverNow()) / 60_000)); return m < 60 ? `${m} mnt` : `${Math.floor(m / 60)} j ${m % 60} mnt`; };

  /* ---------------- tab Kedai ---------------- */
  /** rak yang sedang dipilih untuk diisi */
  let pick = $state<number | null>(null);
  /** masakan di Tas yang belum ada di rak lain */
  const siapJual = $derived(all.filter((m) => (inv[m.item.id] ?? 0) > 0 && !(v?.stock ?? []).some((s, i) => s && s.dish === m.item.id && i !== pick)));
  const status = $derived.by(() => {
    if (!v) return '';
    if (!v.stok) return v.soldTotal ? 'Rak kosong. Isi lagi supaya warga datang membeli.' : 'Isi rak dengan masakan dari Dapur. Warga membeli satu porsi tiap ' + v.intervalMin + ' menit, juga saat kamu pergi.';
    if (v.penuh) return `Pembeli hari ini sudah ${v.pembeli} orang. Warga datang lagi besok pukul 06.00.`;
    const next = v.nextSaleAt ? `Pembeli berikutnya ±${menit(v.nextSaleAt)} lagi.` : '';
    return `${next}${v.habisAt ? ` Stok habis sekitar pukul ${wibJam(v.habisAt)} WIB.` : ''}`.trim();
  });
  async function isi(dish: string) {
    if (pick === null) return;
    const r = await isiRak(pick, dish);
    if (r) pick = null;
  }

  /* ---------------- tab Dapur ---------------- */
  let porsi = $state<Record<string, number>>({});
  const bisa = (m: { item: any; resep: any }) => maksPorsi(m.resep, inv, cat);
  const qty = (m: { item: any; resep: any }) => Math.max(1, Math.min(porsi[m.item.id] ?? 1, Math.max(1, bisa(m))));
  const step = (id: string, d: number, max: number) => { sfx.tap(); porsi[id] = Math.max(1, Math.min(max, (porsi[id] ?? 1) + d)); };
  async function doMasak(m: { item: any; resep: any }) {
    const r = await masak(m.item.id, qty(m));
    if (r) porsi[m.item.id] = 1;
  }
  // resep rahasia yang belum diajarkan tidak tampil di Dapur (ada di kartu warga & Buku Resep)
  const terbuka = $derived(all.filter((m) => resepTerbuka(m.resep, v?.level ?? 1)));
  const terkunci = $derived(all.filter((m) => !m.resep.rahasia && m.resep.lv > (v?.level ?? 1)));
  /** ada resep terbuka yang hanya kurang bahan Pasar → tawarkan jalan ke Pasar */
  const kurangPasar = $derived(terbuka.some((m) => m.resep.bahan.some(([id, n]: [string, number]) => !isGrup(id) && items().get(id)?.shop === 'pasar' && (inv[id] ?? 0) < n)));
  const efek = (it: any) => Object.entries(it.data?.effects ?? {}).map(([k, n]) => `+${n} ${k[0].toUpperCase()}${k.slice(1)}`).join(' · ');

  /* ---------------- tab Pesanan ---------------- */
  const ps = $derived(KD.pesanan);
  const sisaPesanan = $derived((ps?.list ?? []).filter((p) => !p.done).length);
  $effect(() => { if (KD.tab === 'pesanan' && ps) pesananDilihat(); });
  const ava = (w: Warga) => petSVG(w.look as any, wargaWear(w, (id) => items().get(id) as any));
  /** kartu warga yang sedang dibuka (cerita & resep rahasianya) */
  let wargaBuka = $state<string | null>(null);
  const rahasiaOf = (npc: string) => all.filter((m) => m.resep.rahasia === npc);
  /** "Masak dulu": pindah ke Dapur dan sorot resepnya */
  function keDapur(dish: string) {
    sfx.tap(); KD.sorot = dish; KD.tab = 'dapur';
    setTimeout(() => document.querySelector(`.r[data-dish="${dish}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 60);
    setTimeout(() => { if (KD.sorot === dish) KD.sorot = null; }, 2600);
  }
  const naikW = $derived(KD.akrabNaik ? WARGA_BY_ID[KD.akrabNaik.npc] : null);
</script>

<Sheet title="Kedai-ku">
  {#if !buka}
    <div class="kunci-info">
      <div class="g">{@html gerobakSVG(1, { stok: 1 })}</div>
      {#if !G.me?.kedai?.on}<p><b>Dapur & Kedai sedang tutup.</b> Coba lagi nanti, ya.</p>
      {:else}<p><b>Dapur & Kedai-ku terbuka saat {G.me.pet.name} mencapai Lv {G.me.kedai.minLevel ?? 3}.</b> Di sana kamu bisa memasak hasil kebun dan ikan, lalu menjualnya di gerobak depan rumah.</p>{/if}
    </div>
  {:else if !v}<p class="muted">Memuat…</p>
  {:else}
    <div class="seg" role="tablist">
      <button role="tab" aria-selected={KD.tab === 'kedai'} class:on={KD.tab === 'kedai'} onclick={() => (KD.tab = 'kedai')}>Kedai {#if v.till > 0}<i>{@html COIN}{fmt(v.till)}</i>{/if}</button>
      <button role="tab" aria-selected={KD.tab === 'dapur'} class:on={KD.tab === 'dapur'} onclick={() => (KD.tab = 'dapur')}>Dapur</button>
      <button role="tab" aria-selected={KD.tab === 'pesanan'} class:on={KD.tab === 'pesanan'} onclick={() => (KD.tab = 'pesanan')} aria-label={sisaPesanan ? `Pesanan, ${sisaPesanan} menunggu` : 'Pesanan'}>Pesanan{#if sisaPesanan}<u class:baru={pesananBaru()}>{sisaPesanan}</u>{/if}</button>
      <button role="tab" aria-selected={KD.tab === 'buku'} class:on={KD.tab === 'buku'} onclick={() => (KD.tab = 'buku')} aria-label="Buku Resep">Resep</button>
    </div>

    {#if KD.akrabNaik && naikW}
      {@const n = KD.akrabNaik}
      <div class="naik akrab" role="status">
        <span class="ava besar">{@html ava(naikW)}</span>
        <div>
          <b>Kamu sekarang {AKRAB_NAMA[n.tier]} dengan {naikW.name}!</b>
          {#each n.cerita as c, i (i)}<p class="cerita">{c}</p>{/each}
          {#if n.coin}<p class="dapat">{@html COIN} +{n.coin} koin tanda terima kasih</p>{/if}
          {#if n.pearl}<p class="dapat">{@html PEARL} +{n.pearl} Mutiara dari sahabat barumu</p>{/if}
          {#each n.resep as id (id)}
            {@const it = items().get(id)}
            {#if it}<p class="dapat"><span class="mi">{@html itemIcon(it)}</span><span>Resep rahasia terbuka: {it.name}</span></p>{/if}
          {/each}
          <div class="acts2">
            {#if n.resep.length}<button class="btn sm hot" onclick={() => { const d = n.resep[0]; KD.akrabNaik = null; keDapur(d); }}>Lihat resepnya</button>{/if}
            <button class="btn sm" onclick={() => (KD.akrabNaik = null)}>Tutup</button>
          </div>
        </div>
      </div>
    {/if}

    {#if KD.naik}
      <div class="naik" role="status">
        <div class="g">{@html gerobakSVG(KD.naik.tahap, { stok: 1 })}</div>
        <div>
          <b>Kedai naik ke tingkat {KD.naik.level}!</b>
          {#if KD.naik.tahapBaru}<p>Gerobakmu sekarang jadi <b>{KEDAI_TAHAP_NAMA[KD.naik.tahap - 1]}</b>.</p>{/if}
          <p>{KD.naik.caps.slots} rak · {KD.naik.caps.stack} porsi per rak · {KD.naik.caps.pembeli} pembeli per hari.</p>
          {#if KD.naik.resep.length}<p>Resep baru: {KD.naik.resep.map((id) => items().get(id)?.name ?? id).join(', ')}.</p>{/if}
          <button class="btn sm hot" onclick={() => { KD.naik = null; KD.tab = 'dapur'; }}>Lihat resep baru</button>
        </div>
      </div>
    {/if}

    {#if KD.tab === 'kedai'}
      <div class="kepala">
        <div class="g">{@html gerobakSVG(v.tahap, { stok: v.stok })}</div>
        <div class="info">
          <b>{v.nama} <small>Tingkat {v.level}</small></b>
          {#if v.next !== null}
            <div class="bar" role="progressbar" aria-valuenow={v.pct} aria-valuemin="0" aria-valuemax="100" aria-label="Menuju tingkat {v.level + 1}"><i style="width:{v.pct}%"></i></div>
            <small>{fmt(v.soldTotal)}/{fmt(v.next)} porsi terjual menuju tingkat {v.level + 1}</small>
          {:else}<small>Tingkat tertinggi · {fmt(v.soldTotal)} porsi terjual</small>{/if}
          <small>Pembeli hari ini {v.soldToday}/{v.pembeli}{#if v.jajanToday}{' · '}{v.jajanToday} teman jajan{/if}</small>
        </div>
      </div>

      <button class="btn block laci" class:hot={v.till > 0} disabled={G.busy || (v.till <= 0 && v.pending <= 0)} onclick={ambilLaci}>
        {#if v.till > 0}{@html COIN} Ambil {fmt(v.till)} koin <small>({v.pending} porsi terjual)</small>{:else}Laci masih kosong{/if}
      </button>
      {#if v.levelReady}<p class="hint good">Kedai siap naik ke tingkat {v.levelReady}. Ambil uang laci untuk merayakannya!</p>{/if}
      <p class="hint">{status}</p>

      <div class="rak">
        {#each v.stock as s, i (i)}
          {#if s}
            {@const it = items().get(s.dish)}
            <div class="slot isi">
              <span class="ic">{@html it ? itemIcon(it) : ''}</span>
              <b>{it?.name ?? s.dish}</b>
              <small>{s.qty}/{v.stack} porsi · {@html COIN}{s.harga}</small>
              <div class="acts">
                {#if s.qty < v.stack && (inv[s.dish] ?? 0) > 0}<button class="btn sm" disabled={G.busy} onclick={() => isiRak(i, s.dish)}>Tambah</button>{/if}
                <button class="btn sm" disabled={G.busy} onclick={() => tarikRak(i)} aria-label="Tarik {it?.name ?? 'masakan'} dari rak">Tarik</button>
              </div>
            </div>
          {:else}
            <button class="slot kosong" class:on={pick === i} onclick={() => { sfx.tap(); pick = pick === i ? null : i; }} aria-pressed={pick === i}>
              <span class="plus" aria-hidden="true">+</span><b>Rak {i + 1}</b><small>Ketuk untuk mengisi</small>
            </button>
          {/if}
        {/each}
      </div>
      {#if pick !== null}
        <div class="pilih">
          <b>Isi rak {pick + 1} dengan:</b>
          {#if siapJual.length}
            <div class="opsi">
              {#each siapJual as m (m.item.id)}
                <button class="btn sm" disabled={G.busy} onclick={() => isi(m.item.id)}><span class="mi">{@html itemIcon(m.item)}</span>{m.item.name} <small>×{Math.min(inv[m.item.id], v.stack)}</small></button>
              {/each}
            </div>
          {:else}
            <p class="muted">Belum ada masakan di Tas. <button class="link" onclick={() => { KD.tab = 'dapur'; pick = null; }}>Masak dulu di Dapur</button></p>
          {/if}
        </div>
      {/if}
      {#if v.level < v.maxLevel}<p class="hint">Tingkat berikutnya membuka rak, isi rak, dan resep baru. Teman yang berkunjung bisa jajan satu porsi sehari di kedaimu.</p>{/if}

    {:else if KD.tab === 'dapur'}
      <p class="hint">Pilih resep, bahannya diambil dari Tas. Masakan bisa dijual di kedai atau dimakan {G.me.pet.name}.
        {#if kurangPasar}<button class="link" onclick={() => goTo('pasar')}>Beli bahan di Pasar Pagi</button>{/if}</p>
      <div class="resep">
        {#each terbuka as m (m.item.id)}
          {@const n = bisa(m)}
          <div class="r" class:bisa={n > 0} class:sorot={KD.sorot === m.item.id} data-dish={m.item.id}>
            <span class="ic">{@html itemIcon(m.item)}</span>
            <div class="t">
              <b>{m.item.name} <span class="harga" title="Harga jual di kedai">{@html COIN}{m.resep.harga}</span></b>
              {#if m.resep.rahasia}<span class="rhs">Resep rahasia {WARGA_BY_ID[m.resep.rahasia]?.name ?? 'warga'}</span>{/if}
              <small>{efek(m.item)}</small>
              <div class="bahan">
                {#each m.resep.bahan as [id, need] (id)}
                  {@const have = punyaBahan(id, inv, cat)}
                  <span class="b" class:kurang={have < need * qty(m)}>{need * qty(m)}× {nameOf(id)}{#if have < need * qty(m)}{' '}<i>punya {have}</i>{/if}</span>
                {/each}
              </div>
            </div>
            <div class="go">
              {#if n > 1}
                <div class="stp"><button aria-label="Kurangi porsi" disabled={qty(m) <= 1} onclick={() => step(m.item.id, -1, n)}>−</button><b>{qty(m)}</b><button aria-label="Tambah porsi" disabled={qty(m) >= n} onclick={() => step(m.item.id, 1, n)}>+</button></div>
              {/if}
              <button class="btn sm" class:hot={n > 0} disabled={G.busy || n < 1} onclick={() => doMasak(m)}>{n > 0 ? 'Masak' : 'Bahan kurang'}</button>
            </div>
          </div>
        {/each}
        {#each terkunci as m (m.item.id)}
          <div class="r kunci">
            <span class="ic">{@html itemIcon(m.item)}</span>
            <div class="t"><b>{m.item.name}</b><small>Terbuka di kedai tingkat {m.resep.lv}</small></div>
          </div>
        {/each}
      </div>

    {:else if KD.tab === 'pesanan'}
      {#if !ps}<p class="muted">Memuat…</p>
      {:else}
        {#if !ps.on}
          <p class="hint">Warga sedang tidak menitip pesanan. Keakraban dan resep rahasiamu tetap tersimpan.</p>
        {:else}
          <p class="hint">Warga menitip pesanan tiap hari. Antar masakannya dari Tas: bayarannya lebih dari harga kedai, dan kalian jadi makin akrab.</p>
          <div class="pes">
            {#each ps.list as p (p.slot)}
              {@const w = WARGA_BY_ID[p.npc]}
              {@const it = items().get(p.dish)}
              {@const punya = inv[p.dish] ?? 0}
              {#if w}
                <div class="p" class:done={p.done}>
                  <span class="ava">{@html ava(w)}</span>
                  <div class="t">
                    <b>{w.name}</b>
                    <p class="ucap">{p.done ? w.terima : pesananTeks(p.npc, p.line, p.qty, it?.name ?? 'masakan')}</p>
                    <div class="minta">
                      <span class="mi">{@html it ? itemIcon(it) : ''}</span>
                      <span class="apa">{p.qty}× {it?.name ?? p.dish}{#if !p.done}<small class:kurang={punya < p.qty}>di Tas: {punya}</small>{/if}</span>
                    </div>
                  </div>
                  <div class="go">
                    <span class="harga upah" title="Bayaran" aria-label="Bayaran {p.coin} koin">{@html COIN}{fmt(p.coin)}</span>
                    {#if p.done}<span class="beres">Sudah diantar</span>
                    {:else if punya >= p.qty}<button class="btn sm hot" disabled={G.busy} onclick={() => antarPesanan(p.slot)}>Antar</button>
                    {:else}<button class="btn sm" onclick={() => keDapur(p.dish)}>Masak dulu</button>{/if}
                  </div>
                </div>
              {/if}
            {/each}
          </div>
          <p class="hint">{ps.list.length && !sisaPesanan ? 'Semua pesanan hari ini sudah diantar. ' : ''}Pesanan baru datang tiap pukul 06.00 WIB.</p>
        {/if}

        <h3 class="sub">Warga kampung</h3>
        <div class="warga">
          {#each WARGA as w (w.id)}
            {@const a = ps.akrab[w.id] ?? { orders: 0, tier: 0, next: null, pct: 0 }}
            {@const buka1 = wargaBuka === w.id}
            <div class="w" class:buka={buka1}>
              <button class="wk" onclick={() => { sfx.tap(); wargaBuka = buka1 ? null : w.id; }} aria-expanded={buka1}>
                <span class="ava">{@html ava(w)}</span>
                <span class="t">
                  <b>{w.name} <i class="tier t{a.tier}">{akrabNama(a.tier)}</i></b>
                  <small>{w.peran}</small>
                  {#if a.next !== null}
                    <span class="bar" role="progressbar" aria-valuenow={a.pct} aria-valuemin="0" aria-valuemax="100" aria-label="Menuju {akrabNama(a.tier + 1)}"><i style="width:{a.pct}%"></i></span>
                    <small>{a.orders}/{a.next} pesanan menuju {akrabNama(a.tier + 1)}</small>
                  {:else}<small>{fmt(a.orders)} pesanan terantar</small>{/if}
                </span>
                <span class="panah" aria-hidden="true">{buka1 ? '▴' : '▾'}</span>
              </button>
              {#if buka1}
                <div class="isi">
                  {#each rahasiaOf(w.id) as m (m.item.id)}
                    <div class="rr" class:kunci={a.tier < AKRAB_RESEP}>
                      <span class="mi b">{@html itemIcon(m.item)}</span>
                      {#if a.tier >= AKRAB_RESEP}<span>Resep rahasia: <b>{m.item.name}</b></span>
                        <button class="btn sm" onclick={() => keDapur(m.item.id)}>Masak</button>
                      {:else}<span>Resep rahasia diajarkan saat kalian <b>{akrabNama(AKRAB_RESEP)}</b>.</span>{/if}
                    </div>
                  {/each}
                  {#each w.cerita as c, i (i)}
                    {#if a.tier > i}<p class="cerita">{c}</p>
                    {:else}<p class="cerita kunci">Cerita ke-{i + 1} terbuka saat kalian {akrabNama(i + 1)}.</p>{/if}
                  {/each}
                </div>
              {/if}
            </div>
          {/each}
        </div>
      {/if}

    {:else}
      <p class="hint">{Object.keys(KD.resep).length}/{all.length} masakan pernah kamu masak.</p>
      <div class="buku">
        {#each all as m (m.item.id)}
          {@const c = KD.resep[m.item.id] ?? 0}
          {@const rhs = !!m.resep.rahasia && !KD.rahasia.includes(m.resep.rahasia)}
          {@const lvk = m.resep.lv > v.level}
          <div class="k" class:belum={!c} class:kunci={lvk || rhs}>
            <span class="ic">{@html itemIcon(m.item)}</span>
            <b>{(lvk || rhs) && !c ? '???' : m.item.name}</b>
            <small>{c ? `Dimasak ${fmt(c)}×` : rhs ? `Resep rahasia ${WARGA_BY_ID[m.resep.rahasia ?? '']?.name ?? 'warga'}` : lvk ? `${KEDAI_TAHAP_NAMA[kedaiTahap(m.resep.lv) - 1]} · tingkat ${m.resep.lv}` : 'Belum dimasak'}</small>
          </div>
        {/each}
      </div>
    {/if}
  {/if}
</Sheet>

<style>
  .seg { display: flex; border: 2.5px solid var(--ink); border-radius: 12px; overflow: hidden; margin-bottom: 10px; }
  .seg button { flex: 1 1 0; border: 0; background: var(--paper); font-weight: 800; font-size: 14px; min-height: 40px; cursor: pointer; padding: 0 6px; white-space: nowrap; display: inline-flex; align-items: center; justify-content: center; gap: 5px; }
  .seg button + button { border-left: 2.5px solid var(--ink); }
  .seg button.on { background: var(--coin); }
  .seg i { font-style: normal; display: inline-flex; align-items: center; gap: 2px; background: #FFFDF7; border: 1.5px solid var(--ink); border-radius: 9px; padding: 0 5px; font-size: 12px; }
  .seg i :global(svg) { width: 13px; height: 13px; }
  .seg u { text-decoration: none; min-width: 18px; height: 18px; display: inline-grid; place-items: center; background: #FFFDF7; border: 1.5px solid var(--ink); border-radius: 9px; padding: 0 4px; font-size: 11.5px; line-height: 1; }
  .seg u.baru { background: #E0583F; color: #FFFDF7; }
  .kunci-info { display: flex; gap: 10px; align-items: center; background: var(--tint); border: 2px solid var(--ink); border-radius: 14px; padding: 10px; }
  .kunci-info p { margin: 0; font-size: 14px; font-weight: 600; line-height: 1.3; }
  .hint { font-size: 13.5px; font-weight: 600; color: var(--muted); margin: 8px 0; line-height: 1.3; }
  .hint.good { color: #1E7A4C; }
  .link { border: 0; background: none; padding: 0; font: inherit; font-weight: 800; color: var(--ink); text-decoration: underline; cursor: pointer; }
  .kepala { display: flex; gap: 10px; align-items: center; background: var(--tint); border: 2px solid var(--ink); border-radius: 14px; padding: 8px 10px; }
  .g { flex: none; width: 92px; height: 78px; display: grid; place-items: center; }
  .g :global(svg) { width: 100%; height: 100%; }
  .info { min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .info b { font-size: 16px; line-height: 1.1; }
  .info b small { font-weight: 800; font-size: 12px; background: var(--ink); color: #FFFDF7; border-radius: 8px; padding: 1px 6px; margin-left: 4px; white-space: nowrap; }
  .info small { font-size: 12.5px; font-weight: 600; color: var(--muted); line-height: 1.2; }
  .bar { height: 10px; border: 2px solid var(--ink); border-radius: 6px; background: #FFFDF7; overflow: hidden; }
  .bar i { display: block; height: 100%; background: #6FBF73; }
  .laci { margin-top: 10px; gap: 6px; }
  .laci small { font-weight: 700; font-size: 12.5px; }
  .laci :global(svg) { width: 20px; height: 20px; }
  .rak { display: grid; grid-template-columns: repeat(auto-fill, minmax(132px, 1fr)); gap: 8px; }
  .slot { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 3px; border: 2px solid var(--ink); border-radius: 14px; background: var(--card); padding: 8px 6px; min-height: 132px; min-width: 0; font: inherit; color: inherit; }
  .slot .ic { width: 100%; height: 54px; display: grid; place-items: center; background: var(--tint); border-radius: 10px; }
  .slot .ic :global(svg) { height: 48px; width: auto; max-width: 100%; }
  .slot b { font-size: 14px; line-height: 1.12; }
  .slot small { font-size: 12.5px; font-weight: 600; color: var(--muted); display: inline-flex; align-items: center; gap: 2px; flex-wrap: wrap; justify-content: center; }
  .slot small :global(svg) { width: 13px; height: 13px; }
  .slot .acts { display: flex; gap: 5px; margin-top: auto; flex-wrap: wrap; justify-content: center; }
  .slot.kosong { justify-content: center; border-style: dashed; background: transparent; cursor: pointer; }
  .slot.kosong.on { background: #FFF4D6; border-style: solid; }
  .plus { width: 34px; height: 34px; border-radius: 50%; border: 2px solid var(--ink); display: grid; place-items: center; font-size: 22px; font-weight: 800; line-height: 1; background: var(--paper); }
  .pilih { margin-top: 8px; border: 2px solid var(--ink); border-radius: 14px; padding: 8px 10px; background: #FFF4D6; }
  .pilih > b { font-size: 14px; }
  .opsi { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
  .mi { width: 24px; height: 24px; display: inline-grid; place-items: center; }
  .mi :global(svg) { width: 24px; height: 24px; }
  .naik { display: flex; gap: 10px; align-items: center; border: 2.5px solid var(--ink); border-radius: 14px; background: #E3F6E6; padding: 10px; margin-bottom: 10px; }
  .naik p { margin: 3px 0; font-size: 13.5px; font-weight: 600; line-height: 1.25; }
  .naik .btn { margin-top: 4px; }
  .resep { display: flex; flex-direction: column; gap: 8px; }
  .r { display: flex; gap: 8px; align-items: center; border: 2px solid var(--ink); border-radius: 14px; background: var(--card); padding: 8px; }
  .r .ic { flex: none; width: 52px; height: 52px; display: grid; place-items: center; background: var(--tint); border-radius: 10px; }
  .r .ic :global(svg) { width: 46px; height: 46px; }
  .r .t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .r .t b { font-size: 14.5px; line-height: 1.12; }
  .r .t small { font-size: 12.5px; font-weight: 600; color: var(--muted); line-height: 1.2; }
  .harga { display: inline-flex; align-items: center; gap: 2px; font-size: 12.5px; font-weight: 800; background: #FFF4D6; border: 1.5px solid var(--ink); border-radius: 9px; padding: 0 6px; margin-left: 2px; white-space: nowrap; vertical-align: 1px; }
  .harga :global(svg) { width: 12px; height: 12px; }
  .bahan { display: flex; flex-wrap: wrap; gap: 4px; margin-top: 2px; }
  .b { font-size: 12px; font-weight: 700; border: 1.5px solid var(--ink); border-radius: 9px; padding: 0 6px; background: #E3F6E6; line-height: 1.5; }
  .b i { font-style: normal; font-weight: 800; color: #A93A27; }
  .b.kurang { background: #FBE1DF; }
  .go { flex: none; display: flex; flex-direction: column; align-items: center; gap: 5px; }
  .stp { display: inline-flex; align-items: center; border: 2px solid var(--ink); border-radius: 10px; overflow: hidden; }
  .stp button { width: 30px; height: 28px; border: 0; background: var(--paper); font-weight: 800; font-size: 17px; cursor: pointer; }
  .stp button:disabled { opacity: .4; }
  .stp b { min-width: 24px; text-align: center; font-size: 14px; }
  .r.kunci { opacity: .6; border-style: dashed; }
  .r.kunci .ic :global(svg) { filter: grayscale(1); }
  .buku { display: grid; grid-template-columns: repeat(auto-fill, minmax(98px, 1fr)); gap: 8px; }
  .k { display: flex; flex-direction: column; align-items: center; text-align: center; gap: 2px; border: 2px solid var(--ink); border-radius: 12px; background: var(--card); padding: 6px 4px; min-width: 0; }
  .k .ic { width: 100%; height: 50px; display: grid; place-items: center; background: var(--tint); border-radius: 8px; }
  .k .ic :global(svg) { height: 44px; width: auto; max-width: 100%; }
  .k b { font-size: 13px; line-height: 1.12; }
  .k small { font-size: 11.5px; font-weight: 600; color: var(--muted); line-height: 1.15; }
  .k.belum .ic :global(svg) { filter: grayscale(1) opacity(.55); }
  .k.kunci { border-style: dashed; }
  .k.kunci.belum .ic :global(svg) { filter: brightness(0) opacity(.28); }
  .r.sorot { background: #FFF4D6; box-shadow: 0 0 0 3px var(--coin); }
  .rhs { align-self: flex-start; font-size: 11.5px; font-weight: 800; background: #EADDF7; border: 1.5px solid var(--ink); border-radius: 9px; padding: 0 6px; line-height: 1.5; }
  /* Pesanan Warga */
  .ava { flex: none; width: 52px; height: 54px; border-radius: 14px; border: 2px solid var(--ink); background: #E5F2EC; overflow: hidden; }
  .ava :global(svg) { width: 100%; height: 100%; display: block; }
  .ava.besar { width: 68px; height: 72px; border-radius: 16px; }
  .pes { display: flex; flex-direction: column; gap: 8px; }
  .p { display: flex; gap: 8px; align-items: center; border: 2px solid var(--ink); border-radius: 14px; background: var(--card); padding: 8px; }
  .p .t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 3px; }
  .p .t > b { font-size: 14.5px; line-height: 1.1; }
  .ucap { margin: 0; font-size: 13px; font-weight: 600; line-height: 1.25; color: var(--muted); }
  .minta { display: flex; align-items: center; gap: 6px; }
  .minta .mi { flex: none; width: 28px; height: 28px; }
  .minta .mi :global(svg) { width: 28px; height: 28px; }
  .apa { flex: 1; min-width: 0; font-size: 13.5px; font-weight: 800; line-height: 1.15; display: inline-flex; align-items: baseline; column-gap: 6px; flex-wrap: wrap; }
  .apa small { font-size: 12px; font-weight: 700; color: #1E7A4C; }
  .apa small.kurang { color: #A93A27; }
  .harga.upah { background: #E3F6E6; margin-left: 0; font-size: 13px; }
  .p.done { background: transparent; border-style: dashed; }
  .p.done .ava, .p.done .minta { opacity: .6; }
  .beres { font-size: 12.5px; font-weight: 800; color: #1E7A4C; text-align: center; max-width: 76px; line-height: 1.15; }
  .sub { font-size: 15px; margin: 14px 0 6px; }
  .warga { display: flex; flex-direction: column; gap: 6px; }
  .w { border: 2px solid var(--ink); border-radius: 14px; background: var(--card); overflow: hidden; }
  .wk { display: flex; gap: 8px; align-items: center; width: 100%; border: 0; background: none; padding: 7px 8px; font: inherit; color: inherit; text-align: left; cursor: pointer; }
  .wk .t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .wk .t > b { font-size: 14.5px; line-height: 1.15; }
  .wk small { font-size: 12px; font-weight: 600; color: var(--muted); line-height: 1.2; }
  .wk .bar { display: block; height: 8px; }
  .tier { font-style: normal; font-size: 11.5px; font-weight: 800; border: 1.5px solid var(--ink); border-radius: 9px; padding: 0 6px; margin-left: 3px; background: var(--paper); white-space: nowrap; vertical-align: 1px; }
  .tier.t1 { background: #E3F6E6; } .tier.t2 { background: #FFF4D6; } .tier.t3 { background: #F9D5DC; }
  .panah { flex: none; font-size: 13px; color: var(--muted); }
  .isi { border-top: 2px dashed var(--ink); padding: 8px 10px; display: flex; flex-direction: column; gap: 6px; background: var(--tint); }
  .cerita { margin: 0; font-size: 13px; font-weight: 600; line-height: 1.35; }
  .cerita.kunci { color: var(--muted); font-style: italic; }
  .rr { display: flex; align-items: center; gap: 8px; font-size: 13px; font-weight: 600; line-height: 1.25; }
  .rr > span:nth-child(2) { flex: 1; min-width: 0; }
  .mi.b { width: 38px; height: 38px; flex: none; background: var(--card); border: 1.5px solid var(--ink); border-radius: 9px; }
  .mi.b :global(svg) { width: 32px; height: 32px; }
  .rr.kunci .mi :global(svg) { filter: brightness(0) opacity(.28); }
  .naik.akrab { background: #FFF1F3; align-items: flex-start; }
  .naik.akrab .cerita { margin: 4px 0; }
  .dapat { display: flex; align-items: center; gap: 5px; font-weight: 800 !important; }
  .dapat :global(svg) { width: 18px; height: 18px; flex: none; }
  .acts2 { display: flex; gap: 6px; flex-wrap: wrap; margin-top: 4px; }
  /* HP kecil: tombol Masak turun ke baris sendiri supaya nama & bahan tidak terjepit */
  @media (max-width: 370px) {
    .seg button { font-size: 13px; padding: 0 3px; gap: 3px; }
    .p { display: grid; grid-template-columns: 46px 1fr; align-items: start; }
    .p .ava { width: 46px; height: 48px; }
    .p .go { grid-column: 1 / -1; flex-direction: row; justify-content: flex-end; align-items: center; gap: 8px; }
    .beres { max-width: none; }
    .r { display: grid; grid-template-columns: 46px 1fr; align-items: start; }
    .r .ic { width: 46px; height: 46px; } .r .ic :global(svg) { width: 40px; height: 40px; }
    .go { grid-column: 1 / -1; flex-direction: row; justify-content: flex-end; }
    .g { width: 76px; height: 66px; }
  }
</style>
