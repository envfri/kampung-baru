<script lang="ts">
  // Jajan di kedai teman (saat berkunjung): isi rak & harga; satu porsi per kedai per hari, masakannya masuk Tas.
  import { onMount } from 'svelte';
  import Sheet from '../components/Sheet.svelte';
  import { itemIcon, gerobakSVG, KEDAI_TAHAP_NAMA } from '@kb/shared';
  import { G, items, fmt } from '../lib/game.svelte';
  import { loadKedaiTeman, jajan } from '../lib/kedai.svelte';
  import { COIN } from '../lib/icons';

  const owner = $derived<{ id: string; display_name: string } | null>(G.visit?.owner ?? null);
  let data = $state<any>(G.visit?.kedai ?? null);
  const load = async () => { if (owner) { data = await loadKedaiTeman(owner.id); if (G.visit && data) G.visit.kedai = data; } };
  onMount(load);
  const efek = (it: any) => Object.entries(it?.data?.effects ?? {}).map(([k, n]) => `+${n} ${k[0].toUpperCase()}${k.slice(1)}`).join(' · ');
  async function beli(slot: number) {
    if (!owner) return;
    await jajan(owner.id, slot);
    await load();
  }
  const why = $derived(!data?.jajan ? '' : !data.jajan.on ? 'Jajan di kedai teman sedang ditutup.' : !data.jajan.friend ? 'Jajan hanya untuk teman. Ajak berteman dulu, yuk!' : data.jajan.sudah ? 'Hari ini kamu sudah jajan di sini. Besok lagi, ya!' : data.jajan.penuh ? 'Kedai ini sudah ramai dijajani hari ini. Coba lagi besok.' : '');
</script>

<Sheet title="Kedai {owner?.display_name ?? 'teman'}">
  {#if data === null}<p class="muted">Memuat…</p>
  {:else if !data.on || !data.ada}<p class="muted">{owner?.display_name ?? 'Temanmu'} belum membuka kedai.</p>
  {:else}
    <div class="kepala">
      <div class="g">{@html gerobakSVG(data.tahap, { stok: data.stok })}</div>
      <div>
        <b>{KEDAI_TAHAP_NAMA[data.tahap - 1]} <small>Tingkat {data.level}</small></b>
        <p>{data.stok ? 'Pilih satu jajanan: masuk Tas-mu, pemilik kedai dapat koin dan tip.' : 'Raknya sedang kosong. Mampir lagi nanti, ya.'}</p>
      </div>
    </div>
    {#if why && data.stok}<p class="why">{why}</p>{/if}
    <div class="list">
      {#each data.stock as s (s.slot)}
        {@const it = items().get(s.dish)}
        <div class="r">
          <span class="ic">{@html it ? itemIcon(it) : ''}</span>
          <div class="t"><b>{it?.name ?? s.dish}</b><small>{efek(it)} · sisa {s.qty}</small></div>
          <button class="btn sm" class:hot={data.jajan.boleh} disabled={G.busy || !data.jajan.boleh || (G.me?.wallet?.coin ?? 0) < s.harga} onclick={() => beli(s.slot)} aria-label="Jajan {it?.name ?? 'masakan'} seharga {s.harga} koin">{@html COIN}{fmt(s.harga)}</button>
        </div>
      {/each}
    </div>
  {/if}
</Sheet>

<style>
  .kepala { display: flex; gap: 10px; align-items: center; background: var(--tint); border: 2px solid var(--ink); border-radius: 14px; padding: 8px 10px; }
  .g { flex: none; width: 84px; height: 72px; display: grid; place-items: center; }
  .g :global(svg) { width: 100%; height: 100%; }
  .kepala b { font-size: 15.5px; }
  .kepala b small { font-weight: 800; font-size: 12px; background: var(--ink); color: #FFFDF7; border-radius: 8px; padding: 1px 6px; margin-left: 4px; white-space: nowrap; }
  .kepala p { margin: 3px 0 0; font-size: 13px; font-weight: 600; color: var(--muted); line-height: 1.25; }
  .why { margin: 8px 0 0; font-size: 13.5px; font-weight: 700; background: #FFF4D6; border: 2px solid var(--ink); border-radius: 12px; padding: 6px 10px; }
  .list { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; }
  .r { display: flex; gap: 8px; align-items: center; border: 2px solid var(--ink); border-radius: 14px; background: var(--card); padding: 8px; }
  .ic { flex: none; width: 50px; height: 50px; display: grid; place-items: center; background: var(--tint); border-radius: 10px; }
  .ic :global(svg) { width: 44px; height: 44px; }
  .t { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .t b { font-size: 14.5px; line-height: 1.12; }
  .t small { font-size: 12.5px; font-weight: 600; color: var(--muted); }
  .btn :global(svg) { width: 16px; height: 16px; }
</style>
