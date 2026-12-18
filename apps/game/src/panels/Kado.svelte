<script lang="ts">
  // Kado di Bawah Pohon: kado dari teman di bawah pohon cemara rumahku. Isi kado rahasia sampai waktu buka (pengaturan
  // kado.openAt, dicek server); sesudahnya ada momen "Buka kado" singkat (diam bila Kurangi animasi).
  import { onMount } from 'svelte';
  import Sheet from '../components/Sheet.svelte';
  import { itemIcon, kadoSVG, kadoOpenLocal, natalTreeSVG, wibLabel } from '@kb/shared';
  import { G, item, run, fx, fail, serverNow } from '../lib/game.svelte';
  import { api } from '../lib/api';
  import { sfx } from '../lib/sfx';
  import { reducedMotion } from '../lib/motion';

  let data = $state<any>(null);
  /** momen buka kado yang sedang tampil */
  let reveal = $state<null | { id: number; itemId: string; qty: number; from: string; message: string; step: 'kocok' | 'buka' }>(null);
  const load = async () => { try { data = await api.get('/api/kado'); syncState(); } catch (e) { fail(e); data = { kado: [], window: {} }; } };
  onMount(load);

  const list = $derived<any[]>(data?.kado ?? []);
  const closed = $derived(list.filter((k) => !k.opened));
  const openable = $derived(closed.filter((k) => k.openable));
  const opened = $derived(list.filter((k) => k.opened));
  const w = $derived(data?.window ?? {});
  /** pengirim (nama × jumlah) untuk kado yang belum dibuka */
  const senders = $derived(Object.entries(closed.reduce((m: Record<string, number>, k) => ((m[k.from] = (m[k.from] ?? 0) + 1), m), {})));
  function syncState() {
    if (!G.me?.akhir?.kado || !data) return;
    G.me.akhir.kado.unopened = closed.length;
    G.me.akhir.kado.openable = openable.length;
  }
  function until(ms: number) {
    // dibulatkan ke menit atas dulu, baru dipecah (bukan "23 jam 60 mnt")
    const t = Math.ceil(Math.max(0, ms - serverNow()) / 60_000);
    const day = Math.floor(t / 1440), h = Math.floor((t % 1440) / 60), m = t % 60;
    return day > 0 ? `${day} hari ${h} jam lagi` : h > 0 ? `${h} jam ${m} mnt lagi` : `${m} mnt lagi`;
  }
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  async function open(k: any) {
    const r: any = await run(() => api.post(`/api/kado/${k.id}/open`));
    if (!r) { load(); return; }
    sfx.pop();
    reveal = { id: k.id, itemId: r.itemId, qty: r.qty, from: r.from, message: r.message, step: reducedMotion() ? 'buka' : 'kocok' };
    if (reveal.step === 'kocok') { await sleep(900); if (reveal?.id === k.id) { reveal.step = 'buka'; } }
    sfx.level(); fx('sparkle');
    const i = list.findIndex((x) => x.id === k.id);
    if (i >= 0) data.kado[i] = { ...k, opened: true, openable: false, itemId: r.itemId, qty: r.qty, message: r.message };
    syncState();
  }
  async function openNext() { const k = openable[0]; if (k) await open(k); }
</script>

<Sheet title="Kado di Bawah Pohon">
  {#if data === null}<p class="muted">Memuat…</p>
  {:else}
    <div class="hero">
      <div class="tree">{@html natalTreeSVG(closed.length)}</div>
      <div class="info">
        {#if closed.length}
          <p class="big"><b>{closed.length}</b> kado menunggumu</p>
          {#if openable.length}
            <p class="ok">Sudah boleh dibuka!</p>
            <button class="btn hot" disabled={G.busy || !!reveal} onclick={openNext}>Buka kado</button>
          {:else if w.openAt}
            <p class="lock"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>Dibuka bersama {wibLabel(w.openAt)} WIB</p>
            <p class="muted">{until(w.openAt)}. Isinya masih rahasia, ya!</p>
          {/if}
        {:else}
          <p class="big">Belum ada kado</p>
          <p class="muted">{w.canPlace ? `Teman bisa menaruh kado di bawah pohonmu sampai ${wibLabel(w.until)} WIB.` : 'Kado dari teman akan muncul di sini.'}</p>
        {/if}
      </div>
    </div>

    {#if senders.length}
      <section>
        <h4>Dari siapa saja</h4>
        <ul class="who">
          {#each senders as [name, n]}<li><span class="b">{@html kadoSVG(name.length)}</span><b>{name}</b>{#if (n as number) > 1}<em>×{n}</em>{/if}</li>{/each}
        </ul>
      </section>
    {/if}

    {#if closed.length}
      <section>
        <h4>Kado di bawah pohon</h4>
        <ul class="list">
          {#each closed as k (k.id)}
            <li>
              <span class="b">{@html kadoSVG(k.id)}</span>
              <span class="t"><b>Dari {k.from}</b><small>{k.openable ? 'Siap dibuka' : 'Masih terbungkus'}</small></span>
              <button class="btn sm" class:hot={k.openable} disabled={!k.openable || G.busy || !!reveal} onclick={() => open(k)} aria-label={k.openable ? `Buka kado dari ${k.from}` : `Kado dari ${k.from} belum boleh dibuka`}>{k.openable ? 'Buka' : 'Terkunci'}</button>
            </li>
          {/each}
        </ul>
      </section>
    {/if}

    {#if opened.length}
      <section>
        <h4>Sudah dibuka</h4>
        <ul class="list">
          {#each opened as k (k.id)}
            {@const it = item(k.itemId)}
            <li class="done">
              <span class="b ic">{#if it}{@html itemIcon(it)}{/if}</span>
              <span class="t"><b>{it?.name ?? 'Barang'}{k.qty > 1 ? ` ×${k.qty}` : ''}</b><small>Dari {k.from}{k.message ? ` · “${k.message}”` : ''}</small></span>
            </li>
          {/each}
        </ul>
      </section>
    {/if}
    <p class="note">Saat berkunjung ke rumah teman, ketuk <b>Taruh kado</b> untuk membungkus satu barang dari tasmu sebagai kado di bawah pohonnya.</p>
  {/if}
</Sheet>

{#if reveal}
  {@const it = item(reveal.itemId)}
  <div class="rv-bg" role="presentation" onclick={() => reveal?.step === 'buka' && (reveal = null)}></div>
  <div class="rv" class:buka={reveal.step === 'buka'} role="dialog" aria-modal="true" aria-label="Buka kado dari {reveal.from}">
    <svg class="box" viewBox="-40 -66 80 72" aria-hidden="true">{@html kadoOpenLocal(reveal.id)}</svg>
    {#if reveal.step === 'buka'}
      <div class="got">
        <span class="ic">{#if it}{@html itemIcon(it)}{/if}</span>
        <span class="sp s1" aria-hidden="true"></span><span class="sp s2" aria-hidden="true"></span><span class="sp s3" aria-hidden="true"></span>
      </div>
      <p class="rt"><b>{it?.name ?? 'Barang'}{reveal.qty > 1 ? ` ×${reveal.qty}` : ''}</b> dari {reveal.from}!</p>
      {#if reveal.message}<p class="msg">“{reveal.message}”</p>{/if}
      <div class="row">
        <button class="btn hot" onclick={() => (reveal = null)}>Asyik!</button>
        {#if openable.length}<button class="btn" disabled={G.busy} onclick={() => { reveal = null; openNext(); }}>Buka berikutnya ({openable.length})</button>{/if}
      </div>
    {:else}
      <p class="rt">Dari {reveal.from}…</p>
    {/if}
  </div>
{/if}

<style>
  .hero { display: flex; gap: 12px; align-items: center; border: 2.5px solid var(--ink); border-radius: 18px; padding: 10px 12px; background: linear-gradient(180deg, #23365F, #3B5584); color: #FFFDF7; border-top: 8px solid #2F8A5B; }
  .tree { width: 128px; flex: none; }
  .tree :global(svg) { width: 100%; height: auto; display: block; }
  .info { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; min-width: 0; }
  .info p { margin: 0; }
  .big { font-size: 18px; font-weight: 800; } .big b { font-size: 26px; color: #F2C94C; }
  .ok { font-weight: 800; color: #9BE3B4; }
  .lock { display: flex; gap: 6px; align-items: center; font-weight: 800; }
  .lock svg { width: 20px; height: 20px; fill: none; stroke: currentColor; stroke-width: 2.4; flex: none; }
  .hero .muted { color: #DCE6F5; }
  section { display: flex; flex-direction: column; gap: 6px; }
  h4 { margin: 0; font-size: 15px; font-weight: 800; }
  .who { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: 6px; }
  .who li { display: inline-flex; align-items: center; gap: 4px; border: 2px solid var(--ink); border-radius: 999px; padding: 2px 10px 2px 4px; background: var(--paper); font-size: 14px; }
  .who em { font-style: normal; font-weight: 800; color: #B5462F; }
  .who .b { width: 24px; height: 22px; display: grid; place-items: center; }
  .who .b :global(svg) { width: 22px; height: 20px; }
  .list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 6px; }
  .list li { display: flex; align-items: center; gap: 10px; border: 2px solid var(--ink); border-radius: 12px; padding: 6px 8px; background: var(--card); }
  .list .b { width: 40px; height: 36px; flex: none; display: grid; place-items: center; background: var(--tint); border-radius: 10px; }
  .list .b :global(svg) { width: 34px; height: 32px; }
  .list .t { flex: 1; display: flex; flex-direction: column; min-width: 0; font-size: 14px; }
  .list small { color: var(--muted); font-weight: 600; overflow-wrap: anywhere; }
  .list li.done { opacity: .85; }
  .note { margin: 0; font-size: 13px; font-weight: 600; color: var(--muted); }
  .muted { margin: 0; font-weight: 600; color: var(--muted); }

  /* momen Buka kado */
  .rv-bg { position: fixed; inset: 0; z-index: 70; background: rgba(27, 35, 64, .62); animation: rvfade .2s; }
  .rv { position: fixed; z-index: 71; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(340px, calc(100vw - 32px)); display: flex; flex-direction: column; align-items: center; gap: 8px; text-align: center; background: var(--paper); border: 3px solid var(--ink); border-radius: 22px; padding: 18px 16px 16px; box-shadow: 0 4px 0 var(--ink); }
  .box { width: 150px; height: auto; overflow: visible; animation: kocok .3s ease-in-out infinite; transform-origin: 50% 100%; }
  .rv.buka .box { animation: none; }
  .box :global(.kb-tutup) { transition: transform .5s cubic-bezier(.3, 1.6, .5, 1), opacity .5s; transform-box: fill-box; transform-origin: 50% 100%; }
  .rv.buka .box :global(.kb-tutup) { transform: translate(18px, -34px) rotate(28deg); }
  .got { position: relative; margin-top: -78px; animation: naik .55s cubic-bezier(.3, 1.4, .5, 1) both; }
  .got .ic { width: 84px; height: 70px; display: grid; place-items: center; background: #FFF8E2; border: 2.5px solid var(--ink); border-radius: 16px; box-shadow: 0 0 0 6px rgba(242, 201, 76, .45); }
  .got .ic :global(svg) { width: 76px; height: 62px; }
  .sp { position: absolute; width: 12px; height: 12px; background: #F2C94C; clip-path: polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%); animation: kilau 1.2s ease-in-out infinite; }
  .s1 { left: -16px; top: 4px; } .s2 { right: -18px; top: -6px; animation-delay: -.4s; } .s3 { right: -8px; bottom: -6px; animation-delay: -.8s; width: 9px; height: 9px; }
  .rt { margin: 4px 0 0; font-size: 17px; font-weight: 700; }
  .msg { margin: 0; font-style: italic; font-weight: 600; color: var(--muted); overflow-wrap: anywhere; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; }
  @keyframes kocok { 0%, 100% { transform: rotate(0); } 25% { transform: rotate(-6deg); } 75% { transform: rotate(6deg); } }
  @keyframes naik { from { transform: translateY(40px) scale(.4); opacity: 0; } to { transform: none; opacity: 1; } }
  @keyframes kilau { 0%, 100% { transform: scale(.6); opacity: .5; } 50% { transform: scale(1.15); opacity: 1; } }
  @keyframes rvfade { from { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .box, .got, .sp, .rv-bg { animation: none; } .box :global(.kb-tutup) { transition: none; } }
  :global(:root.reduce-motion) .box, :global(:root.reduce-motion) .got, :global(:root.reduce-motion) .sp, :global(:root.reduce-motion) .rv-bg { animation: none; }
  :global(:root.reduce-motion) .box :global(.kb-tutup) { transition: none; }
  @media (max-width: 360px) { .tree { width: 104px; } .hero { gap: 8px; padding: 8px; } }
</style>
