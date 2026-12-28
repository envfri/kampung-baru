<script lang="ts">
  // Kedai-ku: rak & laci gerobak (tab Kedai), memasak (tab Dapur), dan Buku Resep.
  // Pembeli dihitung server; panel memuat ulang sendiri saat pembeli berikutnya datang selama panel terbuka.
  import { onMount } from 'svelte';
  import Sheet from '../components/Sheet.svelte';
  import { itemIcon, gerobakSVG, isGrup, BAHAN_GRUP, punyaBahan, maksPorsi, wibJam, KEDAI_TAHAP_NAMA, kedaiTahap } from '@kb/shared';
  import { G, items, goTo, fmt, serverNow } from '../lib/game.svelte';
  import { KD, loadKedai, masakan, masak, isiRak, tarikRak, ambilLaci } from '../lib/kedai.svelte';
  import { COIN } from '../lib/icons';
  import { sfx } from '../lib/sfx';

  onMount(() => {
    if (G.sheetArg?.tab) KD.tab = G.sheetArg.tab;
    if (!buka) return;
    loadKedai();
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
  const terbuka = $derived(all.filter((m) => m.resep.lv <= (v?.level ?? 1)));
  const terkunci = $derived(all.filter((m) => m.resep.lv > (v?.level ?? 1)));
  /** ada resep terbuka yang hanya kurang bahan Pasar → tawarkan jalan ke Pasar */
  const kurangPasar = $derived(terbuka.some((m) => m.resep.bahan.some(([id, n]: [string, number]) => !isGrup(id) && items().get(id)?.shop === 'pasar' && (inv[id] ?? 0) < n)));
  const efek = (it: any) => Object.entries(it.data?.effects ?? {}).map(([k, n]) => `+${n} ${k[0].toUpperCase()}${k.slice(1)}`).join(' · ');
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
      <button role="tab" aria-selected={KD.tab === 'buku'} class:on={KD.tab === 'buku'} onclick={() => (KD.tab = 'buku')}>Buku Resep</button>
    </div>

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
          <div class="r" class:bisa={n > 0}>
            <span class="ic">{@html itemIcon(m.item)}</span>
            <div class="t">
              <b>{m.item.name} <span class="harga" title="Harga jual di kedai">{@html COIN}{m.resep.harga}</span></b>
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

    {:else}
      <p class="hint">{Object.keys(KD.resep).length}/{all.length} masakan pernah kamu masak.</p>
      <div class="buku">
        {#each all as m (m.item.id)}
          {@const c = KD.resep[m.item.id] ?? 0}
          <div class="k" class:belum={!c} class:kunci={m.resep.lv > v.level}>
            <span class="ic">{@html itemIcon(m.item)}</span>
            <b>{m.resep.lv > v.level && !c ? '???' : m.item.name}</b>
            <small>{c ? `Dimasak ${fmt(c)}×` : m.resep.lv > v.level ? `${KEDAI_TAHAP_NAMA[kedaiTahap(m.resep.lv) - 1]} · tingkat ${m.resep.lv}` : 'Belum dimasak'}</small>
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
  /* HP kecil: tombol Masak turun ke baris sendiri supaya nama & bahan tidak terjepit */
  @media (max-width: 370px) {
    .r { display: grid; grid-template-columns: 46px 1fr; align-items: start; }
    .r .ic { width: 46px; height: 46px; } .r .ic :global(svg) { width: 40px; height: 40px; }
    .go { grid-column: 1 / -1; flex-direction: row; justify-content: flex-end; }
    .g { width: 76px; height: 66px; }
  }
</style>
