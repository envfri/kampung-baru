<script lang="ts">
  import Sheet from '../components/Sheet.svelte';
  import ItemCard from '../components/ItemCard.svelte';
  import { G, item, run, post, toast, goTo } from '../lib/game.svelte';
  import { api } from '../lib/api';
  import { sfx } from '../lib/sfx';
  import { wibLabel, wibMs } from '@kb/shared';

  const mode = G.sheet as 'seed' | 'gift';
  const arg = G.sheetArg ?? {};
  /** Kado di Bawah Pohon: barang dibungkus & ditaruh di bawah pohon rumah teman (dibuka bersama nanti) */
  const kado = mode === 'gift' && !!arg.kado;
  const kc = G.catalog?.settings?.kado ?? {};
  let message = $state('');
  const list = $derived(
    Object.entries(G.me.inventory ?? {})
      .map(([id, n]) => ({ it: item(id), n: n as number }))
      .filter((x) => x.it && x.n > 0 && (mode === 'seed' ? x.it.kind === 'seed' : !['wallpaper', 'floor', ...(kado ? ['room'] : [])].includes(x.it.kind)))
      .sort((a, b) => a.it!.name.localeCompare(b.it!.name)),
  );

  async function pick(id: string) {
    if (mode === 'seed') {
      const r = await run(() => post('/api/garden/plant', { slot: arg.slot, seedId: id }));
      if (r) { sfx.pop(); toast(`${item(id)?.name} ditanam`, 'good'); G.sheet = null; }
    } else if (kado) {
      const r: any = await run(() => api.post('/api/kado', { to: arg.to, itemId: id, message }));
      if (r) { sfx.level(); toast(`Kado terbungkus & ditaruh di bawah pohon ${arg.name}!`, 'good'); arg.done?.(r); G.sheet = null; }
    } else {
      const r = await run(() => api.post('/api/gifts', { to: arg.to, itemId: id, message }));
      if (r) { sfx.level(); toast(`Hadiah terkirim ke ${arg.name}`, 'good'); G.sheet = null; }
    }
  }
</script>

<Sheet title={mode === 'seed' ? 'Pilih bibit' : kado ? `Taruh kado untuk ${arg.name ?? 'teman'}` : `Kirim hadiah ke ${arg.name ?? 'teman'}`}>
  {#if kado}
    <div class="kado">
      <svg viewBox="-16 -20 32 34" aria-hidden="true"><rect x="-11" y="-5" width="22" height="18" rx="2" fill="#D64545" stroke="#2B2F4A" stroke-width="2.2"/><rect x="-13" y="-10" width="26" height="7" rx="2" fill="#E8605A" stroke="#2B2F4A" stroke-width="2.2"/><path d="M-2.5 -10h5v23h-5Z" fill="#F2C94C" stroke="#2B2F4A" stroke-width="1.4"/><path d="M0 -10C-4 -17 -12 -16 -9 -11C-7 -9 -3 -10 0 -10C3 -10 7 -9 9 -11C12 -16 4 -17 0 -10Z" fill="#F2C94C" stroke="#2B2F4A" stroke-width="1.8"/></svg>
      <p>Pilih satu barang dari tas. Barangnya dibungkus jadi kado di bawah pohon rumah {arg.name}, dan baru bisa dibuka mulai <b>{wibLabel(wibMs(kc.openAt))} WIB</b>.</p>
    </div>
    <input class="input" maxlength="60" placeholder="Ucapan di kartu kado (opsional)" bind:value={message} aria-label="Ucapan di kartu kado" />
    <p class="muted">{(kc.perPair ?? 1) > 1 ? `${kc.perPair} kado untuk tiap teman` : 'Satu kado untuk tiap teman'}{kc.perDay ? `, maksimal ${kc.perDay} kado per hari` : ''}.</p>
  {:else if mode === 'gift'}
    <input class="input" maxlength="80" placeholder="Pesan singkat (opsional)" bind:value={message} aria-label="Pesan" />
    <p class="muted">Pilih satu barang dari tas. Maksimal {G.catalog?.settings?.social?.giftsPerDay ?? 5} hadiah per hari.</p>
  {/if}
  {#if list.length === 0}
    <p class="muted">{mode === 'seed' ? 'Belum punya bibit. Beli di Pasar Pagi.' : 'Tas kosong.'}</p>
    {#if mode === 'seed'}<button class="btn hot" onclick={() => goTo('pasar')}>Ke Pasar Pagi</button>{/if}
  {/if}
  <div class="grid">
    {#each list as { it, n } (it!.id)}
      <ItemCard it={it!} badge="×{n}" sub={mode === 'seed' ? `${it!.data?.growMinutes} mnt` : ''}>
        <button class="btn sm hot" disabled={G.busy} onclick={() => pick(it!.id)}>{mode === 'seed' ? 'Tanam' : kado ? 'Bungkus' : 'Kirim'}</button>
      </ItemCard>
    {/each}
  </div>
</Sheet>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 10px; }
  .muted { margin: 0; font-weight: 600; }
  .kado { display: flex; gap: 10px; align-items: center; border: 2.5px solid var(--ink); border-radius: 14px; padding: 8px 10px; background: #FFF4F0; }
  .kado svg { width: 44px; height: 46px; flex: none; }
  .kado p { margin: 0; font-weight: 600; font-size: 14px; }
</style>
