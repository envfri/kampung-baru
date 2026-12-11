<script lang="ts">
  // Promo diskon barang Mutiara: jadwal promo (mulai/berakhir WIB, persen, cakupan). Disimpan di Pengaturan › promo.
  // Harga coret tampil di Toko Mutiara & Pondok Sahabat; server memotong Mutiara dengan rumus yang sama.
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import { A, can, err, toast, ask, num } from '../lib/store.svelte';
  import { CLOCK } from '../lib/clock.svelte';
  import { I } from '../lib/icons';
  import { PROMO_MAX_PCT, PROMO_SCOPE_LABEL, discounted, isEdisi, promoCovers, promoStatus, tanggalWIB, PREMIUM_SET_BY_KEY, type Promo, type PromoScope } from '@kb/shared';
  import PageHead from '../components/ui/PageHead.svelte';
  import Switch from '../components/ui/Switch.svelte';
  import Drawer from '../components/Drawer.svelte';

  let on = $state(true), list = $state<Promo[]>([]), items = $state<any[]>([]), loading = $state(true), busy = $state(false), updated = $state(0);
  async function load() {
    loading = true;
    try {
      const [s, i] = await Promise.all([api.get('/api/admin/settings'), api.get('/api/admin/items')]);
      on = s.value.promo?.on !== false; list = s.value.promo?.list ?? []; updated = Date.now();
      items = (i.items ?? []).filter((x: any) => x.price_pearl > 0);
    } catch (e) { err(e); }
    loading = false;
  }
  onMount(load);

  /** simpan: ambil pengaturan terbaru dulu supaya perubahan lain di halaman Ekonomi & fitur tidak tertimpa */
  async function save(next: { on: boolean; list: Promo[] }, msg: string) {
    busy = true;
    try {
      const cur = await api.get('/api/admin/settings');
      const r = await api.put('/api/admin/settings', { value: { ...cur.value, promo: next } });
      on = r.value.promo?.on !== false; list = r.value.promo?.list ?? []; updated = Date.now();
      toast(msg);
      return true;
    } catch (e) { err(e); return false; } finally { busy = false; }
  }

  const ST: Record<string, [string, string]> = { berjalan: ['', 'Berjalan'], segera: ['warn', 'Terjadwal'], selesai: ['mute', 'Selesai'], mati: ['no', 'Nonaktif'] };
  const sorted = $derived([...list].sort((a, b) => new Date(a.from).getTime() - new Date(b.from).getTime()));
  const running = $derived(on ? list.filter((p) => promoStatus(p, CLOCK.now) === 'berjalan') : []);
  /** jam WIB untuk tampilan: "12 Des 2026 00.00" */
  const wib = (iso: string) => { const d = new Date(new Date(iso).getTime() + 7 * 3_600_000); return `${tanggalWIB(iso, true)} ${String(d.getUTCHours()).padStart(2, '0')}.${String(d.getUTCMinutes()).padStart(2, '0')}`; };
  /** ISO ↔ isian datetime-local yang dibaca sebagai WIB */
  const toLocal = (iso: string) => (iso ? new Date(new Date(iso).getTime() + 7 * 3_600_000).toISOString().slice(0, 16) : '');
  const fromLocal = (v: string) => (v ? new Date(`${v}:00+07:00`).toISOString() : '');
  const covered = (p: Promo) => items.filter((it) => promoCovers(p, it));

  /* ---------- editor ---------- */
  let ed = $state<null | { orig: string | null; id: string; name: string; from: string; to: string; pct: number; scope: PromoScope; items: string[]; edisi: boolean; off: boolean }>(null);
  let pick = $state('');
  const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  function add() {
    // bawaan: besok sehari penuh (00.00 sampai 00.00 lusa, WIB)
    const day = (n: number) => new Date(CLOCK.now + 7 * 3_600_000 + n * 86_400_000).toISOString().slice(0, 10);
    ed = { orig: null, id: '', name: '', from: `${day(1)}T00:00`, to: `${day(2)}T00:00`, pct: 20, scope: 'semua', items: [], edisi: false, off: false };
  }
  function edit(p: Promo) {
    ed = { orig: p.id, id: p.id, name: p.name, from: toLocal(p.from), to: toLocal(p.to), pct: p.pct, scope: p.scope, items: [...(p.items ?? [])], edisi: !!p.edisi, off: !!p.off };
  }
  const draft = $derived<Promo | null>(ed ? { id: ed.id || slug(ed.name), name: ed.name, from: fromLocal(ed.from), to: fromLocal(ed.to), pct: Number(ed.pct), scope: ed.scope, items: ed.items, edisi: ed.edisi, off: ed.off } : null);
  const preview = $derived(draft && draft.from && draft.to ? covered(draft) : []);
  const pickList = $derived(items.filter((it) => !pick || `${it.name} ${it.id}`.toLowerCase().includes(pick.toLowerCase())).slice(0, 60));
  function toggleItem(id: string) { if (!ed) return; ed.items = ed.items.includes(id) ? ed.items.filter((x) => x !== id) : [...ed.items, id]; }
  async function submit() {
    if (!ed || !draft) return;
    const rest = list.filter((p) => p.id !== ed!.orig);
    if (rest.some((p) => p.id === draft.id)) { toast(`ID "${draft.id}" sudah dipakai promo lain`, 'err'); return; }
    const next = ed.orig ? list.map((p) => (p.id === ed!.orig ? draft : p)) : [...list, draft];
    if (await save({ on, list: next }, ed.orig ? 'Promo diperbarui' : 'Promo ditambahkan')) ed = null;
  }
  async function remove(p: Promo) {
    if (!(await ask({ title: `Hapus promo "${p.name}"?`, body: promoStatus(p, CLOCK.now) === 'berjalan' ? 'Promo ini sedang berjalan; harga langsung kembali normal.' : 'Promo dihapus dari jadwal.', tone: 'danger', icon: 'trash', confirm: 'Hapus' }))) return;
    await save({ on, list: list.filter((x) => x.id !== p.id) }, 'Promo dihapus');
  }
  async function toggleOff(p: Promo) { await save({ on, list: list.map((x) => (x.id === p.id ? { ...x, off: !x.off } : x)) }, p.off ? 'Promo dinyalakan' : 'Promo dinonaktifkan'); }
  async function toggleAll(v: boolean) {
    if (!(await save({ on: v, list }, v ? 'Semua promo dinyalakan' : 'Semua promo dimatikan'))) on = !v;
  }
  const scopeText = (p: Promo) => (p.scope === 'pilih' ? `${p.items?.length ?? 0} barang pilihan` : PROMO_SCOPE_LABEL[p.scope]) + (p.edisi ? ' + Edisi' : '');
</script>

<PageHead title="Promo Mutiara" {updated} onrefresh={load}>
  Diskon terjadwal untuk barang Mutiara. Harga coret tampil di Toko Mutiara &amp; Pondok Sahabat; bila dua promo berjalan bersamaan, pemain mendapat persen terbesar.
  {#snippet actions()}{#if can('admin')}<button class="btn primary" disabled={busy || loading} onclick={add}>{@html I.plus}Tambah promo</button>{/if}{/snippet}
</PageHead>

<div class="top">
  <Switch bind:checked={on} disabled={busy || !can('admin')} label="Promo aktif" help="Matikan untuk menghentikan semua promo sekaligus (jadwal tetap tersimpan)." onchange={toggleAll} />
  {#if running.length}<p class="now">{@html I.tag}<span>Sedang berjalan: {#each running as p, i}{i ? ', ' : ''}<b>{p.name}</b> -{p.pct}%{/each}</span></p>{:else}<p class="muted">Tidak ada promo yang sedang berjalan.</p>{/if}
</div>
<p class="info">{@html I.info}<span>Paket set & promo <b>tidak ditumpuk</b>: harga paket memakai yang lebih murah. Barang <b>Edisi Spesial</b> tidak ikut didiskon kecuali dicentang. Waktu memakai WIB.</span></p>

{#if loading}<p class="muted">Memuat…</p>
{:else if !sorted.length}<p class="muted">Belum ada promo. Klik <b>Tambah promo</b>.</p>
{:else}
  <div class="tbl">
    <table>
      <thead><tr><th>Promo</th><th>Periode (WIB)</th><th class="n">Diskon</th><th>Cakupan</th><th>Status</th><th></th></tr></thead>
      <tbody>
        {#each sorted as p (p.id)}
          {@const st = on ? promoStatus(p, CLOCK.now) : 'mati'}
          <tr class:dim={st === 'selesai' || st === 'mati'}>
            <td><b>{p.name}</b><small class="muted mono">{p.id}</small></td>
            <td>{wib(p.from)}<small class="muted">s.d. {wib(p.to)}</small></td>
            <td class="n"><b>-{p.pct}%</b></td>
            <td>{scopeText(p)}<small class="muted">{num(covered(p).length)} barang</small></td>
            <td><span class="chip {ST[st]?.[0] ?? ''}">{ST[st]?.[1] ?? st}</span></td>
            <td class="acts">
              {#if can('admin')}
                <button class="btn sm" disabled={busy} onclick={() => edit(p)}>{@html I.edit}Ubah</button>
                <button class="btn sm" disabled={busy} onclick={() => toggleOff(p)}>{p.off ? 'Nyalakan' : 'Nonaktifkan'}</button>
                <button class="btn sm ghost icon" disabled={busy} aria-label="Hapus {p.name}" onclick={() => remove(p)}>{@html I.trash}</button>
              {/if}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}

{#if ed}
  <Drawer title={ed.orig ? `Ubah ${ed.name}` : 'Promo baru'} onclose={() => (ed = null)} wide>
    <form class="form" onsubmit={(e) => { e.preventDefault(); submit(); }}>
      <label>Nama di spanduk toko<input class="input" maxlength="40" required bind:value={ed.name} placeholder="mis. Diskon Akhir Tahun" /></label>
      <label>ID<input class="input mono" maxlength="40" bind:value={ed.id} placeholder={slug(ed.name) || 'otomatis dari nama'} disabled={!!ed.orig} /></label>
      <div class="two">
        <label>Mulai (WIB)<input class="input" type="datetime-local" required bind:value={ed.from} /></label>
        <label>Berakhir (WIB)<input class="input" type="datetime-local" required bind:value={ed.to} /></label>
      </div>
      <div class="two">
        <label>Diskon (%)<input class="input" type="number" min="1" max={PROMO_MAX_PCT} required bind:value={ed.pct} /></label>
        <label>Cakupan
          <select class="input" bind:value={ed.scope}>{#each Object.entries(PROMO_SCOPE_LABEL) as [k, v]}<option value={k}>{v}</option>{/each}</select>
        </label>
      </div>
      {#if ed.scope === 'pilih'}
        <div class="pick">
          <input class="input" placeholder="Cari barang Mutiara" bind:value={pick} />
          <div class="plist">
            {#each pickList as it (it.id)}
              <label class="pi"><input type="checkbox" checked={ed.items.includes(it.id)} onchange={() => toggleItem(it.id)} /><span>{it.name}</span><small class="muted">{it.price_pearl} Mutiara{isEdisi(it) ? ' · Edisi' : ''}</small></label>
            {/each}
          </div>
          <small class="muted">{ed.items.length} barang dipilih</small>
        </div>
      {/if}
      <Switch bind:checked={ed.edisi} label="Edisi Spesial ikut didiskon" help="Bawaan tidak: barang edisi terbatas tetap harga penuh." />
      <Switch bind:checked={ed.off} label="Nonaktif" help="Simpan jadwal tanpa menjalankannya." />

      <section class="pv">
        <h3>Pratinjau harga <small class="muted">{num(preview.length)} barang</small></h3>
        {#if preview.length}
          <ul>
            {#each preview.slice(0, 16) as it (it.id)}
              <li><span>{it.name}{#if it.data?.set && PREMIUM_SET_BY_KEY[it.data.set]}<small class="muted"> · {PREMIUM_SET_BY_KEY[it.data.set].name}</small>{/if}</span><s class="muted">{it.price_pearl}</s><b>{discounted(it.price_pearl, Number(ed.pct))}</b></li>
            {/each}
          </ul>
          {#if preview.length > 16}<small class="muted">+{preview.length - 16} barang lain</small>{/if}
        {:else}<p class="muted">Belum ada barang yang tercakup.</p>{/if}
      </section>
      <button type="submit" hidden></button>
    </form>
    {#snippet footer()}
      <button class="btn primary" disabled={busy || !ed?.name.trim()} onclick={submit}>Simpan promo</button>
      <button class="btn" onclick={() => (ed = null)}>Batal</button>
    {/snippet}
  </Drawer>
{/if}

<style>
  .top { display: flex; gap: 16px; align-items: center; flex-wrap: wrap; justify-content: space-between; margin-bottom: 10px; }
  .now { margin: 0; display: flex; gap: 6px; align-items: center; color: var(--accent); }
  .now :global(svg) { width: 16px; height: 16px; }
  .info { margin: 0 0 12px; display: flex; gap: 8px; align-items: flex-start; background: var(--info-soft); color: var(--info); border-radius: 12px; padding: 10px 12px; font-size: 13.5px; }
  .info :global(svg) { width: 16px; height: 16px; flex: none; margin-top: 2px; }
  .tbl { overflow-x: auto; border: 1px solid var(--line); border-radius: 12px; background: #fff; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 10px 12px; border-bottom: 1px solid var(--line); vertical-align: top; }
  th { font-size: 12px; color: var(--muted); font-weight: 700; }
  td small { display: block; font-size: 12px; }
  .n { text-align: right; }
  tr.dim td { opacity: 0.6; }
  .acts { white-space: nowrap; text-align: right; }
  .acts .btn { margin-left: 4px; }
  .form { display: flex; flex-direction: column; gap: 12px; }
  .form label { display: flex; flex-direction: column; gap: 4px; font-weight: 600; font-size: 13.5px; }
  .two { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  @media (max-width: 560px) { .two { grid-template-columns: 1fr; } }
  .pick { display: flex; flex-direction: column; gap: 6px; }
  .plist { max-height: 240px; overflow: auto; border: 1px solid var(--line); border-radius: 10px; padding: 4px 8px; }
  .form .pi { flex-direction: row; align-items: center; gap: 8px; font-weight: 500; padding: 4px 0; }
  .pi span { flex: 1; }
  .pv { border-top: 1px solid var(--line); padding-top: 10px; }
  .pv h3 { margin: 0 0 6px; font-size: 15px; }
  .pv ul { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 4px; }
  .pv li { display: flex; gap: 8px; align-items: baseline; font-size: 13.5px; }
  .pv li span { flex: 1; }
  :global(.btn svg) { width: 14px; height: 14px; }
</style>
