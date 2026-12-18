<script lang="ts">
  import { G, track, musimNow } from '../lib/game.svelte';
  import { I } from '../lib/icons';
  import { sfx } from '../lib/sfx';
  const tabs = [
    { k: 'home', label: 'Rumah', icon: I.home },
    { k: 'map', label: 'Kampung', icon: I.map },
    { k: 'bag', label: 'Tas', icon: I.bag },
    { k: 'quests', label: 'Tugas', icon: I.quest },
    { k: 'friends', label: 'Teman', icon: I.friends },
  ] as const;
  function go(k: (typeof tabs)[number]['k']) {
    sfx.tap();
    if (k === 'home' || k === 'map') {
      if (G.edit) return;
      G.duel = null;
      G.sheet = null;
      if (k === 'map' && (G.view === 'home' || G.view === 'visit')) G.mapAt = 'rumah';
      G.view = k;
      G.visit = null;
      if (k === 'map') track('open_map');
    } else {
      G.sheet = G.sheet === k ? null : k;
    }
  }
  // Natal / Malam Tahun Baru: untaian lampu kecil di tepi atas menu (lampu warna-warni / bintang emas)
  const musim = $derived(musimNow());
  const BULBS = [5, 15, 25, 35, 45, 55, 65, 75, 85, 95];
  const COLORS = { natal: ['#E0583F', '#F2C94C', '#7FC4E8', '#8FD3A7'], tahunbaru: ['#F2C94C', '#FFFDF7', '#F2C94C', '#E7A1C9'] } as const;
  const WIRE = 'M0 1' + BULBS.map((x) => `Q${x} 7 ${x + 5} 1`).join('');
  // toko kini didatangi lewat peta: berada di dalam toko = tab Kampung aktif
  const active = (k: string) => (G.sheet ? G.sheet === k : G.view === k || (k === 'map' && ['garden', 'karung', 'fishing', 'panen', 'memori', 'shop', 'bakiak', 'gasing', 'layangan', 'pinang', 'alun'].includes(G.view)) || (k === 'friends' && (G.view === 'visit' || G.view === 'duel')));
</script>

<nav class="dock" class:dim={G.dimNav} aria-label="Navigasi">
  {#if musim}
    <span class="garland {musim}" aria-hidden="true">
      <svg viewBox="0 0 100 8" preserveAspectRatio="none"><path d={WIRE} /></svg>
      {#each BULBS as x, i}<i class="kb-kelip" style="left:{x}%;--c:{COLORS[musim][i % 4]};animation-delay:-{((i * 0.37) % 1.6).toFixed(2)}s"></i>{/each}
    </span>
  {/if}
  {#each tabs as t}
    <button class:on={active(t.k)} aria-pressed={active(t.k)} onclick={() => go(t.k)}>
      {@html t.icon}<span>{t.label}</span>
      {#if t.k === 'friends' && (G.me.giftsUnread ?? 0) + (G.me.duelsPending ?? 0) + (G.me.guestbookUnread ?? 0) + (G.me.friendAsks ?? 0) > 0}<i class="badge">{(G.me.giftsUnread ?? 0) + (G.me.duelsPending ?? 0) + (G.me.guestbookUnread ?? 0) + (G.me.friendAsks ?? 0)}</i>{/if}
      {#if t.k === 'quests' && G.me.quests?.ready > 0}<i class="badge">{G.me.quests.ready}</i>{/if}
    </button>
  {/each}
</nav>

<style>
  .dock { position: absolute; z-index: 20; left: 50%; transform: translateX(-50%); bottom: calc(var(--safe-b) + 8px); display: flex; gap: 2px; background: var(--paper); border: 2.5px solid var(--ink); border-radius: 22px; box-shadow: 0 4px 0 var(--ink); padding: 5px; max-width: calc(100vw - 16px); }
  button { position: relative; width: 64px; height: 58px; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; border: 2px solid transparent; border-radius: 16px; background: transparent; font-weight: 700; font-size: 12.5px; cursor: pointer; padding: 0; }
  button :global(svg) { width: 25px; height: 25px; }
  button.on { background: var(--coin); border-color: var(--ink); }
  .badge { position: absolute; top: 1px; right: 6px; min-width: 20px; height: 20px; border-radius: 10px; background: var(--low); color: #fff; font-style: normal; font-size: 11.5px; font-weight: 800; display: grid; place-items: center; border: 2px solid var(--ink); padding: 0 3px; }
  .garland { position: absolute; top: -7px; left: 18px; right: 18px; height: 14px; pointer-events: none; z-index: 1; }
  .garland svg { position: absolute; inset: 0 0 auto; width: 100%; height: 8px; overflow: visible; }
  .garland path { fill: none; stroke: var(--ink); stroke-width: 1.3; vector-effect: non-scaling-stroke; opacity: .8; }
  .garland i { position: absolute; top: 5px; width: 7px; height: 9px; margin-left: -3.5px; border-radius: 45% 45% 50% 50%; background: var(--c); border: 1.5px solid var(--ink); box-shadow: 0 0 6px var(--c); }
  .garland.tahunbaru i { width: 11px; height: 11px; margin-left: -5.5px; top: 3px; border: 0; border-radius: 0; box-shadow: none; filter: drop-shadow(0 0 3px var(--c));
    clip-path: polygon(50% 0, 61% 35%, 98% 35%, 68% 57%, 79% 91%, 50% 70%, 21% 91%, 32% 57%, 2% 35%, 39% 35%); }
  .dock.dim { opacity: .45; filter: saturate(.5); pointer-events: none; transition: opacity .2s; }
  @media (max-width: 360px) { button { width: 56px; font-size: 11.5px; } }
</style>
