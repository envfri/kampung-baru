<script lang="ts">
  // Kalender Kado (panel Event): satu kotak per hari WIB. Hanya kotak hari ini yang bisa dibuka; kotak hari yang
  // terlewat tetap tertutup. Satu kali buka per hari dijaga server (transaksi).
  import { onMount } from 'svelte';
  import { itemIcon, kalenderBoxSVG, wibLabel, wibMs } from '@kb/shared';
  import { G, item, run, fx, fail, fmt } from '../lib/game.svelte';
  import { api } from '../lib/api';
  import { sfx } from '../lib/sfx';
  import { reducedMotion } from '../lib/motion';
  import { COIN, PEARL } from '../lib/icons';

  let k = $state<any>(null);
  let popping = $state(0);
  let last = $state<any>(null);
  onMount(async () => { try { k = await api.get('/api/kalender'); } catch (e) { fail(e); } });
  const dayLabel = (b: number) => wibLabel(wibMs(k.start) + (b - 1) * 86_400_000, false);
  const label = (b: any) => b.state === 'open' ? 'sudah dibuka' : b.state === 'today' ? 'hari ini, bisa dibuka' : b.state === 'missed' ? 'terlewat, tetap tertutup' : 'belum waktunya';

  async function buka(box: number) {
    if (!reducedMotion()) { popping = box; await new Promise((r) => setTimeout(r, 520)); }
    const r: any = await run(() => api.post('/api/kalender/buka', { box }));
    popping = 0;
    if (!r) { try { k = await api.get('/api/kalender'); } catch { /* biarkan */ } return; }
    k = r.kalender;
    last = r.reward;
    sfx.level(); fx('coins');
    if (G.me?.akhir?.kalender) G.me.akhir.kalender.claimed = true;
    if (r.levelUp) sfx.level();
  }
</script>

{#if k && k.on && k.n && k.today}
  <section class="kal" aria-label="Kalender Kado">
    <header>
      <div>
        <h3>Kalender Kado</h3>
        <span class="when">{dayLabel(1)} – {dayLabel(k.n)} · satu kotak per hari</span>
      </div>
      {#if !k.claimedToday}<span class="new">Kotak hari ini!</span>{/if}
    </header>
    <ol class="grid">
      {#each k.boxes as b (b.box)}
        <li class="c {b.state}" class:big={b.big} class:pop={popping === b.box}>
          {#if b.state === 'today'}
            <button disabled={G.busy || !!popping} onclick={() => buka(b.box)} aria-label="Kotak {b.box}, {dayLabel(b.box)}: {label(b)}">
              {@html kalenderBoxSVG(b.box, b.state, b.big)}<span class="n">{b.box}</span><span class="d">{dayLabel(b.box)}</span>
            </button>
          {:else}
            <div class="cell" role="img" aria-label="Kotak {b.box}, {dayLabel(b.box)}: {label(b)}">
              {@html kalenderBoxSVG(b.box, b.state, b.big)}<span class="n">{b.box}</span><span class="d">{dayLabel(b.box)}</span>
            </div>
          {/if}
        </li>
      {/each}
    </ol>
    {#if last}
      <p class="got" role="status">
        Isi kotak hari ini:
        {#if last.coin}<span class="ch">{@html COIN}{fmt(last.coin)}</span>{/if}
        {#if last.xp}<span class="ch">+{last.xp} XP</span>{/if}
        {#if last.pearl}<span class="ch">{@html PEARL}{last.pearl}</span>{/if}
        {#each last.items ?? [] as x}{@const it = item(x.item)}{#if it}<span class="ch"><span class="ic">{@html itemIcon(it)}</span>{it.name}{x.qty > 1 ? ` ×${x.qty}` : ''}</span>{/if}{/each}
      </p>
    {:else}
      <p class="hint">{k.claimedToday ? 'Kotak hari ini sudah dibuka. Datang lagi besok, ya!' : 'Buka kotak hari ini sebelum tengah malam WIB. Kotak bertanda bintang berisi hadiah lebih besar.'}</p>
    {/if}
  </section>
{/if}

<style>
  .kal { display: flex; flex-direction: column; gap: 10px; border: 2.5px solid var(--ink); border-radius: 18px; padding: 12px; background: var(--card); border-top: 8px solid #2F8A5B; }
  header { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
  h3 { margin: 0; font-size: 20px; font-weight: 800; }
  .when { font-size: 13px; font-weight: 700; color: var(--muted); }
  .new { flex: none; background: #D64545; color: #fff; border: 2px solid var(--ink); border-radius: 999px; padding: 2px 10px; font-size: 12.5px; font-weight: 800; }
  .grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 6px; }
  @media (min-width: 520px) { .grid { grid-template-columns: repeat(6, minmax(0, 1fr)); } }
  .c button, .c .cell { all: unset; box-sizing: border-box; position: relative; display: flex; flex-direction: column; align-items: center; width: 100%; border: 2px solid var(--ink); border-radius: 12px; background: var(--paper); padding: 2px 2px 4px; }
  .c button { cursor: pointer; background: #FFF8E2; box-shadow: 0 0 0 3px #F2C94C; }
  .c button:focus-visible { outline: 3px solid #3F7FBF; outline-offset: 2px; }
  .c button:disabled { cursor: default; }
  .c :global(svg) { width: 100%; max-width: 64px; height: auto; display: block; }
  .c.missed .cell, .c.locked .cell { background: #EFEBE0; }
  .c.missed .cell { opacity: .7; }
  .c.open .cell { background: #E9F6EC; }
  .n { position: absolute; top: 2px; left: 5px; font-weight: 800; font-size: 13px; }
  .d { font-size: 11px; font-weight: 700; color: var(--muted); white-space: nowrap; }
  .c.pop button { animation: goyang .26s ease-in-out 2; }
  @keyframes goyang { 0%, 100% { transform: rotate(0) scale(1); } 30% { transform: rotate(-7deg) scale(1.06); } 70% { transform: rotate(7deg) scale(1.06); } }
  @media (prefers-reduced-motion: reduce) { .c.pop button { animation: none; } }
  :global(:root.reduce-motion) .c.pop button { animation: none; }
  .got, .hint { margin: 0; font-weight: 700; font-size: 14px; display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
  .hint { font-weight: 600; color: var(--muted); }
  .got .ch { display: inline-flex; align-items: center; gap: 3px; border: 2px solid var(--ink); border-radius: 999px; padding: 1px 8px; background: #FFF8E2; }
  .got .ch :global(svg) { width: 17px; height: 17px; }
  .got .ic { width: 22px; height: 20px; display: inline-grid; place-items: center; }
  .got .ic :global(svg) { width: 22px; height: 20px; }
</style>
