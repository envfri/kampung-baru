// Gambar paket konten 33 "Pesanan Warga": ikon enam resep rahasia para penjaga toko.
// Orisinal: garis INK, isian datar, segaya dengan masakan Dapur (art-dapur.ts). Ikon 64×52 (kartu resep, Tas, baki makan):
// tiap resep punya wadah & warna sendiri supaya tetap terbaca di 44–64 px dan tidak tertukar dengan masakan Dapur
// (dua minuman = cawan bulat bertatakan & gelas jus berkaki; dua nasi = kendil tanah liat & bungkus kertas cokelat).
import { INK, shade, registerArt, type IconDef } from './art';

/** kunci ikon yang harus tersedia (didaftarkan lewat registerArt, kinds: ['food']) */
export const WARGA_ICON_KEYS = ['wgserabikinca', 'wgnasiliwet', 'wgpudingstroberi', 'wgesmutiara', 'wgjussehat', 'wgnasibungkus'] as const;

/* ------------------------------------------------------------------ */
/* Bantuan ikon (64×52)                                                 */
/* ------------------------------------------------------------------ */

const f1 = (v: number) => Math.round(v * 10) / 10;
const ink = (w = 2.2) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const LEAF = '#3FA06A';
const CHILI = '#E0452F';
/** garis bertepi tinta (gagang sendok, cabai rawit, karet gelang) */
const batang = (d: string, col: string, w = 2.6) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${f1(w + 2)}" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
/** gumpalan berlekuk (nasi, sambal, ayam goreng): n tonjolan di sekeliling elips */
function gumpal(cx: number, cy: number, rx: number, ry: number, n = 9, ph = 0, amp = 0.16) {
  let d = '';
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2 + ph, m = a - Math.PI / n, k = 1 + amp * Math.sin(i * 2.4 + ph * 3);
    const px = cx + Math.cos(a) * rx * (1 - amp * 0.6), py = cy + Math.sin(a) * ry * (1 - amp * 0.6);
    d += i ? `Q${f1(cx + Math.cos(m) * rx * (1 + amp) * k)} ${f1(cy + Math.sin(m) * ry * (1 + amp) * k)} ${f1(px)} ${f1(py)}` : `M${f1(px)} ${f1(py)}`;
  }
  return d + 'Z';
}
/** bintik-bintik kecil sewarna (biji cabai, remah, butir tempe) */
const bintik = (pts: number[][], col: string, r = 1.2) => `<g fill="${col}">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`;
/** kuntum melati: n kelopak putih mengelilingi putik kuning */
const melati = (x: number, y: number, n: number, jarak: number, rx: number, ry: number, sw = 1.5) =>
  Array.from({ length: n }, (_, i) => `<ellipse cx="${x}" cy="${f1(y - jarak)}" rx="${rx}" ry="${ry}" transform="rotate(${f1((i * 360) / n)} ${x} ${y})" fill="#FFFDF7" stroke="${INK}" stroke-width="${sw}"/>`).join('') +
  `<circle cx="${x}" cy="${y}" r="${f1(rx * 0.82)}" fill="#F2C94C" stroke="${INK}" stroke-width="${f1(sw * 0.75)}"/>`;

/* ------------------------------------------------------------------ */
/* Enam resep rahasia                                                   */
/* ------------------------------------------------------------------ */

const RESEP: Record<string, IconDef> = {
  wgserabikinca: {
    label: 'Serabi jagung kuah kinca', kinds: ['food'], colors: { main: '#FAE8BC', accent: '#9A5A2B' },
    draw: (c) => {
      // mangkuk enamel ceper bergaris biru, kuah kinca menggenang, dua serabi tebal bertabur pipilan jagung
      const jagung = (x: number, y: number, r: number, k = 1) => `<ellipse cx="${f1(x)}" cy="${f1(y)}" rx="${f1(2.4 * k)}" ry="${f1(1.9 * k)}" transform="rotate(${r} ${f1(x)} ${f1(y)})" fill="#F7CB3A" stroke="${INK}" stroke-width="1.1"/><circle cx="${f1(x - 0.7)}" cy="${f1(y - 0.6)}" r=".6" fill="#FFF3B8"/>`;
      const serabi = (x: number, y: number, biji: number[][]) => {
        const rx = 11.4, ry = 6.3, t = 4.6;
        // pinggir keemasan (bekas wajan tanah liat)
        let s = `<path d="M${f1(x - rx)} ${y}V${f1(y + t)}A${rx} ${ry} 0 0 0 ${f1(x + rx)} ${f1(y + t)}V${y}Z" fill="#E3B265" ${ink(2.1)}/>`;
        s += `<path d="M${f1(x - rx + 2.4)} ${f1(y + 5.2)}q1.2 2.2 3.4 3M${f1(x + rx - 2.4)} ${f1(y + 5.2)}q-1.2 2.2 -3.4 3" fill="none" stroke="#B97F3B" stroke-width="1.2" stroke-linecap="round"/>`;
        s += `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c.main}" ${ink(2.1)}/>`;
        s += `<ellipse cx="${x}" cy="${f1(y - 0.3)}" rx="${f1(rx - 2.8)}" ry="${f1(ry - 1.8)}" fill="${shade(c.main, 0.62)}"/>`;
        return s + biji.map(([dx, dy, r]) => jagung(x + dx, y + dy, r)).join('');
      };
      let o = `<path d="M2.5 30.5Q3.6 42.6 16 47Q32 51 48 47Q60.4 42.6 61.5 30.5Z" fill="#ECE7DA" ${ink(2.4)}/>`;
      o += `<ellipse cx="32" cy="30.5" rx="29.5" ry="13.6" fill="#FFFDF7" ${ink(2.3)}/>`;
      o += `<ellipse cx="32" cy="30.7" rx="26.7" ry="11.7" fill="none" stroke="#3F6FB5" stroke-width="1.6"/>`;
      o += `<ellipse cx="32" cy="31.4" rx="23.8" ry="10" fill="${c.accent}" ${ink(1.9)}/>`;
      o += `<path d="M12 34.6Q15 38.2 21.5 39.6M40.5 39.8Q46.5 39 50 36.2" fill="none" stroke="${shade(c.accent, 0.4)}" stroke-width="1.7" stroke-linecap="round"/>`;
      o += serabi(21.4, 22.6, [[-4.8, -1.2, -20], [0.6, -2.8, 15], [5, 0.2, 30], [-0.6, 2.2, -10]]);
      o += serabi(42, 26, [[-4.8, -0.4, 20], [0.4, -2.6, -15], [5.2, -0.2, -30], [0.4, 2.4, 10]]);
      // pipilan jagung yang jatuh ke kuah
      return o + jagung(26.6, 37.4, 20, 0.95) + jagung(33.6, 38.6, -15, 0.95) + jagung(15.6, 34.6, -30, 0.9);
    },
  },
  wgnasiliwet: {
    label: 'Nasi liwet', kinds: ['food'], colors: { main: '#8E5640', accent: '#E3A548' },
    draw: (c) => {
      // tutup kendil bersandar di kanan, kendil tanah liat berleher, nasi menggunung, ikan asin goreng & cabai di atasnya
      const L = 20, H = 4.7;
      let o = `<g transform="rotate(15 52 35)"><ellipse cx="53.6" cy="35.6" rx="8.8" ry="13.4" fill="${shade(c.main, -0.28)}" ${ink(2.2)}/><ellipse cx="51.8" cy="35" rx="8.8" ry="13.4" fill="${shade(c.main, 0.2)}" ${ink(2.2)}/>`;
      o += `<path d="M47.4 30.4Q48.4 26.4 51.4 25.2" fill="none" stroke="${shade(c.main, 0.5)}" stroke-width="1.8" stroke-linecap="round"/><path d="M56.4 39.6Q55.4 43.6 52.4 44.8" fill="none" stroke="${shade(c.main, -0.14)}" stroke-width="1.5" stroke-linecap="round"/>`;
      // kenop tutup menonjol ke arah kita
      o += `<path d="M50.4 32.6H55.4V37.4H50.4Z" fill="${shade(c.main, -0.3)}" ${ink(1.7)}/><ellipse cx="55.8" cy="35" rx="2.7" ry="3.7" fill="${shade(c.main, -0.08)}" ${ink(1.7)}/><path d="M54.8 33.4q.6 -1 1.6 -1" fill="none" stroke="${shade(c.main, 0.45)}" stroke-width="1.1" stroke-linecap="round"/></g>`;
      o += `<ellipse cx="24.5" cy="26.5" rx="16.5" ry="5" fill="${shade(c.main, -0.34)}" ${ink(2.2)}/>`;
      o += `<path d="${gumpal(24.5, 18.8, 14.4, 10.6, 9, 0.5, 0.13)}" fill="#FFFDF7" ${ink(2.2)}/>`;
      o += `<path d="M14 22.6l2.4 -.8M18.8 26.6l2.6 .2M30.4 26.4l2.4 -.8M34.8 22.4l-2.2 .6M25.2 23.4l2.4 .4M21 19.8l2.2 -.6" fill="none" stroke="#D6CAB2" stroke-width="1.4" stroke-linecap="round"/>`;
      // ikan asin goreng di puncak
      o += `<g transform="translate(13.4 13.6) rotate(-13)"><path d="M0 0C${f1(L * 0.1)} ${f1(-H * 1.05)} ${f1(L * 0.5)} ${f1(-H * 1.2)} ${f1(L * 0.76)} ${f1(-H * 0.24)}L${L} ${f1(-H * 0.95)}L${f1(L * 0.92)} 0L${L} ${f1(H * 0.95)}L${f1(L * 0.76)} ${f1(H * 0.24)}C${f1(L * 0.5)} ${f1(H * 1.2)} ${f1(L * 0.1)} ${f1(H * 1.05)} 0 0Z" fill="${c.accent}" ${ink(2)}/>`;
      o += `<path d="M${f1(L * 0.76)} ${f1(-H * 0.24)}L${L} ${f1(-H * 0.95)}L${f1(L * 0.92)} 0L${L} ${f1(H * 0.95)}L${f1(L * 0.76)} ${f1(H * 0.24)}Z" fill="${shade(c.accent, -0.22)}" ${ink(1.6)}/>`;
      o += `<path d="M7.4 -2.6l1.4 5M10.8 -3l1.4 5.6M14 -2.2l1 4" fill="none" stroke="${shade(c.accent, -0.36)}" stroke-width="1.4" stroke-linecap="round"/><circle cx="2.6" cy="-.9" r="1.3" fill="#FFFDF7" stroke="${INK}" stroke-width=".9"/><circle cx="2.6" cy="-.9" r=".6" fill="${INK}"/></g>`;
      // cabai merah & cabai rawit hijau
      o += `<path d="M26.4 18Q32.4 19.8 37.6 15.8Q39.6 18 37.6 20.6Q32.6 24.2 27 21.8Q25.4 20 26.4 18Z" fill="${CHILI}" ${ink(1.6)}/><path d="M37.8 15.6l2.2 -2.2" fill="none" stroke="${LEAF}" stroke-width="2.2" stroke-linecap="round"/><path d="M29.6 20q3.4 .4 5.8 -1.6" fill="none" stroke="#F58A6B" stroke-width="1.1" stroke-linecap="round"/>`;
      o += batang('M11.6 19.8Q14.4 23.8 19.6 23.4', '#6DB04A', 2.4);
      // badan kendil: bibir melebar, leher, perut bulat, dasar berjelaga
      o += `<path d="M8 26.5A16.5 5 0 0 0 41 26.5Q40.8 29.4 38.4 30.8Q46.6 34.6 45.4 41Q44 48 24.5 48Q5 48 3.6 41Q2.4 34.6 10.6 30.8Q8.2 29.4 8 26.5Z" fill="${c.main}" ${ink(2.5)}/>`;
      o += `<path d="M5.2 42.6Q24.5 48.2 43.8 42.6Q41 46.8 24.5 46.8Q8 46.8 5.2 42.6Z" fill="${shade(c.main, -0.26)}"/>`;
      o += `<path d="M10 29.6Q24.5 35.2 39 29.6" fill="none" stroke="${shade(c.main, 0.34)}" stroke-width="1.8" stroke-linecap="round"/>`;
      o += `<path d="M7.8 36.4Q24.5 42.6 41.2 36.4" fill="none" stroke="${shade(c.main, -0.24)}" stroke-width="1.4" stroke-linecap="round"/>`;
      o += `<path d="M7 40.8Q6.8 37.2 9.8 34.8" fill="none" stroke="${shade(c.main, 0.42)}" stroke-width="1.9" stroke-linecap="round"/>`;
      return o;
    },
  },
  wgpudingstroberi: {
    label: 'Puding stroberi', kinds: ['food'], colors: { main: '#F58FB3', accent: '#FFF8E6' },
    draw: (c) => {
      // garis goyang di kiri-kanan, piring kaca biru muda, vla menggenang, puding cetak beralur, vla dituang di puncak, stroberi
      let o = `<path d="M8.6 20.6q-2.6 3.4 0 7M56.4 19.6q2.6 3.4 0 7" fill="none" stroke="${INK}" stroke-width="1.6" stroke-linecap="round" opacity=".34"/>`;
      o += `<ellipse cx="32" cy="42" rx="28.6" ry="7.8" fill="#B9DDEA" ${ink(2.4)}/><ellipse cx="32" cy="41.6" rx="23.6" ry="5.6" fill="#DDF0F6"/>`;
      o += `<path d="${gumpal(32, 42, 22, 5.4, 10, 0.3, 0.12)}" fill="${c.accent}" ${ink(1.7)}/>`;
      o += `<path d="M14.5 38Q13.5 27 21.5 18.5Q24 15.5 32.5 15.5Q41 15.5 43.5 18.5Q51.5 27 50.5 38q-3.6 3.8 -7.2 0q-3.6 3.8 -7.2 0q-3.6 3.8 -7.2 0q-3.6 3.8 -7.2 0q-3.6 3.8 -7.2 0Z" fill="${c.main}" ${ink(2.4)}/>`;
      o += `<path d="M39 20Q42.6 28 43.3 38M35 20.6Q36.6 29 36.1 38M30 20.6Q28.4 29 28.9 38M26 20Q22.4 28 21.7 38" fill="none" stroke="${shade(c.main, -0.22)}" stroke-width="1.4" stroke-linecap="round"/>`;
      o += `<path d="M18.4 34Q18 27 22.6 21.6" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" opacity=".8"/><circle cx="46.4" cy="33.4" r="1.2" fill="#FFFFFF" opacity=".7"/>`;
      // vla di puncak, menetes di alur
      o += `<path d="M21.6 19Q23.4 14.4 32.5 14.4Q41.6 14.4 43.4 19Q44.6 22.4 43.6 25.6Q42.6 27.6 41.6 25.2Q41.2 21.8 39.2 21.8Q37.6 22.2 37.6 27Q37.2 30.6 35.6 30.6Q34 30.6 33.8 26.6Q33.6 22.6 31 22.6Q28.6 22.6 28.4 25.6Q28 28 26.6 27.8Q25 27.6 25 24.2Q24.6 21.6 23 22.6Q20.6 22 21.6 19Z" fill="${c.accent}" ${ink(1.7)}/>`;
      // stroberi utuh di puncak, belahan stroberi di piring
      o += `<g transform="translate(33 9.4) rotate(9)"><path d="M0 8.6C-6.8 5.2 -7.6 -2.4 -4.8 -4.8Q0 -7 4.8 -4.8C7.6 -2.4 6.8 5.2 0 8.6Z" fill="${CHILI}" ${ink(1.9)}/><path d="M-4.8 -5.2L-1.8 -3.6L0 -7.8L1.8 -3.6L4.8 -5.2L3 -2H-3Z" fill="${LEAF}" ${ink(1.3)}/>` + bintik([[-2.4, 0.4], [2.2, -0.2], [0, 3.8], [-3, 3], [3, 2.8]], '#FCE3A3', 0.7) + `</g>`;
      o += `<g transform="translate(54 40.4) rotate(-24)"><path d="M0 5.4C-4.6 3 -5 -1.8 -3 -3.4Q0 -4.8 3 -3.4C5 -1.8 4.6 3 0 5.4Z" fill="${CHILI}" ${ink(1.5)}/><path d="M0 3.4C-2.6 1.8 -2.8 -1 -1.6 -2Q0 -2.8 1.6 -2C2.8 -1 2.6 1.8 0 3.4Z" fill="#F9B4A6"/></g>`;
      return o;
    },
  },
  wgesmutiara: {
    label: 'Es mutiara melati', kinds: ['food'], colors: { main: '#FFF7E6', accent: '#F27BA7' },
    draw: (c) => {
      // tatakan, sendok panjang, cawan kaca bulat: santan putih, es, mutiara sagu merah muda mengendap, melati di bibir cawan
      const tepi = shade(c.accent, -0.34);
      const butir = (x: number, y: number, terang = false) => `<circle cx="${x}" cy="${y}" r="2.7" fill="${terang ? shade(c.accent, 0.3) : c.accent}" stroke="${tepi}" stroke-width="1"/><circle cx="${f1(x - 0.9)}" cy="${f1(y - 0.9)}" r=".7" fill="#FFFFFF" opacity=".9"/>`;
      let o = `<ellipse cx="32" cy="46" rx="23" ry="4.4" fill="#FFFFFF" ${ink(2.2)}/><ellipse cx="32" cy="45.6" rx="15" ry="2.4" fill="#E6EEF2"/>`;
      o += batang('M22.5 26L9.5 4.5', '#C9CFD8', 2.4);
      o += `<path d="M15 13H49V28Q49 44.5 32 44.5Q15 44.5 15 28Z" fill="#E1F1F7"/>`;
      o += `<path d="M15 19.5H49V28Q49 44.5 32 44.5Q15 44.5 15 28Z" fill="${c.main}"/>`;
      // es batu menyembul di permukaan
      o += [[24.5, 20, -12], [34, 19, 10]].map(([x, y, r]) => `<rect x="${f1(x - 4)}" y="${f1(y - 4)}" width="8" height="8" rx="2" transform="rotate(${r} ${x} ${y})" fill="#FFFFFF" stroke="#A9CADB" stroke-width="1.2"/>`).join('');
      o += `<path d="M15 19.5H49V22.6H15Z" fill="${shade(c.main, -0.09)}" opacity=".45"/>`;
      // mutiara: mengendap di dasar cawan, beberapa masih melayang
      o += `<path d="M16.4 34Q22 31 27.5 33.4T38.6 33.4T47.6 34Q45 44.5 32 44.5Q19 44.5 16.4 34Z" fill="${shade(c.accent, 0.72)}"/>`;
      o += butir(24.4, 40.2) + butir(30, 41.4, true) + butir(35.6, 41.2) + butir(40.6, 39.6, true);
      o += butir(21, 36.2, true) + butir(26.8, 36.4) + butir(32.6, 37, true) + butir(38.2, 36.2) + butir(43.4, 35.4);
      o += butir(23.4, 28.6) + butir(31.6, 30.6, true) + butir(41, 28.2) + butir(37, 24.6, true);
      o += `<path d="M15 13H49V28Q49 44.5 32 44.5Q15 44.5 15 28Z" fill="none" ${ink(2.5)}/><path d="M19 16.5V29Q19.4 34 22 37" fill="none" stroke="#FFFFFF" stroke-width="1.9" stroke-linecap="round" opacity=".85"/>`;
      // daun & kuntum melati
      o += `<path d="M52.6 17.4Q60.6 16.4 61.6 24Q54.4 25 51.6 19.6Z" fill="${LEAF}" ${ink(1.6)}/><path d="M53.6 18.8Q57.4 19.4 59.8 22.6" fill="none" stroke="#2F7D4F" stroke-width="1.1" stroke-linecap="round"/>`;
      o += melati(48.5, 12, 6, 5.2, 2.8, 4.5);
      return o;
    },
  },
  wgjussehat: {
    label: 'Jus sehat wortel tomat', kinds: ['food'], colors: { main: '#F0663A', accent: '#F7941D' },
    draw: (c) => {
      // gelas jus berkaki berpinggang, jus jingga kemerahan berbusa, batang wortel berdaun, irisan tomat di bibir gelas
      const perut = 'C40.7 23.5 47 26.5 46.3 32C45.5 37 38.8 41 34.4 43H29.6C25.2 41 18.5 37 17.7 32C17 26.5 23.3 23.5 22.7 20';
      const gelas = `M19.5 14H44.5C44.1 16.5 41.8 17.8 41.3 20${perut}C22.2 17.8 19.9 16.5 19.5 14Z`;
      let o = `<rect x="30.2" y="43" width="3.6" height="3.6" fill="#F4F8FA" ${ink(1.8)}/><ellipse cx="32" cy="47.8" rx="11" ry="2.7" fill="#F4F8FA" ${ink(2)}/>`;
      o += `<path d="${gelas}" fill="#F6F8F9"/>`;
      // wortel bersandar di bibir gelas
      o += `<path d="M41.9 5.8Q39.5 3.2 40.3 1.8Q42.5 2.2 43.1 4.6Q43.9 1.6 46.5 1.6Q46.9 4 44.3 6Q47.3 4.8 48.9 6Q47.5 8.4 43.7 7.2Z" fill="#4FA35A" ${ink(1.4)}/>`;
      o += `<path d="M39.2 6.1Q42.8 3.4 45.8 7.9L35.4 37Q34.5 38 33.8 36.6Z" fill="${c.accent}" ${ink(2)}/><path d="M40.9 9.8l2.6 .7M40 13.6l2.2 .6M39.2 17l1.8 .5" fill="none" stroke="${shade(c.accent, -0.32)}" stroke-width="1.2" stroke-linecap="round"/>`;
      o += `<path d="M22.7 20H41.3${perut}Z" fill="${c.main}"/>`;
      o += `<path d="M22.7 20H41.3Q41 21.8 42.2 23.2H21.8Q23 21.8 22.7 20Z" fill="${shade(c.main, 0.45)}"/>`;
      o += `<path d="M20.4 36.8Q32 40.6 43.6 36.8Q40.4 40.6 34.4 43H29.6Q23.6 40.6 20.4 36.8Z" fill="${shade(c.main, -0.16)}"/>`;
      o += bintik([[28.4, 27], [37.4, 30.5], [31.4, 34.4], [40, 26]], shade(c.main, 0.42), 1);
      o += `<path d="${gelas}" fill="none" ${ink(2.5)}/><path d="M22.2 26.6Q20.4 30.6 22.2 35" fill="none" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" opacity=".75"/>`;
      // irisan tomat
      o += `<circle cx="19.6" cy="13.6" r="6.9" fill="${CHILI}" ${ink(1.9)}/><circle cx="19.6" cy="13.6" r="4.7" fill="#F58A6B"/>`;
      o += [0, 120, 240].map((a) => `<ellipse cx="19.6" cy="10.8" rx="1.2" ry="1.9" transform="rotate(${a} 19.6 13.6)" fill="#FCE3A3"/>`).join('');
      return o;
    },
  },
  wgnasibungkus: {
    label: 'Nasi bungkus', kinds: ['food'], colors: { main: '#D4A66C', accent: '#4FA35A' },
    draw: (c) => {
      // kertas nasi cokelat terbuka (empat lipatan menganga), alas daun pisang, nasi, ayam goreng, tempe, telur, sambal, karet gelang
      const luar = 'M11 24.5L35.5 8.5L47 19.5L62 26L53.5 38L37 50.6L15.5 43.5L1.6 36Z';
      let o = `<path d="${luar}" fill="${c.main}"/>`;
      o += `<path d="M11 24.5L35.5 8.5L47 19.5Z" fill="${shade(c.main, -0.13)}"/><path d="M11 24.5L15.5 43.5L1.6 36ZM47 19.5L62 26L53.5 38Z" fill="${shade(c.main, 0.26)}"/>`;
      o += `<path d="M11 24.5L47 19.5L53.5 38L15.5 43.5Z" fill="${shade(c.main, 0.1)}" stroke="${shade(c.main, -0.3)}" stroke-width="1.3" stroke-linejoin="round"/>`;
      o += `<path d="M30 14.6l3 3.4M5.6 35.4l4.4 -.8M56.6 27l-3.6 2.4M34 47.6l1.6 -3" fill="none" stroke="${shade(c.main, -0.26)}" stroke-width="1.2" stroke-linecap="round"/>`;
      o += `<path d="${luar}" fill="none" ${ink(2.3)}/>`;
      o += `<path d="M5.6 34.6L14 26.2L30 21.8L31.4 24.4L33.4 21.4L47.4 19.8L57.6 27.4L52.6 37L38 40.6L37 38.2L35.2 41L17 43.6Z" fill="${c.accent}" ${ink(2)}/>`;
      o += `<path d="M9.4 33l2.6 7.6M13.2 29.6l1.6 5M53.6 25.6l-2.2 10M50 23l-1 4.6M40.4 34.6l.8 4.4" fill="none" stroke="${shade(c.accent, 0.34)}" stroke-width="1.2" stroke-linecap="round"/>`;
      // ayam goreng di belakang, nasi, tempe, telur, sambal
      o += `<path d="${gumpal(43, 26, 6.8, 5.1, 7, 0.9, 0.2)}" fill="#B9773A" ${ink(1.8)}/><path d="M39.6 24.4q2.2 -2.4 5.4 -1.8" fill="none" stroke="#E2A45C" stroke-width="1.5" stroke-linecap="round"/>` + bintik([[45, 27.2], [41.8, 28.2], [46.6, 24.8]], '#8A5226', 0.8);
      o += `<path d="${gumpal(26.4, 27.4, 13.4, 9.4, 9, 0.4, 0.15)}" fill="#FFFDF7" ${ink(2.2)}/>`;
      o += `<path d="M19 24.4l2.4 -1M26.6 21.4l2.6 .4M33 25.6l2.2 -.8M21.6 30.2l2.6 .4M29.4 31.2l2.4 -.6M34.4 29.8l1.8 .8" fill="none" stroke="#D6CAB2" stroke-width="1.4" stroke-linecap="round"/>`;
      o += `<g transform="rotate(-14 19.6 38)"><rect x="14" y="35.2" width="11.2" height="5.6" rx="1.5" fill="#DDA552" ${ink(1.6)}/>` + bintik([[16.8, 37], [19.8, 39], [22.6, 37]], '#F6DFA6', 0.85) + `</g>`;
      o += `<ellipse cx="43" cy="35.2" rx="5.2" ry="3.8" fill="#FFFDF7" ${ink(1.6)}/><ellipse cx="43.2" cy="35.2" rx="2.4" ry="1.8" fill="#F2B632"/>`;
      o += `<path d="${gumpal(31.4, 39.4, 5.8, 3.1, 7, 1.2, 0.2)}" fill="#D5392B" ${ink(1.5)}/>` + bintik([[29.6, 39], [32.8, 40.2], [33.8, 38.6]], '#FBD9A6', 0.7);
      // karet gelang
      o += batang('M50.8 46.4C50.4 42.8 56.4 40 59.6 41.8C62.6 43.6 60 48 56 49C53 49.6 51 48.6 50.8 46.4Z', '#E0583F', 1.9);
      return o;
    },
  },
};

registerArt(RESEP);
