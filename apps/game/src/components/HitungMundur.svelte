<script lang="ts">
  // Hitung Mundur Tahun Baru di alun-alun: angka mundur menjelang pergantian tahun, lalu ucapan & kabar lencana saksi
  // selama pesta kembang api. Hanya kartu kecil di bawah HUD (tidak bisa diketuk kecuali tombol tutup), kembang apinya di Room.
  import { G } from '../lib/game.svelte';
  import { H } from '../lib/house.svelte';
  import { ALUN, hitungPhaseNow } from '../lib/alun.svelte';
  import { sfx } from '../lib/sfx';

  let tutup = $state('');
  const h = $derived(ALUN.hitung);
  const p = $derived(hitungPhaseNow(h, G.now));
  const key = $derived(h ? `${h.tahun}|${h.at}|${p?.phase}` : '');
  const tampil = $derived(!!h && !!p && (p.phase === 'hitung' || p.phase === 'pesta') && tutup !== key && H.live);
  const left = $derived(p ? Math.max(0, Math.ceil(p.left / 1000)) : 0);
  const mmss = $derived(`${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`);
  /** 10 detik terakhir: angka besar satu per satu */
  const akhir = $derived(p?.phase === 'hitung' && left <= 10);
  function close() { sfx.tap(); tutup = key; }
</script>

{#if tampil && h && p}
  <section class="hm" class:pesta={p.phase === 'pesta'} class:akhir aria-live="polite" aria-label="Hitung mundur tahun baru">
    {#if p.phase === 'hitung'}
      <span class="t">Hitung Mundur {h.tahun}</span>
      {#key akhir ? left : 0}<b class="n" aria-label="{left} detik lagi">{akhir ? left : mmss}</b>{/key}
      <small>Tetap di alun-alun saat kembang api menyala untuk lencana <b>Saksi Kembang Api {h.tahun}</b>.</small>
    {:else}
      <b class="ucap">Selamat Tahun Baru {h.tahun}!</b>
      <small>{h.saksi ? `Kamu jadi saksi kembang api! Lencana Saksi Kembang Api ${h.tahun} sudah tercatat.` : 'Kembang api menyala di atas alun-alun. Tiup terompetmu!'}</small>
    {/if}
    <button class="x" onclick={close} aria-label="Tutup kartu hitung mundur">×</button>
  </section>
{/if}

<style>
  /* HP: rata kanan, di samping kolom tombol kiri (kamera & Jepret + lencana BARU ±125px) supaya tidak menutupinya */
  .hm { position: absolute; z-index: 7; right: max(12px, var(--safe-r)); top: calc(var(--safe-t) + 108px + var(--hud-x, 0px)); width: min(300px, calc(100vw - 146px)); display: flex; flex-direction: column; align-items: center; gap: 1px; text-align: center; background: #1F2E55; color: #FFFDF7; border: 3px solid var(--ink); border-radius: 18px; box-shadow: 0 4px 0 var(--ink); padding: 6px 12px 8px; pointer-events: none; }
  .hm.pesta { background: linear-gradient(180deg, #3A2A6E, #1F2E55); }
  .t, .ucap { padding: 0 24px; }
  .t { font-size: 12.5px; font-weight: 800; letter-spacing: .04em; text-transform: uppercase; color: #FFD36E; }
  .n { font-size: 34px; line-height: 1.05; font-weight: 900; font-variant-numeric: tabular-nums; }
  .akhir .n { font-size: 44px; color: #FFD36E; animation: detak .9s ease-out; }
  .ucap { font-size: 19px; line-height: 1.2; font-weight: 900; color: #FFD36E; }
  small { font-size: 12px; font-weight: 700; line-height: 1.3; color: #DCE6FF; }
  small b { color: #FFFDF7; }
  .x { pointer-events: auto; position: absolute; top: 4px; right: 4px; width: 32px; height: 32px; border: 0; background: transparent; color: #FFFDF7; font-size: 22px; font-weight: 800; line-height: 1; cursor: pointer; border-radius: 10px; }
  .x:focus-visible { outline: 3px solid #FFD36E; }
  @keyframes detak { 0% { transform: scale(1.5); opacity: .3; } 40% { transform: scale(1); opacity: 1; } 100% { transform: scale(1); } }
  @media (prefers-reduced-motion: reduce) { .akhir .n { animation: none; } }
  :global(:root.reduce-motion) .akhir .n { animation: none; }
  @media (min-width: 900px) and (min-aspect-ratio: 1/1) {
    .hm { top: calc(var(--safe-t) + 96px); right: auto; left: 50%; transform: translateX(-50%); width: 320px; }
  }
</style>
