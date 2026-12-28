<script lang="ts">
  import { onMount } from 'svelte';
  import { G, run, post, fx, toast, item, refreshMe, startEdit, settings, serverNow, track, decorEvent, activeDecors, curRoom, isSleeping, setSleep, needsNow, movePlanRoom, autoPlan, savePlan, cancelPlan, planIssue, cutOffRooms } from '../lib/game.svelte';
  import { canRotate } from '@kb/shared';
  import KadoPanel from '../panels/Kado.svelte';
  import KedaiPanel from '../panels/Kedai.svelte';
  import JajanPanel from '../panels/Jajan.svelte';
  import { kedaiOn, loadKedaiTeman, pesananBaru } from '../lib/kedai.svelte';
  import { rotateSel, newsUnseen } from '../lib/game.svelte';
  import { kadoPlaceNow, taruhKado } from '../lib/kado';
  import FoodTray from '../components/FoodTray.svelte';
  import AjakAlun from '../components/AjakAlun.svelte';
  import { ajakOn, ajakLeftAlun } from '../lib/ajak.svelte';
  import KerjaHome from '../components/KerjaHome.svelte';
  import KerjaPanel from '../panels/Kerja.svelte';
  import SahabatPanel from '../panels/Sahabat.svelte';
  import { K as KJ, kerjaOn, working, gajiWaiting, jamPulang } from '../lib/kerja.svelte';
  import { api } from '../lib/api';
  import { I } from '../lib/icons';
  import { sfx } from '../lib/sfx';
  import Hud from '../components/Hud.svelte';
  import Needs from '../components/Needs.svelte';
  import Dock from '../components/Dock.svelte';
  import Room from '../scenes/Room.svelte';
  import MapScene from '../scenes/MapScene.svelte';
  import Garden from '../scenes/Garden.svelte';
  import Karung from '../scenes/Karung.svelte';
  import Fishing from '../scenes/Fishing.svelte';
  import ShopScene from '../scenes/Shop.svelte';
  import Rooms from '../panels/Rooms.svelte';
  import Bag from '../panels/Bag.svelte';
  import Friends from '../panels/Friends.svelte';
  import Pearls from '../panels/Pearls.svelte';
  import Settings from '../panels/Settings.svelte';
  import Daily from '../panels/Daily.svelte';
  import News from '../panels/News.svelte';
  import Collection from '../panels/Collection.svelte';
  import Picker from '../panels/Picker.svelte';
  import SeedPicker from '../panels/SeedPicker.svelte';
  import GardenExpand from '../panels/GardenExpand.svelte';
  import Notifs from '../panels/Notifs.svelte';
  import Quests from '../panels/Quests.svelte';
  import Wardrobe from '../panels/Wardrobe.svelte';
  import Games from '../panels/Games.svelte';
  import EventPanel from '../panels/Event.svelte';
  import WhatsNew from '../panels/WhatsNew.svelte';
  import { checkWhatsNew } from '../lib/whatsnew';
  import Panen from '../scenes/Panen.svelte';
  import Memori from '../scenes/Memori.svelte';
  import Bakiak from '../games/Bakiak.svelte';
  import Gasing from '../games/Gasing.svelte';
  import Layangan from '../games/Layangan.svelte';
  import Pinang from '../games/Pinang.svelte';
  import DuelLobby from '../scenes/DuelLobby.svelte';
  import Kuis from '../scenes/Kuis.svelte';
  import Duels from '../panels/Duels.svelte';
  import SaveProgress from '../panels/SaveProgress.svelte';
  import HouseBar from '../components/HouseBar.svelte';
  import SquareBar from '../components/SquareBar.svelte';
  import AlunFishing from '../components/AlunFishing.svelte';
  import LombaCard from '../components/LombaCard.svelte';
  import HitungMundur from '../components/HitungMundur.svelte';
  import { ALUN, lombaCardOpen } from '../lib/alun.svelte';
  import FriendAskCard from '../components/FriendAskCard.svelte';
  import BarengLayer from '../components/bareng/BarengLayer.svelte';
  import { inGameNow, longBoardNow, BG } from '../lib/bareng.svelte';
  import PersonCard from '../components/PersonCard.svelte';
  import FriendPrompt from '../components/FriendPrompt.svelte';
  import CoopPanel from '../components/CoopPanel.svelte';
  import PhotoPreview from '../components/PhotoPreview.svelte';
  import CamPanel from '../components/CamPanel.svelte';
  import { H } from '../lib/house.svelte';
  import { maybeNudge } from '../lib/account.svelte';
  import QuestChip from '../components/QuestChip.svelte';
  import PushPrompt from '../components/PushPrompt.svelte';
  import { syncPush } from '../lib/push';
  import { openLink } from '../lib/links';
  import JepretMode from '../components/JepretMode.svelte';
  import SharePreview from '../components/SharePreview.svelte';
  import { JP, openJepret, jepretOn } from '../lib/jepret.svelte';

  const ACTS = [
    { k: 'makan', label: 'Makan', icon: I.eat },
    { k: 'mandi', label: 'Mandi', icon: I.bath },
    { k: 'main', label: 'Main', icon: I.play },
    { k: 'tidur', label: 'Tidur', icon: I.sleep },
  ] as const;
  const cdLeft = (k: string) => Math.max(0, Math.ceil(((G.cool[k] ?? 0) - Date.now()) / 1000));
  const fmtCd = (s: number) => (s >= 60 ? Math.ceil(s / 60) + 'm' : s + 'd');
  const sleeping = $derived(G.now > 0 && isSleeping());
  /** kerja sambilan: catatan pintu (pet sedang kerja) / kartu Terima gaji / hasil gaji menggantikan tombol aksi di rumah */
  const kerjaCard = $derived(G.now > 0 && (working() || (gajiWaiting() && !!G.me.kerja?.shift?.done) || !!KJ.result));
  let kerjaH = $state(0);
  const wakeIn = $derived(sleeping ? Math.max(1, Math.ceil((G.me.pet.sleep.wakeAt - serverNow()) / 60_000)) : 0);

  async function act(k: string) {
    // rawat dengan sentuhan: makan lewat nampan (seret ke mulut), mandi gosok-bilas, tidur matikan lampu
    if (k === 'makan') { sfx.tap(); G.bath = null; G.feeding = !G.feeding; return; }
    if (k === 'mandi') {
      const cd = cdLeft('mandi');
      if (cd > 0) { sfx.error(); toast(`${G.me.pet.name} masih wangi. Mandi lagi ${fmtCd(cd)} lagi.`, 'error'); return; }
      sfx.tap(); G.feeding = false; G.bath = { scrub: 0, tool: 'sabun', rinsing: false };
      return;
    }
    if (k === 'tidur') {
      if (needsNow().energi >= (settings().sleep?.maxEnergiToSleep ?? 95)) { toast(`${G.me.pet.name} belum ngantuk. Main dulu, yuk!`); return; }
      G.feeding = false; G.bath = null;
      await setSleep(true);
      return;
    }
    sfx.tap();
    fx('coins');
    const r: any = await run(() => post('/api/action', { type: k }));
    const cfg = settings().actions?.[k];
    if (r) {
      if (cfg?.cooldownSec) G.cool[k] = Date.now() + cfg.cooldownSec * 1000;
      if (r.result?.coins) { sfx.coin(); toast(`+${r.result.coins} koin dari bermain`, 'good'); }
      if (r.result?.levelUp) { sfx.level(); toast(`Naik ke Lv ${r.result.levelUp}!`, 'good'); }
    }
  }

  // Atur denah: panah menggeser ruangan terpilih satu petak (melompati ruangan lain bila bertumpuk)
  const ARROWS = [
    { label: 'Geser ke kiri atas', dx: -1, dy: 0, rot: -63 },
    { label: 'Geser ke kanan atas', dx: 0, dy: -1, rot: 63 },
    { label: 'Geser ke kiri bawah', dx: 0, dy: 1, rot: -117 },
    { label: 'Geser ke kanan bawah', dx: 1, dy: 0, rot: 117 },
  ];
  function nudge(dx: number, dy: number) {
    const pl = G.plan;
    const id = pl?.sel;
    if (!pl || !id || !pl.pos[id]) return;
    const { gx, gy } = pl.pos[id];
    const name = (G.me.rooms ?? []).find((r: any) => r.id === id)?.name ?? 'Ruangan';
    for (let k = 1; k <= 16; k++) if (movePlanRoom(id, gx + dx * k, gy + dy * k)) { sfx.tap(); planSay = `${name} digeser ${k > 1 ? `${k} petak` : ''} ${ARROWS.find((a) => a.dx === dx && a.dy === dy)?.label.replace('Geser ', '') ?? ''}.`.replace(/\s+/g, ' '); return; }
    sfx.error();
    planSay = `${name} tidak bisa digeser ke arah itu.`;
  }

  async function saveEdit() {
    const room = curRoom();
    if (!G.draft || !room) return;
    const r = await run(() => api.post('/api/room', { roomId: room.id || undefined, layout: G.draft, version: room.version }));
    if (r) { G.edit = false; G.draft = null; G.sel = -1; sfx.pop(); toast('Ruangan disimpan', 'good'); }
  }
  function cancelEdit() { G.edit = false; G.draft = null; G.sel = -1; }
  function storeSel() {
    if (!G.draft || G.sel < 0) return;
    G.draft.splice(G.sel, 1);
    G.sel = -1;
    sfx.tap();
  }

  async function likeHouse() {
    const r: any = await run(() => api.post(`/api/visit/${G.visit.owner.id}/like`));
    if (r) { G.visit.likes = r.likes; sfx.pop(); fx('hearts'); toast(r.already ? 'Kamu sudah menyukai rumah ini minggu ini.' : `Kamu menyukai rumah ${G.visit.owner.display_name}!`, 'good'); }
  }

  async function claimVisit() {
    const r: any = await run(() => api.post(`/api/visit/${G.visit.owner.id}/claim`));
    if (r) { G.visit.claimed = true; sfx.coin(); fx('coins'); toast(`+${r.coins} koin dan +${r.xp} XP`, 'good'); }
  }

  // label event: event yang dekorasinya tampil (paling akhir mulai), selain itu event pertama
  /** ikon kado kecil (tombol Taruh kado) */
  const KADO_IC = '<svg viewBox="-16 -20 32 34" width="20" height="20" aria-hidden="true" style="vertical-align:-4px"><rect x="-11" y="-5" width="22" height="18" rx="2" fill="#D64545" stroke="currentColor" stroke-width="2.4"/><rect x="-13" y="-10" width="26" height="7" rx="2" fill="#E8605A" stroke="currentColor" stroke-width="2.4"/><path d="M-2.5 -10h5v23h-5Z" fill="#F2C94C"/><path d="M0 -10C-4 -17 -12 -16 -9 -11C-7 -9 -3 -10 0 -10C3 -10 7 -9 9 -11C12 -16 4 -17 0 -10Z" fill="#F2C94C" stroke="currentColor" stroke-width="1.8"/></svg>';
  const event = $derived(decorEvent() ?? (G.me.events ?? [])[0]);
  /** Kalender Kado: kotak hari ini belum dibuka → titik merah di label event */
  let evH = $state(26);
  const kalDot = $derived(!!G.me.akhir?.kalender?.box && !G.me.akhir?.kalender?.claimed);
  /** Kado di Bawah Pohon: pil di rumah selama event Natal atau selama masih ada kado yang belum dibuka */
  const kadoN = $derived(G.me.akhir?.kado?.unopened ?? 0);
  const kadoPill = $derived(kadoN > 0 || (activeDecors().has('natal') && settings().kado?.on !== false));
  /** Kedai-ku: pil di rumah (koin di laci tampil sebagai angka); saat berkunjung, data kedai teman untuk gerobak & tombol Jajan */
  const fmtK = (n: number) => (n >= 10_000 ? `${Math.floor(n / 1000)}rb` : n.toLocaleString('id-ID'));
  const kedaiPill = $derived(kedaiOn());
  const kedaiTill = $derived(G.me.kedai?.till ?? 0);
  const KEDAI_SEEN = 'kb-kedai-seen';
  let kedaiSeen = $state((() => { try { return localStorage.getItem(KEDAI_SEEN) === '1'; } catch { return true; } })());
  function openKedai() { sfx.tap(); G.sheet = 'kedai'; if (!kedaiSeen) { kedaiSeen = true; try { localStorage.setItem(KEDAI_SEEN, '1'); } catch { /* tidak apa */ } } }
  $effect(() => {
    const id = G.view === 'visit' ? G.visit?.owner?.id : null;
    if (!id || !G.me.kedai?.on) return;
    loadKedaiTeman(id).then((r: any) => { if (r && G.visit?.owner?.id === id) G.visit.kedai = r; });
  });
  const jajanBtn = $derived(!!G.visit?.kedai?.ada && (G.visit.kedai.stok ?? 0) > 0);
  const KEDAI_IC = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h18l-1.6-4.2H4.6Z" fill="#E0583F" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><rect x="4.5" y="9" width="15" height="8" rx="1.2" fill="#F7E7C6" stroke="currentColor" stroke-width="1.8"/><circle cx="8" cy="19.5" r="2" fill="#FFFDF7" stroke="currentColor" stroke-width="1.8"/><circle cx="16" cy="19.5" r="2" fill="#FFFDF7" stroke="currentColor" stroke-width="1.8"/></svg>`;
  /** saat berkunjung: boleh menaruh kado? (jendela dari pengaturan, dicek lagi oleh server) */
  const kadoOpenNow = $derived(kadoPlaceNow());
  $effect(() => {
    const id = G.view === 'visit' ? G.visit?.owner?.id : null;
    if (!id || !kadoOpenNow) return;
    api.get(`/api/kado/for/${id}`).then((r: any) => { if (G.visit?.owner?.id === id) G.visit.kado = r; }).catch(() => {});
  });
  const room = $derived(curRoom());
  const visitRooms = $derived<any[]>(G.visit?.rooms ?? []);
  const selItem = $derived(G.edit && G.draft && G.sel >= 0 ? item(G.draft[G.sel]?.i) : null);

  onMount(() => {
    track('session_start', { standalone: matchMedia('(display-mode: standalone)').matches });
    syncPush();
    checkWhatsNew();
    // dibuka dari notifikasi / tautan (mis. /#garden)
    const initialHash = location.hash;
    if (initialHash.length > 1) { history.replaceState(null, '', location.pathname + location.search); openLink('/' + initialHash); }
    const onSw = (e: MessageEvent) => { if (e.data?.type === 'navigate') openLink(e.data.url); refreshMe().catch(() => {}); };
    navigator.serviceWorker?.addEventListener('message', onSw);
    if (initialHash.length > 1) { /* sudah diarahkan */ }
    else if (!G.me.daily.claimedToday) G.sheet = 'daily';
    else if (newsUnseen()) G.sheet = 'news';
    // tamu yang sudah beberapa hari main: ajak simpan progres (setelah hadiah harian/kabar ditutup)
    if (!initialHash || initialHash.length <= 1) nudgeAfterSheet = true;
    // kembali dari halaman pembayaran
    const qs = new URLSearchParams(location.search);
    const pay = qs.get('payment');
    if (pay) {
      history.replaceState(null, '', '/');
      let tries = 0;
      const poll = async () => {
        try {
          const r = await api.get(`/api/payments/${pay}`);
          if (r.payment.status === 'paid') { G.me.wallet = r.wallet; sfx.level(); toast(`+${r.payment.pearls} Mutiara masuk. Terima kasih!`, 'good'); return; }
          if (r.payment.status !== 'pending') { toast('Pembayaran dibatalkan atau gagal.', 'error'); return; }
        } catch { /* coba lagi */ }
        if (++tries < 20) setTimeout(poll, 3000);
        else toast('Pembayaran masih diproses. Mutiara akan masuk otomatis.');
      };
      poll();
    }
    const orient = () => (G.portrait = window.innerHeight >= window.innerWidth);
    window.addEventListener('resize', orient);
    const refresh = setInterval(() => { if (document.visibilityState === 'visible') refreshMe().catch(() => {}); }, 120_000);
    // status online untuk teman (di rumah / berkunjung / di kampung)
    // di alun-alun status online dicatat oleh sinkron alun-alun
    const beat = () => { if (document.visibilityState === 'visible' && G.view !== 'alun') api.post('/api/presence', { where: G.view === 'home' ? 'home' : G.view === 'visit' ? 'visit' : 'map', host: G.view === 'visit' ? G.visit?.owner?.id : undefined }).catch(() => {}); };
    beat();
    const presence = setInterval(beat, 45_000);
    return () => { window.removeEventListener('resize', orient); clearInterval(refresh); clearInterval(presence); navigator.serviceWorker?.removeEventListener('message', onSw); };
  });
  void serverNow;
  // atur denah hanya di rumah sendiri: pindah ke kampung / berkunjung / tautan notifikasi membatalkannya
  $effect(() => { if (G.plan && G.view !== 'home') G.plan = null; });
  // mandi & nampan makan hanya di rumah: pindah layar membatalkannya (jangan terbawa ke alun-alun / kunjungan)
  $effect(() => { if (G.view !== 'home' && (G.bath || G.feeding || G.feedDrag)) { G.bath = null; G.feeding = false; G.feedDrag = null; } });
  const doorsShut = $derived(G.edit ? cutOffRooms() : []);
  let planSay = $state('');
  let nudgeAfterSheet = false;
  $effect(() => {
    if (G.sheet === null && nudgeAfterSheet) { nudgeAfterSheet = false; setTimeout(() => { if (!G.sheet && G.view === 'home') maybeNudge('open'); }, 700); }
  });
  // naik ke level ajakan simpan progres (mis. Lv 3) saat main sebagai tamu
  let lastLevel = G.me.pet.level;
  $effect(() => {
    const lv = G.me?.pet?.level ?? 1, at = settings().account?.nudgeLevel ?? 3;
    if (lv > lastLevel && lv >= at && lastLevel < at) setTimeout(() => maybeNudge('level'), 1500);
    lastLevel = lv;
  });
  // sedang main bareng: kartu Sapa/Ngobrol disembunyikan supaya papan lebih luas, muncul lagi setelah selesai
  const playingGame = $derived(inGameNow());
  // papan game panjang (Catur, Ludo) tampil: di HP tombol aksi & kartu rumah teman disembunyikan supaya papan muat
  const longBoard = $derived(longBoardNow());
  // desktop (layar lebar): panel kamera menggantikan tombol "Seluruh rumah"
  let winW = $state(typeof window === 'undefined' ? 0 : window.innerWidth), winH = $state(typeof window === 'undefined' ? 0 : window.innerHeight);
  const wideDesk = $derived(winW >= 900 && winW >= winH);
  /** sekali saja di alun-alun: mau menerima ajakan berteman? (di HP bar alun-alun disembunyikan dulu supaya tidak tertutup) */
  const friendPrompt = $derived(G.view === 'alun' && H.live && !G.me.user.friend_prompt_at && !G.me.user.friend_requests);
  /** panel tamu di rumah sendiri tampil (di HP menempati bagian bawah layar) */
  /** tinggi bar tidur (HP): kartu tamu diletakkan di atasnya */
  let sleepH = $state(0);
  const guestBar = $derived(G.view === 'home' && !G.edit && !G.bath && !G.plan && !playingGame && !BG.card && (H.members.length > 0 || H.elsewhere.some((e) => !e.host)));
  /* ---------- Jepret (foto pemandangan): pil kamera di kolom kamera, kiri di bawah deret ruangan / kartu rumah teman ---------- */
  const visitCard = $derived(G.view === 'visit' && !!G.visit && !playingGame && !longBoard);
  let visitH = $state(0), roomH = $state(30);
  /** HP berlayar pendek (≤ 760 px): kartu rumah teman diringkas & naik, supaya ruangan tetap terlihat di antara kartu dan bar kunjungan */
  const compactVisit = $derived(!wideDesk && winH <= 760);
  const visitTop = $derived(compactVisit ? 92 : 118);
  /** tombol Jepret tampil di tempat tombol kamera tampil (rumah, rumah teman, alun-alun); tidak saat atur, mandi, mancing, mini-game & papan */
  /** HP: kartu "Terima gaji" tampil → kebutuhan, ruangan & event disembunyikan dulu supaya pet yang memegang amplop terlihat */
  const kerjaFocus = $derived(!wideDesk && G.view === 'home' && G.now > 0 && !G.edit && !G.plan && ((gajiWaiting() && !!G.me.kerja?.shift?.done) || !!KJ.result));
  const jpPill = $derived(!kerjaFocus && jepretOn() && !G.jepret && !JP.src && !G.immersive && !G.edit && !G.plan && !G.bath && !ALUN.fishing && !playingGame && !longBoard && !BG.watching
    && (G.view === 'home' || (G.view === 'visit' && !!G.visit) || G.view === 'alun') && !(friendPrompt && !wideDesk) && !(G.view === 'visit' && !wideDesk && !visitH));
  /** HP: 8 px di bawah deret ruangan/kamera (tinggi ±30 px) atau kartu rumah teman; desktop: di atas panel kamera (alun-alun: pojok sendiri) */
  const jpStyle = $derived(wideDesk
    ? `bottom:calc(var(--safe-b) + ${G.view === 'alun' ? 14 : 68}px)`
    : `top:calc(var(--safe-t) + ${G.view === 'visit' ? visitTop + visitH + 8 : 186 + (roomH || 30) + 8}px + var(--hud-x, 0px))`);
  /** kartu ajakan (FriendPrompt, Tonton, ...) turun di bawah tombol Jepret di HP */
  const promptTop = $derived(jpPill && !wideDesk ? `--prompt-top:calc(${G.view === 'visit' ? visitTop + visitH + 8 + 44 + 10 : 186 + (roomH || 30) + 8 + 44 + 10}px + var(--hud-x, 0px))` : '');
  /* ---------- Pet ngajak ke Alun-alun: hanya di rumah sendiri & saat tidak sibuk ---------- */
  const ajakQuiet = $derived(!!G.sheet || G.edit || !!G.plan || !!G.bath || G.feeding || !!G.feedDrag || !!G.jepret || !!JP.src || G.immersive || sleeping || kerjaCard
    || playingGame || longBoard || !!BG.card || !!BG.watching || H.members.length > 0 || !!G.confirm);
  // pulang dari alun-alun: tidak langsung diajak ke sana lagi (dicatat terus selama di alun-alun, juga bila halaman dimuat ulang)
  $effect(() => {
    if (G.view !== 'alun') return;
    ajakLeftAlun();
    const t = setInterval(ajakLeftAlun, 30_000);
    return () => { clearInterval(t); ajakLeftAlun(); };
  });
  // tautan /#jepret (tugas "Bagikan 1 foto" › Ke sana): buka setelah layar rumah / alun-alun siap
  $effect(() => { if (JP.want && jpPill) { JP.want = false; setTimeout(() => { if (!G.jepret && jepretOn()) openJepret(); }, 450); } });
  $effect(() => { if (G.jepret && !['home', 'visit', 'alun'].includes(G.view)) { G.jepret = null; JP.src = null; } });
  /** J: buka Jepret (desktop; di dalam mode Jepret, J/Esc menutup) */
  function onKey(e: KeyboardEvent) {
    // R di mode Atur: putar perabot yang dipilih
    if (G.edit && G.sel >= 0 && !G.sheet && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'r') {
      const t = e.target as HTMLElement | null;
      if (t?.closest?.('input, textarea, select, [contenteditable]')) return;
      e.preventDefault(); rotateSel(); return;
    }
    if (e.defaultPrevented || G.jepret || G.sheet || e.ctrlKey || e.metaKey || e.altKey || e.key.toLowerCase() !== 'j') return;
    const t = e.target as HTMLElement | null;
    if (t?.closest?.('input, textarea, select, [contenteditable]') || !jpPill) return;
    e.preventDefault();
    openJepret();
  }
  /** ikon Putar (panah melingkar) */
  const ROT_IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12a8 8 0 1 1-2.34-5.66" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M20 4v5h-5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const selRot = $derived(!!selItem && canRotate(selItem));
  const CAM_IC = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8.5h3.2L8.8 6h6.4l1.6 2.5H20V19H4z"/><circle cx="12" cy="13.3" r="3.6"/></svg>';
</script>

{#snippet camBtn()}
  <button class="cambtn" onclick={() => { sfx.tap(); G.cam = G.cam === 'room' ? 'house' : 'room'; }} aria-label={G.cam === 'room' ? (G.view === 'alun' ? 'Seluruh alun-alun' : 'Seluruh rumah') : 'Ikuti pet'} title={G.cam === 'room' ? 'Lihat semuanya' : 'Kembali mengikuti pet'}>
    {#if G.cam === 'room'}<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 12.5 12 9l4 3.5V16H8Z" fill="currentColor"/></svg><span>{G.view === 'alun' ? 'Seluruh alun-alun' : 'Seluruh rumah'}</span>
    {:else}<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg><span>Ikuti pet</span>{/if}
  </button>
{/snippet}


<svelte:window bind:innerWidth={winW} bind:innerHeight={winH} onkeydown={onKey} />
<div class="game" data-view={G.view} class:board={longBoard && !wideDesk} class:kfocus={kerjaFocus} style={promptTop}>
  <div class="scene">
    {#if G.view === 'home'}<Room mode="home" />
    {:else if G.view === 'visit' && G.visit}<Room mode="visit" />
    {:else if G.view === 'alun'}<Room mode="square" />
    {:else if G.view === 'map'}<MapScene />
    {:else if G.view === 'garden'}<Garden />
    {:else if G.view === 'karung'}<Karung />
    {:else if G.view === 'fishing'}<Fishing />
    {:else if G.view === 'panen'}<Panen />
    {:else if G.view === 'memori'}<Memori />
    {:else if G.view === 'shop'}<ShopScene />
    {:else if G.view === 'bakiak'}<Bakiak />
    {:else if G.view === 'gasing'}<Gasing />
    {:else if G.view === 'layangan'}<Layangan />
    {:else if G.view === 'pinang'}<Pinang />
    {:else if G.view === 'duel' && G.duel}<DuelLobby />
    {:else if G.view === 'kuis'}<Kuis />
    {/if}
  </div>
  <!-- lampu mati saat pet tidur -->
  <div class="night" class:on={sleeping && G.view === 'home'}></div>

  {#if !G.immersive && !G.jepret}<Hud />{/if}

  {#if G.view === 'home' && !G.edit && !G.plan && !G.jepret}
    {#if !G.bath}<div class="roombar" bind:offsetHeight={roomH}>
      <button class="roompill" onclick={() => { sfx.tap(); G.sheet = 'rooms'; }} aria-label="Ruangan: {room?.name ?? 'Kamar'}. Ketuk untuk melihat semua ruangan">
        {@html I.home}<b>{room?.name ?? 'Kamar'}</b>{#if (G.me.rooms?.length ?? 1) > 1}<span class="n">{G.me.rooms.length}</span>{/if}<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      {#if !wideDesk && ((G.me.rooms?.length ?? 1) > 1 || G.cam !== 'room')}{@render camBtn()}{/if}
    </div>{/if}
    <Needs />
    {#if event}
      <button class="event" style="--ev:{event.theme?.color ?? '#E0583F'}" bind:offsetHeight={evH} onclick={() => (G.sheet = 'event')} aria-label="{event.name}{kalDot ? '. Kotak Kalender Kado hari ini belum dibuka' : ''}">
        {event.name}{#if event.bonus?.coinMultiplier > 1}{' · '}koin ×{event.bonus.coinMultiplier}{/if}
        {#if kalDot}<i class="kdot" aria-hidden="true"></i>{/if}
      </button>
    {/if}
    {#if kadoPill}
      <button class="kadopill" class:noev={!event} style="--evh:{evH}px" onclick={() => { sfx.tap(); G.sheet = 'kado'; }} aria-label="Kado di bawah pohon: {kadoN} kado">
        <svg viewBox="-16 -20 32 34" aria-hidden="true"><rect x="-11" y="-5" width="22" height="18" rx="2" fill="#D64545" stroke="currentColor" stroke-width="2.4"/><rect x="-13" y="-10" width="26" height="7" rx="2" fill="#E8605A" stroke="currentColor" stroke-width="2.4"/><path d="M-2.5 -10h5v23h-5Z" fill="#F2C94C" stroke="currentColor" stroke-width="1.4"/><path d="M0 -10C-4 -17 -12 -16 -9 -11C-7 -9 -3 -10 0 -10C3 -10 7 -9 9 -11C12 -16 4 -17 0 -10Z" fill="#F2C94C" stroke="currentColor" stroke-width="1.8"/></svg>
        <span>Kado</span>{#if kadoN}<b>{kadoN}</b>{/if}
      </button>
    {/if}
    {#if kedaiPill}
      <button class="kadopill kedai" class:noev={!event} class:dua={kadoPill} style="--evh:{evH}px" onclick={openKedai} aria-label={kedaiTill > 0 ? `Kedai-ku: ${kedaiTill} koin menunggu di laci` : pesananBaru() ? 'Kedai-ku: ada pesanan warga' : 'Kedai-ku'}>
        {@html KEDAI_IC}<span>Kedai</span>{#if kedaiTill > 0}<b>{fmtK(kedaiTill)}</b>{:else if !kedaiSeen}<em>BARU</em>{/if}{#if kedaiSeen && pesananBaru()}<i class="titik" title="Ada pesanan warga"></i>{/if}
      </button>
    {/if}
    {#if !G.feeding && !G.bath && !sleeping && !kerjaCard && !BG.card && !(guestBar && !wideDesk) && !(longBoard && !wideDesk) && !G.ajak?.down}<QuestChip side={guestBar && wideDesk} />{/if}
    {#if sleeping}
      <div class="sleepbar" class:side={guestBar && wideDesk} bind:offsetHeight={sleepH}>
        <p><b>{G.me.pet.name} tidur…</b> Energi terisi pelan-pelan, bangun sendiri ±{wakeIn >= 60 ? `${Math.floor(wakeIn / 60)} j ${wakeIn % 60} mnt` : `${wakeIn} mnt`} lagi.</p>
        <button class="btn hot" disabled={G.busy} onclick={() => setSleep(false)}>{@html I.sleep} Nyalakan lampu & bangunkan</button>
      </div>
    {:else if G.bath}
      <div class="bathbar">
        <p>{G.bath.tool === 'sabun' ? `Gosok badan ${G.me.pet.name} dengan sabun sampai berbusa.` : `Sekarang bilas: ketuk ${G.me.pet.name} dengan gayung.`}</p>
        <div class="meter" aria-label="Busa {Math.round(G.bath.scrub * 100)}%"><i style="width:{G.bath.scrub * 100}%"></i></div>
        <div class="row">
          <button class="btn sm" class:on={G.bath.tool === 'sabun'} onclick={() => (G.bath!.tool = 'sabun')}>Sabun</button>
          <button class="btn sm" class:on={G.bath.tool === 'gayung'} disabled={G.bath.scrub < 0.35} onclick={() => (G.bath!.tool = 'gayung')}>Gayung</button>
          <button class="btn sm" onclick={() => (G.bath = null)}>Batal</button>
        </div>
      </div>
    {:else if kerjaCard}
      <KerjaHome side={guestBar && wideDesk} bind:height={kerjaH} />
    {:else}
      {#if G.feeding}<FoodTray side={guestBar && wideDesk} />{/if}
      <div class="acts" class:hide={(BG.card || longBoard) && !wideDesk}>
        {#each ACTS as a}
          {@const cd = G.now && cdLeft(a.k)}
          <button class="btn act" class:on={a.k === 'makan' && G.feeding} disabled={G.busy} onclick={() => act(a.k)}>
            {@html a.icon}<span>{a.label}</span>{#if cd > 0 && a.k !== 'makan'}<i class="cd">{fmtCd(cd)}</i>{/if}
          </button>
        {/each}
        <button class="btn act" onclick={startEdit}>{@html I.edit}<span>Atur</span></button>
      </div>
    {/if}
  {/if}

  {#if G.edit}
    <div class="editbar">
      {#if doorsShut.length}<p class="warn">{doorsShut.join(', ')} tidak bisa dimasuki: jalannya tertutup mebel di dekat pintu. Geser mebelnya sedikit supaya pet & tamu bisa lewat.</p>{/if}
      <p><b class="ename">Atur {room?.name ?? 'ruangan'}</b>{selItem ? `${selItem.name} dipilih. Ketuk lantai untuk memindah${selRot ? `, Putar${wideDesk ? ' (R)' : ''} untuk mengubah arah` : ''}.` : `Ketuk barang, lalu ketuk lantai untuk memindah. Tambah barang dari Tas.${(G.me.rooms?.length ?? 1) > 1 ? ' Ketuk ruangan lain untuk mengatur ruangan itu.' : ''}`}</p>
      <div class="row">
        {#if selRot}<button class="btn sm rotbtn" onclick={rotateSel} aria-label="Putar {selItem?.name}" title={wideDesk ? 'Putar (tombol R)' : undefined}>{@html ROT_IC} Putar</button>{/if}
        {#if selItem}<button class="btn sm" onclick={storeSel}>Simpan ke Tas</button>{/if}
        <button class="btn sm" onclick={() => { G.sheet = 'bag'; G.bagTab = 'furniture'; }}>{@html I.bag} Tas</button>
        <button class="btn sm" onclick={cancelEdit}>Batal</button>
        <button class="btn sm hot" disabled={G.busy} onclick={saveEdit}>Selesai</button>
      </div>
    </div>
  {/if}

  {#if G.view === 'home' && G.plan}
    {@const sel = G.plan.sel ? (G.me.rooms ?? []).find((r: any) => r.id === G.plan?.sel) : null}
    {@const issue = planIssue()}
    <div class="editbar planbar">
      <p><b class="ename">Atur denah</b>{sel ? `${sel.name} dipilih. Geser ruangannya dengan jari, atau pakai tombol panah.` : 'Ketuk ruangan untuk memilih, lalu geser ke tempat baru. Pintu muncul sendiri di dinding yang menempel.'}</p>
      {#if issue === 'apart'}<p class="warn">Ruangan bergaris merah belum menempel ke ruangan lain, jadi belum ada pintunya. Tempelkan dulu supaya bisa disimpan.</p>
      {:else if issue === 'overlap'}<p class="warn">Ada ruangan yang bertumpuk (mungkin ruangan baru). Geser salah satunya, atau tekan Susun otomatis.</p>
      {:else if issue}<p class="warn">Letak ruangan terlalu jauh. Tekan Susun otomatis untuk merapikan.</p>{/if}
      <div class="pick" role="radiogroup" aria-label="Pilih ruangan">
        {#each G.me.rooms ?? [] as r (r.id)}<button class="chip" role="radio" aria-checked={G.plan.sel === r.id} class:on={G.plan.sel === r.id} onclick={() => { sfx.tap(); G.plan!.sel = r.id; }}>{r.name}</button>{/each}
      </div>
      <p class="sr" aria-live="polite">{planSay}</p>
      {#if sel}
        <div class="arrows" role="group" aria-label="Geser {sel.name}">
          {#each ARROWS as a}<button class="btn sm arrow" aria-label={a.label} onclick={() => nudge(a.dx, a.dy)}><svg viewBox="0 0 24 24" aria-hidden="true" style="transform:rotate({a.rot}deg)"><path d="M12 19V5M6 11l6-6 6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg></button>{/each}
        </div>
      {/if}
      <div class="row">
        <button class="btn sm" disabled={G.busy || G.plan.auto} onclick={() => { sfx.tap(); autoPlan(); }}>Susun otomatis</button>
        <button class="btn sm" onclick={() => { sfx.tap(); cancelPlan(); }}>Batal</button>
        <button class="btn sm hot" disabled={G.busy || !!issue || (JSON.stringify(G.plan.pos) === G.plan.start && !G.plan.auto)} onclick={savePlan}>Simpan</button>
      </div>
    </div>
  {/if}

  <!-- HP: nampan makanan terbuka → kartu tamu disembunyikan sementara (seperti saat mandi); pet tidur → kartu naik di atas bar tidur -->
  {#if guestBar && !G.jepret && !(G.feeding && !wideDesk)}<HouseBar mode="home" lift={sleeping && !wideDesk && sleepH ? 86 + sleepH + 8 : kerjaCard && !wideDesk && kerjaH ? 86 + kerjaH + 8 : 0} />{/if}
  <!-- HP kecil: menu perabot teman tidak muat → bar kunjungan disembunyikan sementara selama menu terbuka -->
  {#if G.view === 'visit' && G.visit && G.visit.together?.on !== false && !playingGame && !BG.card && !G.jepret && !G.fasMenu}<HouseBar mode="visit" />{/if}
  {#if (G.view === 'home' || G.view === 'visit') && !G.jepret}<CoopPanel /><PhotoPreview />{/if}
  {#if wideDesk && (G.view === 'home' || (G.view === 'visit' && G.visit)) && !G.edit && !G.plan && !G.bath && !playingGame && !G.immersive && !G.jepret}<CamPanel />{/if}
  {#if G.view === 'alun'}
    {#if !ALUN.fishing && !G.jepret}<div class="roombar" bind:offsetHeight={roomH}>{@render camBtn()}</div>{/if}
    {#if !playingGame && !BG.card && !(friendPrompt && !wideDesk) && !ALUN.fishing && !(lombaCardOpen() && !wideDesk) && !G.jepret}<SquareBar />{/if}{#if !G.jepret}<PhotoPreview />{/if}
    <!-- mancing di dermaga Kolam Pemancingan Bareng & papan/hasil Lomba Mancing -->
    {#if ALUN.fishing}<AlunFishing />{/if}
    {#if !G.jepret}<LombaCard />{/if}
    {#if !G.jepret && !ALUN.fishing}<HitungMundur />{/if}
  {/if}
  {#if !G.jepret}<FriendAskCard />{/if}
  {#if (G.view === 'home' || G.view === 'visit' || G.view === 'alun') && H.live}<BarengLayer />{/if}
  {#if (G.view === 'home' || G.view === 'visit' || G.view === 'alun') && !G.jepret}<PersonCard mode={G.view} />{/if}
  {#if friendPrompt && !G.jepret}<FriendPrompt />{/if}

  {#if visitCard && !G.jepret}
    <!-- HP pendek (compact): judul satu baris, tombol satu baris berlabel pendek (label panjang tetap untuk pembaca layar) -->
    <div class="visit" class:compact={compactVisit} bind:offsetHeight={visitH}>
      <div class="whorow">
        <div class="who"><b>Rumah {G.visit.owner.display_name}</b>{#if G.visit.pet}<span>{G.visit.pet.name} · Lv {G.visit.pet.level}{#if G.visit.guestbook?.[0] && !compactVisit}{' · '}terakhir mampir: {G.visit.guestbook[0].name}{/if}</span>{/if}</div>
        {#if !wideDesk && (visitRooms.length > 1 || G.cam !== 'room')}{@render camBtn()}{/if}
      </div>
      {#if G.visit.work && G.now > 0 && G.visit.work.until > serverNow() && !H.members.some((m) => m.host)}
        <!-- pet tuan rumah sedang kerja sambilan: catatan di pintu -->
        <p class="doornote" role="status"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h14v18l-7-4-7 4Z" fill="#FFF6D8" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><circle cx="12" cy="7.5" r="2.2" fill="#E0583F" stroke="currentColor" stroke-width="1.4"/></svg><span><b>{G.visit.pet?.name} sedang {G.visit.work.doing}</b> di {G.visit.work.place} · pulang {jamPulang(G.visit.work.until - G.offset)}</span></p>
      {/if}
      <div class="row">
        {#if compactVisit}
          <button class="btn sm {G.visit.claimed ? '' : 'hot'}" disabled={G.visit.claimed || G.busy} onclick={claimVisit} aria-label={G.visit.claimed ? 'Hadiah kunjungan sudah diambil' : `Ambil ${settings().social?.visitCoins ?? 20} koin hadiah kunjungan`}>{G.visit.claimed ? '✓ Diambil' : `+${settings().social?.visitCoins ?? 20} koin`}</button>
          <button class="btn sm" class:on={G.visit.likes?.liked} disabled={G.busy} onclick={likeHouse} aria-label={G.visit.likes?.liked ? 'Rumah ini sudah kamu sukai' : 'Suka rumah ini'}>♥{G.visit.likes?.count ? ` ${G.visit.likes.count}` : ' Suka'}</button>
          <button class="btn sm ic" onclick={() => { G.sheet = 'gift'; G.sheetArg = { to: G.visit.owner.id, name: G.visit.owner.display_name }; }} aria-label="Kirim hadiah" title="Kirim hadiah">{@html I.gift}</button>
          {#if kadoOpenNow}<button class="btn sm ic kado" class:on={G.visit.kado?.placed >= (G.visit.kado?.perPair ?? 1)} onclick={taruhKado} aria-label={G.visit.kado?.placed >= (G.visit.kado?.perPair ?? 1) ? 'Kado sudah ditaruh' : 'Taruh kado di bawah pohon'} title="Taruh kado">{@html KADO_IC}</button>{/if}
          {#if jajanBtn}<button class="btn sm ic jajan" onclick={() => { sfx.tap(); G.sheet = 'jajan'; }} aria-label="Jajan di kedai {G.visit.owner.display_name}" title="Jajan">{@html KEDAI_IC}</button>{/if}
          <button class="btn sm" onclick={() => { G.view = 'home'; G.visit = null; }}>Pulang</button>
        {:else}
          <button class="btn sm {G.visit.claimed ? '' : 'hot'}" disabled={G.visit.claimed || G.busy} onclick={claimVisit}>{G.visit.claimed ? 'Hadiah sudah diambil' : `Ambil +${settings().social?.visitCoins ?? 20} koin`}</button>
          <button class="btn sm" class:on={G.visit.likes?.liked} disabled={G.busy} onclick={likeHouse} aria-label="Suka rumah ini">♥ {G.visit.likes?.liked ? 'Disukai' : 'Suka'}{G.visit.likes?.count ? ` · ${G.visit.likes.count}` : ''}</button>
          <button class="btn sm" onclick={() => { G.sheet = 'gift'; G.sheetArg = { to: G.visit.owner.id, name: G.visit.owner.display_name }; }}>{@html I.gift} Hadiah</button>
          {#if kadoOpenNow}<button class="btn sm kado" class:on={G.visit.kado?.placed >= (G.visit.kado?.perPair ?? 1)} onclick={taruhKado}>{@html KADO_IC} {G.visit.kado?.placed >= (G.visit.kado?.perPair ?? 1) ? 'Kado ✓' : 'Taruh kado'}</button>{/if}
          {#if jajanBtn}<button class="btn sm jajan" onclick={() => { sfx.tap(); G.sheet = 'jajan'; }}>{@html KEDAI_IC} Jajan</button>{/if}
          <button class="btn sm" onclick={() => { G.view = 'home'; G.visit = null; }}>Pulang</button>
        {/if}
      </div>
    </div>
  {/if}

  {#if !G.jepret}<PushPrompt />{/if}
  {#if jpPill}
    <button class="jbtn" class:desk={wideDesk} style={jpStyle} onclick={openJepret} aria-label="Jepret: foto pemandangan" title={wideDesk ? 'Jepret: foto pemandangan (tombol J)' : undefined}>
      <span class="ic">{@html CAM_IC}</span>Jepret{#if wideDesk}<kbd>J</kbd>{/if}{#if !JP.seen}<em>BARU</em>{/if}
    </button>
  {/if}
  {#if G.view === 'home' && (ajakOn() || kerjaOn())}<AjakAlun quiet={ajakQuiet} />{/if}
  {#if G.jepret === 'frame'}<JepretMode wide={wideDesk} />{/if}
  {#if JP.src}<SharePreview wide={wideDesk} />{/if}
  {#key JP.flash}{#if JP.flash}<div class="jflash" aria-hidden="true"></div>{/if}{/key}
  {#if !G.online}<div class="offline">Kamu sedang offline. Beberapa aksi butuh internet.</div>{/if}

  {#if !G.immersive && !G.edit && !G.plan && !G.jepret}<Dock />{/if}

  {#if G.sheet === 'rooms'}<Rooms />
  {:else if G.sheet === 'bag' || G.sheet === 'feed'}<Bag />
  {:else if G.sheet === 'friends'}<Friends />
  {:else if G.sheet === 'pearls'}<Pearls />
  {:else if G.sheet === 'settings'}<Settings />
  {:else if G.sheet === 'daily'}<Daily />
  {:else if G.sheet === 'news'}<News />
  {:else if G.sheet === 'collection'}<Collection />
  {:else if G.sheet === 'seed'}<SeedPicker />
  {:else if G.sheet === 'kebun'}<GardenExpand />
  {:else if G.sheet === 'gift'}<Picker />
  {:else if G.sheet === 'notifs'}<Notifs />
  {:else if G.sheet === 'quests'}<Quests />
  {:else if G.sheet === 'wardrobe'}<Wardrobe />
  {:else if G.sheet === 'games'}<Games />
  {:else if G.sheet === 'duels'}<Duels />
  {:else if G.sheet === 'save'}<SaveProgress />
  {:else if G.sheet === 'event'}<EventPanel />
  {:else if G.sheet === 'whatsnew'}<WhatsNew />
  {:else if G.sheet === 'kerja'}<KerjaPanel />
  {:else if G.sheet === 'sahabat'}<SahabatPanel />
  {:else if G.sheet === 'kado'}<KadoPanel />
  {:else if G.sheet === 'kedai'}<KedaiPanel />
  {:else if G.sheet === 'jajan'}<JajanPanel />
  {/if}
</div>

<style>
  /* latar: motif kawung, daun, melati & titik tipis (satu SVG kecil diulang, ringan) di atas gradasi + cahaya lembut di tengah */
  .game { position: fixed; inset: 0; overflow: hidden; background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='160' height='160' viewBox='0 0 160 160'%3E %3Cg fill='none' stroke='%23FFFFFF' stroke-opacity='.5' stroke-width='2'%3E %3Cg transform='translate(40 40)'%3E%3Cellipse cx='0' cy='-11' rx='6' ry='10'/%3E%3Cellipse cx='0' cy='11' rx='6' ry='10'/%3E%3Cellipse cx='-11' cy='0' rx='10' ry='6'/%3E%3Cellipse cx='11' cy='0' rx='10' ry='6'/%3E%3Ccircle r='2.2' fill='%23FFFFFF' fill-opacity='.5' stroke='none'/%3E%3C/g%3E %3Cg transform='translate(120 120)'%3E%3Cellipse cx='0' cy='-11' rx='6' ry='10'/%3E%3Cellipse cx='0' cy='11' rx='6' ry='10'/%3E%3Cellipse cx='-11' cy='0' rx='10' ry='6'/%3E%3Cellipse cx='11' cy='0' rx='10' ry='6'/%3E%3Ccircle r='2.2' fill='%23FFFFFF' fill-opacity='.5' stroke='none'/%3E%3C/g%3E %3C/g%3E %3Cg fill='%238FBFAD' fill-opacity='.42'%3E %3Cpath d='M118 30c10-12 26-12 30-8-4 4-6 20-22 22-6 0-9-6-8-14z'/%3E%3Cpath d='M38 112c-12-6-16-20-12-26 4 4 20 4 22 18 1 6-4 10-10 8z'/%3E %3C/g%3E %3Cg fill='%23FFFFFF' fill-opacity='.55'%3E %3Cg transform='translate(82 76)'%3E%3Ccircle cx='0' cy='-5' r='3.4'/%3E%3Ccircle cx='4.8' cy='-1.5' r='3.4'/%3E%3Ccircle cx='3' cy='4' r='3.4'/%3E%3Ccircle cx='-3' cy='4' r='3.4'/%3E%3Ccircle cx='-4.8' cy='-1.5' r='3.4'/%3E%3Ccircle r='2' fill='%23F2C94C' fill-opacity='.55'/%3E%3C/g%3E %3Ccircle cx='14' cy='72' r='2'/%3E%3Ccircle cx='150' cy='78' r='2.4'/%3E%3Ccircle cx='70' cy='146' r='2'/%3E%3Ccircle cx='96' cy='14' r='1.8'/%3E%3Ccircle cx='58' cy='96' r='1.5'/%3E%3Ccircle cx='138' cy='150' r='1.6'/%3E %3Cpath d='M150 14l1.6 4 4 1.6-4 1.6-1.6 4-1.6-4-4-1.6 4-1.6z'/%3E%3Cpath d='M12 148l1.3 3.2 3.2 1.3-3.2 1.3-1.3 3.2-1.3-3.2-3.2-1.3 3.2-1.3z'/%3E %3C/g%3E%3C/svg%3E") 0 0 / 160px 160px repeat, radial-gradient(ellipse 70% 45% at 50% 55%, rgba(255,255,255,.35), rgba(255,255,255,0) 70%), linear-gradient(180deg, var(--bg1), var(--bg2)); }
  .game[data-view='map'] { background: #A9D18A; }
  /* kartu ajakan / tombol Tonton: di bawah bar atas; saat berkunjung di bawah kartu rumah teman (HP) */
  .game { --prompt-top: calc(226px + var(--hud-x, 0px)); }
  .game[data-view='visit'] { --prompt-top: calc(276px + var(--hud-x, 0px)); }
  @media (min-width: 900px) and (min-aspect-ratio: 1/1) { .game, .game[data-view='visit'] { --prompt-top: 214px; } }
  .scene { position: absolute; inset: 0; }
  .night { position: absolute; inset: 0; background: #1B2340; opacity: 0; pointer-events: none; transition: opacity .5s; z-index: 2; }
  .night.on { opacity: .5; }
  .acts { position: absolute; z-index: 6; left: 50%; transform: translateX(-50%); bottom: calc(var(--safe-b) + 86px); display: flex; gap: 6px; }
  .acts.hide { display: none; }
  /* HP: papan Catur / Ludo mengisi ruang antara HUD & dok, isi atas (kebutuhan, ruangan, event) disembunyikan dulu */
  .game.board :global(.needs), .game.board .roombar, .game.board .event { display: none; }
  .game.kfocus :global(.needs), .game.kfocus .roombar, .game.kfocus .event { display: none; }
  .act { position: relative; flex-direction: column; gap: 0; width: 62px; min-height: 56px; padding: 4px 2px; font-size: 13px; }
  .act :global(svg) { width: 22px; height: 22px; }
  .roombar { position: absolute; z-index: 6; top: calc(var(--safe-t) + 186px + var(--hud-x, 0px)); left: max(10px, var(--safe-l)); display: flex; align-items: center; gap: 6px; max-width: calc(100vw - 20px); }
  .cambtn { flex: none; display: inline-flex; align-items: center; gap: 4px; background: var(--paper); border: 2.5px solid var(--ink); border-radius: 999px; box-shadow: 0 2px 0 var(--ink); padding: 3px 9px 3px 6px; font-weight: 800; font-size: 13px; color: var(--ink); cursor: pointer; white-space: nowrap; }
  .cambtn :global(svg) { width: 18px; height: 18px; flex: none; }
  .whorow { display: flex; justify-content: space-between; align-items: flex-start; gap: 8px; }
  .ename { display: block; font-size: 15.5px; }
  .roompill { display: inline-flex; align-items: center; gap: 5px; max-width: 46vw; background: var(--paper); border: 2.5px solid var(--ink); border-radius: 999px; box-shadow: 0 2px 0 var(--ink); padding: 3px 8px 3px 6px; font-weight: 800; font-size: 14px; cursor: pointer; }
  .roompill b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .roompill :global(svg) { width: 18px; height: 18px; flex: none; }
  .roompill .n { flex: none; min-width: 18px; height: 18px; border-radius: 9px; background: var(--ok); color: #fff; font-size: 11.5px; display: grid; place-items: center; padding: 0 4px; }
  .cd { position: absolute; top: -9px; right: -6px; background: var(--ink); color: var(--paper); font-style: normal; font-size: 11px; border-radius: 8px; padding: 0 5px; }
  .kdot { position: absolute; top: -5px; right: -5px; width: 13px; height: 13px; border-radius: 50%; background: #D64545; border: 2px solid var(--ink); }
  .kadopill { position: absolute; z-index: 6; top: calc(var(--safe-t) + 192px + var(--evh, 26px) + var(--hud-x, 0px)); right: max(10px, var(--safe-r)); display: inline-flex; align-items: center; gap: 4px; background: #23365F; color: #FFFDF7; border: 2.5px solid var(--ink); border-radius: 16px; padding: 2px 10px 2px 6px; font-weight: 800; font-size: 13.5px; box-shadow: 0 2px 0 var(--ink); cursor: pointer; }
  .kadopill.noev { top: calc(var(--safe-t) + 186px + var(--hud-x, 0px)); }
  .kadopill svg { width: 22px; height: 22px; color: var(--ink); }
  .kadopill b { min-width: 20px; height: 20px; border-radius: 10px; background: #F2C94C; color: var(--ink); display: grid; place-items: center; font-size: 12.5px; padding: 0 4px; }
  .game.board .kadopill, .game.kfocus .kadopill { display: none; }
  /* Kedai-ku: pil krem di bawah pil event / kado */
  .kadopill.kedai { background: #FFF4D6; color: var(--ink); }
  .kadopill.kedai.dua { top: calc(var(--safe-t) + 192px + var(--evh, 26px) + 36px + var(--hud-x, 0px)); }
  .kadopill.kedai.dua.noev { top: calc(var(--safe-t) + 186px + 36px + var(--hud-x, 0px)); }
  .kadopill.kedai :global(svg) { width: 22px; height: 22px; color: var(--ink); flex: none; }
  .kadopill.kedai .titik { position: absolute; top: -4px; right: -3px; width: 13px; height: 13px; border-radius: 50%; background: #E0583F; border: 2px solid var(--ink); }
  .kadopill.kedai em { font-style: normal; background: #E0583F; color: #FFFDF7; font-size: 10.5px; font-weight: 800; border: 2px solid var(--ink); border-radius: 999px; padding: 0 6px; line-height: 1.35; }
  .btn.jajan :global(svg) { width: 18px; height: 18px; }
  .event { position: absolute; z-index: 6; top: calc(var(--safe-t) + 186px + var(--hud-x, 0px)); right: max(10px, var(--safe-r)); max-width: calc(52vw - 30px); background: var(--ev); color: #fff; border: 2.5px solid var(--ink); border-radius: 16px; padding: 3px 12px; font-weight: 800; font-size: 13.5px; line-height: 1.2; text-align: center; box-shadow: 0 2px 0 var(--ink); cursor: pointer; overflow-wrap: break-word; }
  .sleepbar, .bathbar { position: absolute; z-index: 15; left: 50%; transform: translateX(-50%); bottom: calc(var(--safe-b) + 86px); width: min(520px, calc(100vw - 20px)); background: var(--paper); border: 2.5px solid var(--ink); border-radius: 18px; box-shadow: 0 4px 0 var(--ink); padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; animation: pop .2s ease-out; }
  .sleepbar p, .bathbar p { margin: 0; font-weight: 700; font-size: 14.5px; }
  .meter { height: 12px; border: 2px solid var(--ink); border-radius: 8px; background: var(--track); overflow: hidden; }
  .meter i { display: block; height: 100%; background: #9FD3EC; transition: width .15s; }
  .editbar, .visit { position: absolute; z-index: 15; left: 50%; transform: translateX(-50%); bottom: calc(var(--safe-b) + 12px); width: min(560px, calc(100vw - 20px)); background: var(--paper); border: 2.5px solid var(--ink); border-radius: 18px; box-shadow: 0 4px 0 var(--ink); padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
  .visit { top: calc(var(--safe-t) + 118px + var(--hud-x, 0px)); bottom: auto; flex-direction: column; }
  /* HP pendek: kartu ringkas (±80 px, sebelumnya ±150 px) tepat di bawah HUD */
  .visit.compact { top: calc(var(--safe-t) + 92px + var(--hud-x, 0px)); padding: 7px 10px; gap: 6px; }
  .visit.compact .whorow { align-items: center; }
  .visit.compact .who { flex: 1 1 auto; flex-direction: row; align-items: baseline; gap: 8px; min-width: 0; }
  .visit.compact .who b { font-size: 16px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 1 auto; min-width: 0; }
  .visit.compact .who span { font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 0 2 auto; min-width: 0; }
  .visit.compact .row { flex-wrap: nowrap; justify-content: stretch; }
  .visit.compact .row .btn { flex: 1 1 auto; min-height: 36px; padding: 3px 8px; white-space: nowrap; }
  .visit.compact .row .btn.ic { flex: 0 0 auto; padding: 3px 10px; }
  .visit.compact .row .btn.ic :global(svg) { width: 18px; height: 18px; }
  .visit.compact :global(.cambtn span) { display: none; }
  .editbar p { margin: 0; font-weight: 700; font-size: 14.5px; }
  .doornote { margin: 0; display: flex; align-items: center; gap: 6px; background: #FFF6D8; border: 2px dashed #C9A15E; border-radius: 10px; padding: 3px 8px; font-weight: 600; font-size: 13.5px; line-height: 1.25; }
  .doornote svg { width: 20px; height: 20px; flex: none; }
  .visit.compact .doornote span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; }
  .planbar .warn, .editbar .warn { color: #A93A27; font-size: 13.5px; }
  .rotbtn { display: inline-flex; align-items: center; gap: 4px; }
  .rotbtn :global(svg) { width: 18px; height: 18px; }
  .pick { display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px; scrollbar-width: thin; }
  .pick .chip { flex: none; border: 2px solid var(--ink); border-radius: 999px; background: var(--card); font-weight: 800; font-size: 13.5px; padding: 3px 10px; cursor: pointer; }
  .pick .chip.on { background: #FFE8A3; box-shadow: 0 2px 0 var(--ink); }
  .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap; }
  .arrows { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; }
  .arrow { min-height: 44px; }
  .arrow :global(svg) { width: 24px; height: 24px; }
  .row { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }
  .who { display: flex; flex-direction: column; }
  .who b { font-size: 18px; } .who span { font-size: 13.5px; color: var(--muted); font-weight: 600; }
  /* tombol Jepret: pil kamera 44 px (baru), di kolom kamera kiri */
  .jbtn { position: absolute; z-index: 6; left: max(10px, var(--safe-l)); display: inline-flex; align-items: center; gap: 7px; height: 44px; padding: 0 14px 0 6px; background: var(--paper); border: 2.5px solid var(--ink); border-radius: 999px; box-shadow: 0 3px 0 var(--ink); font: 800 15px/1 var(--font); color: var(--ink); cursor: pointer; white-space: nowrap; }
  .jbtn.desk { left: max(14px, var(--safe-l)); }
  .jbtn:active { transform: translateY(2px); box-shadow: 0 1px 0 var(--ink); }
  .jbtn .ic { width: 31px; height: 31px; border-radius: 50%; background: var(--coin); border: 2px solid var(--ink); display: grid; place-items: center; flex: none; }
  .jbtn .ic :global(svg) { width: 18px; height: 18px; }
  .jbtn em { position: absolute; top: -10px; right: -10px; font-style: normal; background: #E0583F; color: #FFFDF7; font-size: 10.5px; font-weight: 800; border: 2px solid var(--ink); border-radius: 999px; padding: 0 6px; line-height: 1.35; }
  .jbtn kbd { font: 800 11.5px var(--font); border: 1.5px solid var(--ink); border-radius: 6px; padding: 0 5px; background: var(--soft); margin-left: 2px; }
  .jflash { position: fixed; inset: 0; z-index: 60; background: #FFFDF7; pointer-events: none; animation: jflash .34s ease-out forwards; }
  @keyframes jflash { 0% { opacity: .95; } 100% { opacity: 0; } }
  @keyframes jfade { 0% { opacity: .5; } 100% { opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .jflash { animation: jfade .5s ease-out forwards; } }
  /* Pengaturan › Kurangi animasi (pilihan di game) */
  :global(:root.reduce-motion) .jflash { animation: jfade .5s ease-out forwards; }
  .offline { position: absolute; z-index: 30; top: calc(var(--safe-t) + 4px); left: 50%; transform: translateX(-50%); background: #A93A27; color: #fff; font-weight: 700; font-size: 13px; border-radius: 10px; padding: 3px 10px; white-space: nowrap; }
  /* layar sempit: tombol kamera cukup ikon supaya tidak menabrak label event */
  @media (max-width: 480px) {
    .roombar .cambtn span { display: none; }
    .roombar .cambtn { padding: 4px 6px; }
    .roompill { max-width: 38vw; }
  }
  /* HP kecil (lebar 320–360 px): lima tombol aksi tetap muat dalam layar */
  @media (max-width: 359px) {
    .acts { gap: 4px; }
    .act { width: 56px; font-size: 12px; }
  }
  @media (min-width: 900px) and (min-aspect-ratio: 1/1) {
    .acts { left: auto; right: max(14px, var(--safe-r)); transform: none; bottom: calc(var(--safe-b) + 96px); flex-direction: column; }
    /* panel tamu di kanan bawah: bar tidur di kirinya (tidak saling menutupi) */
    .sleepbar.side { left: auto; right: calc(max(150px, var(--safe-r)) + 348px); transform: none; width: min(520px, calc(100vw - 660px)); }
    .act { flex-direction: row; width: auto; min-width: 116px; justify-content: flex-start; gap: 8px; padding: 6px 12px; font-size: 15px; min-height: 46px; }
    .event { top: calc(var(--safe-t) + 14px); right: auto; left: 50%; transform: translateX(-50%); max-width: 46vw; }
    .kadopill, .kadopill.noev { top: calc(var(--safe-t) + 14px); right: auto; left: calc(50% + min(23vw, 230px) + 10px); }
    .kadopill.kedai, .kadopill.kedai.noev, .kadopill.kedai.dua, .kadopill.kedai.dua.noev { top: calc(var(--safe-t) + 52px); left: calc(50% + min(23vw, 230px) + 10px); }
    .roombar { top: calc(var(--safe-t) + 52px); left: 50%; transform: translateX(-50%); max-width: 46vw; }
    .roompill { max-width: 30vw; }
    .visit { top: calc(var(--safe-t) + 84px); }
  }
</style>
