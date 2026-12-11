<script lang="ts">
  // Ajak Teman Baru: siapa mengundang siapa, progres syarat teman baru, Mutiara yang sudah dibayar,
  // dan keputusan untuk undangan yang ditahan (mis. banyak teman baru dari jaringan internet yang sama).
  import { onMount } from 'svelte';
  import { api, qs, downloadCsv } from '../lib/api';
  import { A, can, err, toast, ask, num, dt, setQuery } from '../lib/store.svelte';
  import { type FDef, readFilters, filterParams } from '../lib/filters';
  import { I } from '../lib/icons';
  import { UNDANG_STATUS, UNDANG_STATUS_ADMIN, tanggalWIB, type UndangStatus } from '@kb/shared';
  import PageHead from '../components/ui/PageHead.svelte';
  import FilterBar from '../components/ui/FilterBar.svelte';
  import DataTable, { type Col, type TState } from '../components/ui/DataTable.svelte';
  import Stat from '../components/ui/Stat.svelte';
  import Section from '../components/ui/Section.svelte';
  import Ago from '../components/ui/Ago.svelte';

  const FILTERS: FDef[] = [
    { key: 'status', label: 'Status', type: 'many', options: UNDANG_STATUS.map((k) => [k, UNDANG_STATUS_ADMIN[k]] as [string, string]) },
    { key: 'flag', label: 'Ditandai', all: 'Semua', options: [['1', 'Hanya yang ditandai']] },
  ];
  let q = $state(A.query.q ?? '');
  let vals = $state<Record<string, any>>(readFilters(FILTERS, A.query));
  let ts = $state<TState>({ page: 0, size: 25, sort: A.query.sort || 'linked', dir: A.query.dir === 'asc' ? 'asc' : 'desc' });
  let rows = $state<any[]>([]), total = $state(0), loading = $state(true), updated = $state(0);
  let stats = $state<Record<UndangStatus, number> | null>(null), pearls = $state(0), top = $state<any[]>([]), cfg = $state<any>(null);
  let rowBusy = $state<string | null>(null);

  const params = () => ({ q, ...filterParams(FILTERS, vals), page: ts.page, size: ts.size, sort: ts.sort, dir: ts.dir });
  async function load(quiet = false) {
    if (!quiet) loading = true;
    try {
      const r = await (quiet ? api.quiet : api.get)('/api/admin/undang' + qs(params()));
      rows = r.rows; total = r.total; stats = r.stats; pearls = r.pearls; top = r.top; cfg = r.cfg; updated = Date.now();
    } catch (e) { if (!quiet) err(e); }
    loading = false;
  }
  onMount(() => { load(); });
  function onFilter() { ts.page = 0; load(); }
  function quick(st: UndangStatus | '') { vals.status = st ? [st] : []; vals.flag = ''; setQuery({ q, ...vals }); onFilter(); }
  const only = (st: UndangStatus) => vals.status?.length === 1 && vals.status[0] === st;

  const TONE: Record<UndangStatus, string> = { menunggu: 'warn', ditahan: 'no', dibayar: '', penuh: 'mute', kedaluwarsa: 'mute', batal: 'mute' };
  const COLS: Col[] = [
    { key: 'linked', label: 'Kode dipakai', sort: 'linked', snip: true, text: (r) => r.linked_at, card: 'title' },
    { key: 'invitee', label: 'Teman baru', snip: true, text: (r) => r.invitee_name },
    { key: 'inviter', label: 'Pengundang', snip: true, text: (r) => r.inviter_name },
    { key: 'level', label: 'Syarat', sort: 'level', snip: true, text: (r) => `Lv ${r.level} · ${r.days} hari` },
    { key: 'status', label: 'Status', sort: 'status', snip: true, text: (r) => UNDANG_STATUS_ADMIN[r.status as UndangStatus] ?? r.status },
    { key: 'pearls', label: 'Mutiara', num: true, text: (r) => r.pearls, html: (r) => (r.pearls ? `<b>+${r.pearls}</b>` : '<span class="muted">—</span>') },
    { key: 'decided', label: 'Diputuskan', sort: 'decided', off: true, text: (r) => r.decided_at, html: (r) => (r.decided_at ? `${dt(r.decided_at)}${r.decided_by ? ` · ${r.decided_by}` : ''}` : '—') },
    { key: '_act', label: '', snip: true, req: true },
  ];

  async function decide(r: any, action: 'bayar' | 'batal') {
    const pay = action === 'bayar';
    const x = await ask({
      title: pay ? `Bayar +${cfg?.pearls ?? 5} Mutiara ke ${r.inviter_name}?` : `Batalkan undangan ${r.invitee_name}?`,
      body: pay
        ? `${r.invitee_name} dihitung sebagai teman baru ${r.inviter_name}. Mutiara langsung masuk dompet pengundang (batas ${cfg?.maxRewards ?? 10} teman berhadiah tetap berlaku).`
        : `Undangan ini tidak dihitung dan pengundang tidak mendapat Mutiara. Teman baru tetap menyimpan hadiah sambutannya.`,
      tone: pay ? 'warn' : 'danger', icon: pay ? 'gem' : 'ban',
      fields: [{ key: 'note', label: 'Catatan (opsional)', placeholder: pay ? 'mis. sudah dicek, keluarga serumah' : 'mis. akun ganda', value: '' }],
      confirm: pay ? 'Bayar Mutiara' : 'Batalkan',
    });
    if (!x) return;
    rowBusy = r.invitee_id;
    try {
      const res = await api.post(`/api/admin/undang/${r.invitee_id}/decide`, { action, note: x.note ?? '' });
      toast(res.status === 'dibayar' ? 'Mutiara dibayar ke pengundang' : res.status === 'penuh' ? 'Pengundang sudah mencapai batas hadiah; tidak dibayar' : 'Undangan dibatalkan');
      load(true);
    } catch (e) { err(e); }
    rowBusy = null;
  }
  const endDay = (to: string) => tanggalWIB(new Date(new Date(to).getTime() - 60_000), true);
</script>

<PageHead title="Ajak Teman" {updated} onrefresh={() => load()}>
  Program undangan: tiap teman <b>baru</b> yang memakai kode/link pemain memberi pengundang Mutiara setelah syaratnya terpenuhi.
  {#snippet actions()}<button class="btn" onclick={() => downloadCsv('/api/admin/undang' + qs({ q, ...filterParams(FILTERS, vals), format: 'csv' }))}>{@html I.download}Ekspor CSV</button>{/snippet}
</PageHead>

<div class="stats">
  <Stat icon="clock" value={stats ? num(stats.menunggu) : '…'} label="Menunggu syarat" tone="warn" onclick={() => quick('menunggu')} active={only('menunggu')} />
  <Stat icon="shield" value={stats ? num(stats.ditahan) : '…'} label="Ditahan, perlu dicek" tone="no" onclick={() => quick('ditahan')} active={only('ditahan')} />
  <Stat icon="gem" value={stats ? num(stats.dibayar) : '…'} label="Dibayar · {num(pearls)} Mutiara" onclick={() => quick('dibayar')} active={only('dibayar')} />
  <Stat icon="x" value={stats ? num(stats.kedaluwarsa + stats.batal + stats.penuh) : '…'} label="Kedaluwarsa / batal / batas penuh" tone="blue" onclick={() => quick('')} />
</div>

{#if cfg}
  <Section title="Aturan program" prefKey="undang-rules" open={false}>
    {#snippet badge()}{#if cfg.berjalan}<span class="chip">Berjalan</span>{:else if cfg.on}<span class="chip mute">Di luar periode</span>{:else}<span class="chip no">Mati</span>{/if}{/snippet}
    <dl class="kv">
      <dt>Periode</dt><dd>{tanggalWIB(cfg.from, true)} – {endDay(cfg.to)} (WIB)</dd>
      <dt>Hadiah pengundang</dt><dd><b>+{cfg.pearls} Mutiara</b> per teman baru, maksimal {cfg.maxRewards} teman ({cfg.pearls * cfg.maxRewards} Mutiara)</dd>
      <dt>Syarat teman baru</dt><dd>Akun dibuat dalam periode, kode dipakai ≤ {cfg.linkDays} hari setelah daftar, pet Lv {cfg.minLevel} dan main {cfg.minDays} hari berbeda dalam {cfg.qualifyDays} hari</dd>
      <dt>Hadiah sambutan</dt><dd>{cfg.welcomeCoins} koin{cfg.welcomeItem ? ` + ${cfg.welcomeItem}` : ''} (langsung saat kode dipakai)</dd>
      <dt>Pengaman</dt><dd>Lebih dari {cfg.sameNetworkMax} teman baru dari jaringan internet yang sama per pengundang → ditahan untuk dicek</dd>
    </dl>
    <p class="muted">Ubah angka di <a href="#/settings">Ekonomi &amp; fitur</a> › bagian <b>undang</b>.</p>
  </Section>
{/if}

{#if top.length}
  <Section title="Pengundang teratas" prefKey="undang-top" open={false}>
    <ol class="top">
      {#each top as t (t.inviter_id)}
        <li><a href="#/players/{t.inviter_id}">{t.name}</a>{#if t.pet}<span class="muted"> · {t.pet}</span>{/if}<span class="sp"></span><span>{t.n} teman · {t.paid} dibayar · <b>+{t.pearls}</b></span></li>
      {/each}
    </ol>
  </Section>
{/if}

<FilterBar bind:q bind:values={vals} filters={FILTERS} placeholder="Cari nama, nama pet, atau kode teman" onchange={onFilter} count={total} keep={{ sort: ts.sort === 'linked' ? '' : ts.sort, dir: ts.dir === 'desc' ? '' : ts.dir }} />

<DataTable cols={COLS} {rows} {total} bind:state={ts} onstate={() => { setQuery({ q, ...vals, sort: ts.sort === 'linked' ? '' : ts.sort, dir: ts.dir === 'desc' ? '' : ts.dir }); load(); }} {loading} prefKey="undang"
  empty="Belum ada undangan yang cocok" emptyIcon="users" rowClass={(r) => (r.status === 'ditahan' ? 'held' : '')}>
  {#snippet toolbar()}<span class="muted">{num(total)} undangan</span>{/snippet}
  {#snippet cell(r, k)}
    {#if k === 'linked'}<span class="tm"><Ago t={r.linked_at} /><small class="muted">{dt(r.linked_at)}{r.source === 'susulan' ? ' · susulan' : ''}</small></span>
    {:else if k === 'invitee'}<span class="who"><a href="#/players/{r.invitee_id}">{r.invitee_name}</a><small class="muted">{r.invitee_pet ?? 'belum punya pet'} · {r.invitee_code}{#if r.invitee_banned}{' '}· <span class="bad">diblokir</span>{/if}</small></span>
    {:else if k === 'inviter'}<span class="who"><a href="#/players/{r.inviter_id}">{r.inviter_name}</a><small class="muted">{r.inviter_pet ?? '—'} · {r.inviter_code}{#if r.inviter_banned}{' '}· <span class="bad">diblokir</span>{/if}</small></span>
    {:else if k === 'level'}{#if r.status === 'menunggu'}<span>{r.syarat || 'terpenuhi'}</span>{:else}<span class="muted">Lv {r.level} · {r.days} hari</span>{/if}
    {:else if k === 'status'}
      <span class="st"><span class="chip {TONE[r.status as UndangStatus] ?? ''}">{UNDANG_STATUS_ADMIN[r.status as UndangStatus] ?? r.status}</span>{#if r.flag}<span class="chip warn" title={r.flag}>jaringan sama</span>{/if}</span>
      {#if r.note}<small class="muted note">{r.note}</small>{/if}
    {:else if k === '_act'}
      {#if can('admin') && (r.status === 'ditahan' || r.status === 'menunggu')}
        <span class="acts">
          <button class="btn sm" disabled={rowBusy === r.invitee_id} onclick={() => decide(r, 'bayar')}>{@html I.gem}Bayar</button>
          <button class="btn sm" disabled={rowBusy === r.invitee_id} onclick={() => decide(r, 'batal')}>Batalkan</button>
        </span>
      {/if}
    {/if}
  {/snippet}
</DataTable>

<style>
  .stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; }
  .tm, .who { display: flex; flex-direction: column; } .tm small, .who small { font-size: 11.5px; }
  .st { display: inline-flex; gap: 4px; flex-wrap: wrap; }
  .note { display: block; font-size: 11.5px; margin-top: 2px; }
  .bad { color: var(--danger); }
  .acts { display: inline-flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
  .top { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; }
  .top li { display: flex; gap: 4px; align-items: baseline; flex-wrap: wrap; }
  .top .sp { flex: 1; }
  :global(tr.held td) { background: #FFF6F3; }
  :global(.btn svg) { width: 14px; height: 14px; }
</style>
