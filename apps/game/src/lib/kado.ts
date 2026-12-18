// Kado di Bawah Pohon (Natal): dipakai tombol "Taruh kado" saat berkunjung & ketukan pohon kado di rumah.
import { kadoWindow } from '@kb/shared';
import { G, fx, toast, settings, serverNow } from './game.svelte';

const win = () => kadoWindow(settings().kado, serverNow());
/** boleh menaruh kado sekarang? (jendela dari pengaturan, dicek lagi oleh server) */
export const kadoPlaceNow = () => G.now > 0 && win().canPlace && settings().features?.gifts !== false;
/** kado sudah boleh dibuka? */
export const kadoOpenNow = () => G.now > 0 && win().canOpen;

/** saat berkunjung: pilih kado untuk tuan rumah (satu per teman per musim) */
export function taruhKado() {
  const v = G.visit;
  if (!v?.owner) return;
  if (v.kado && v.kado.placed >= v.kado.perPair) { toast(`Kado untuk ${v.owner.display_name} sudah ada di bawah pohonnya.`); return; }
  G.sheet = 'gift';
  G.sheetArg = { to: v.owner.id, name: v.owner.display_name, kado: true, done: (r: any) => { if (G.visit?.owner?.id === v.owner.id) G.visit.kado = { ...(G.visit.kado ?? {}), placed: r.placed, perPair: r.perPair, under: (G.visit.kado?.under ?? 0) + 1 }; fx('sparkle'); } };
}
