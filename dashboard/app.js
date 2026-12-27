import * as api from './api.js';
import { kecilkan } from './foto.js';
import { html } from '/shared/html.js';
import { ZONA, tanggalPanjang } from '/shared/format.js';
import { FONT, PASANGAN_FONT, fontUntuk, susunanFont, urlFont } from '/shared/font.js';
import { WARNA, periksaUndangan } from '/shared/validasi.js';
import { renderUndangan } from '/shared/render.js';
import { bacaDaftarNama, buatPesan, linkTamu, linkWhatsApp } from '/shared/tamu.js';
import { buatSlug, csvTamu, gabungWaktu, isiAwal, pasang, pisahWaktu, rapikanIsi } from '/shared/draf.js';
import { alamatFoto, pasangFoto } from '/shared/foto.js';
import { TEMA } from '/themes/index.js';

const app = document.getElementById('app');
const kabar = document.getElementById('kabar');
const $ = (s, di = app) => di.querySelector(s);
const $$ = (s, di = app) => [...di.querySelectorAll(s)];
const isiForm = (f) => Object.fromEntries(new FormData(f));
const hariIni = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date());
const tanggalWib = (iso) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jakarta' }).format(new Date(iso));
const akhirHari = (tanggal) => `${tanggal}T23:59:59+07:00`;
const pasangan = (u) => u.isi.mempelai?.map((m) => m.panggilan).join(' & ') ?? u.slug;

let profil;
let kotor = false; // ada isian yang belum disimpan
let nomorTampil = 0;

let jamKabar;
function beriKabar(teks) {
  kabar.textContent = teks;
  clearTimeout(jamKabar);
  jamKabar = setTimeout(() => { kabar.textContent = ''; }, 4500);
}

// Untuk pekerjaan panjang: pesan tetap tampil sampai diganti.
const kabarTetap = (teks) => { clearTimeout(jamKabar); kabar.textContent = teks; };
const GALERI_MAKS = 20;

const TERJEMAH = {
  23505: 'Data itu sudah ada. Pakai nama atau alamat lain.',
  23514: 'Isian tidak sesuai ketentuan. Periksa lagi.',
  42501: 'Anda tidak punya izin untuk mengubah ini.',
};
const pesanSalah = (e) => TERJEMAH[e.kode] ?? e.message;

// Jalankan aksi sambil mengunci tombolnya, supaya tidak terkirim dua kali.
async function kerjakan(tombol, aksi) {
  tombol.disabled = true;
  try { await aksi(); } catch (e) {
    if (e.status === 401) { kotor = false; tampilMasuk(e.message); return; }
    if (!(e instanceof api.SalahApi)) console.error(e);
    beriKabar(pesanSalah(e));
  } finally { tombol.disabled = false; }
}
const saatKirim = (form, aksi) => form.addEventListener('submit', (e) => {
  e.preventDefault();
  kerjakan(e.submitter ?? $('button', form), () => aksi(isiForm(form), form));
});

function dialog(isi, saatBuka) {
  const d = document.createElement('dialog');
  d.innerHTML = isi.toString();
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (e) => { if (e.target.closest('[data-tutup]')) d.close(); });
  d.showModal();
  saatBuka?.(d);
  return d;
}
const pastikan = (judul, teks, tombol) => new Promise((ya) => {
  const d = dialog(html`<form method="dialog"><h2>${judul}</h2><p>${teks}</p>
<div class="baris"><button value="ya" class="bahaya">${tombol}</button><button value="tidak">Batal</button></div></form>`);
  d.addEventListener('close', () => ya(d.returnValue === 'ya'));
});

async function salin(teks, pesan) {
  try { await navigator.clipboard.writeText(teks); beriKabar(pesan); } catch { prompt('Salin teks ini:', teks); }
}

const kerangka = (isi) => html`<header class="atas"><a href="#/">Undangan</a>
<nav aria-label="Akun"><button type="button" data-sandi>Ganti kata sandi</button><button type="button" data-keluar>Keluar</button></nav></header>
<main class="isi">${isi}</main>`;

/* ---------- masuk dan akun ---------- */

function tampilMasuk(pesan = '') {
  nomorTampil += 1;
  app.innerHTML = html`<main class="sempit"><form class="kartu"><h1>Masuk ke dashboard</h1>
<label>Email<input name="email" type="email" autocomplete="username" required></label>
<label>Kata sandi<input name="sandi" type="password" autocomplete="current-password" required></label>
<p class="salah" role="alert">${pesan}</p>
<button class="utama">Masuk</button></form></main>`.toString();
  saatKirim($('form'), async (d) => {
    try { await api.masuk(d.email.trim(), d.sandi); } catch (e) { $('.salah').textContent = pesanSalah(e); return; }
    profil = undefined;
    await tampil();
  });
}

function dialogSandi() {
  dialog(html`<form><h2>Ganti kata sandi</h2>
<label>Kata sandi baru<small>Paling sedikit 10 huruf.</small><input name="sandi" type="password" autocomplete="new-password" minlength="10" maxlength="72" required></label>
<div class="baris"><button class="utama">Simpan kata sandi</button><button type="button" data-tutup>Batal</button></div></form>`, (d) => {
    saatKirim($('form', d), async ({ sandi }) => { await api.gantiSandi(sandi); d.close(); beriKabar('Kata sandi sudah diganti.'); });
  });
}

/* ---------- daftar undangan ---------- */

function statusUndangan(u) {
  const kini = Date.now();
  if (kini < Date.parse(u.aktif_mulai)) return 'Belum dibuka';
  return kini < Date.parse(u.aktif_sampai) ? `Aktif sampai ${tanggalPanjang(u.aktif_sampai, 'WIB')}` : 'Masa aktif habis';
}

async function tampilDaftar() {
  const semua = await api.bacaSemua('invitations?select=id,slug,isi,aktif_mulai,aktif_sampai&order=dibuat.desc');
  if (profil.peran === 'klien' && semua.length === 1) { location.replace(`#/u/${semua[0].id}/tamu`); return null; }
  return {
    isi: html`<div class="baris antara"><h1>Undangan</h1>${profil.peran === 'super_admin' && html`<button type="button" class="utama" data-baru>Buat undangan</button>`}</div>
${semua.length ? html`<ul class="daftar">${semua.map((u) => html`<li><a class="undangan" href="#/u/${u.id}/tamu"><strong>${pasangan(u)}</strong><span class="redup">/${u.slug}</span><span>${statusUndangan(u)}</span></a></li>`)}</ul>`
    : html`<p>${profil.peran === 'super_admin' ? 'Belum ada undangan. Buat yang pertama.' : 'Belum ada undangan untuk akun ini. Hubungi pengelola.'}</p>`}`,
    pasang() { $('[data-baru]')?.addEventListener('click', dialogBaru); },
  };
}

function dialogBaru() {
  dialog(html`<form><h2>Buat undangan</h2>
<label>Nama panggilan pertama<input name="satu" maxlength="40" required></label>
<label>Nama panggilan kedua<input name="dua" maxlength="40" required></label>
<label>Tanggal acara<input name="tanggal" type="date" min="${hariIni()}" required></label>
<label>Tema<select name="tema">${Object.entries(TEMA).map(([id, t]) => html`<option value="${id}">${t.nama}</option>`)}</select></label>
<p class="redup">Undangan aktif sampai 30 hari setelah acara. Semuanya bisa diubah nanti.</p>
<div class="baris"><button class="utama">Buat undangan</button><button type="button" data-tutup>Batal</button></div></form>`, (d) => {
    saatKirim($('form', d), async ({ satu, dua, tanggal, tema }) => {
      const nama = { satu: satu.trim(), dua: dua.trim(), tanggal };
      const sampai = new Date(`${tanggal}T00:00:00Z`);
      sampai.setUTCDate(sampai.getUTCDate() + 30);
      const data = { slug: buatSlug(nama.satu, nama.dua) || 'undangan', tema, isi: isiAwal(nama), aktif_sampai: akhirHari(sampai.toISOString().slice(0, 10)) };
      let baris;
      try { [baris] = await api.tambah('invitations', data); } catch (e) {
        if (e.kode !== '23505') throw e;
        // Pasangan dengan nama yang sama: tambahkan tanggalnya di alamat.
        [baris] = await api.tambah('invitations', { ...data, slug: `${data.slug}-${tanggal.replaceAll('-', '')}` });
      }
      d.close();
      location.hash = `#/u/${baris.id}/isi`;
    });
  });
}

/* ---------- tamu dan RSVP ---------- */

async function tabTamu(u, izin) {
  const tamu = await api.bacaSemua(`guests?select=id,nama,kode,batas_orang,rsvps(hadir,jumlah_orang,ucapan,tampil)&invitation_id=eq.${u.id}&order=nama,id`);
  const link = (t) => linkTamu(location.origin, u.slug, t.kode);
  const pesan = (t) => buatPesan({ nama: t.nama, pasangan: pasangan(u), link: link(t) });
  const jawab = tamu.filter((t) => t.rsvps);
  const hadir = jawab.filter((t) => t.rsvps.hadir);
  const baris = (t) => html`<li class="tamu" data-id="${t.id}"><div class="baris antara"><strong>${t.nama}</strong>
<span class="status ${t.rsvps ? (t.rsvps.hadir ? 'hadir' : 'tidak') : 'redup'}">${t.rsvps ? (t.rsvps.hadir ? `Hadir, ${t.rsvps.jumlah_orang} orang` : 'Tidak hadir') : 'Belum menjawab'}</span></div>
${t.rsvps?.ucapan && html`<blockquote>${t.rsvps.ucapan}</blockquote>`}
<div class="baris"><a class="tombol" href="${linkWhatsApp(pesan(t))}" target="_blank" rel="noopener">Kirim WhatsApp</a>
<button type="button" data-aksi="salin">Salin link</button>
${t.rsvps?.ucapan && izin.ucapan && html`<button type="button" data-aksi="ucapan">${t.rsvps.tampil ? 'Sembunyikan ucapan' : 'Tampilkan ucapan'}</button>`}
${izin.tamu && html`<button type="button" data-aksi="ubah">Ubah</button><button type="button" class="bahaya" data-aksi="hapus">Hapus</button>`}</div></li>`;

  return {
    isi: html`<div class="angka"><div><b>${tamu.length}</b>dari kuota ${u.kuota_tamu}</div><div><b>${jawab.length}</b>sudah menjawab</div>
<div><b>${hadir.reduce((n, t) => n + t.rsvps.jumlah_orang, 0)}</b>orang akan hadir</div><div><b>${jawab.length - hadir.length}</b>tidak hadir</div></div>
${izin.tamu && html`<form class="kartu" data-tambah><h2>Tambah tamu</h2>
<label>Nama tamu<small>Satu nama per baris. Bisa ditempel dari Excel atau WhatsApp.</small><textarea name="nama" required></textarea></label>
<label>Batas orang per undangan<input name="batas" type="number" min="1" max="20" value="2" required></label>
<div><button class="utama">Tambah tamu</button></div></form>`}
<section class="kartu"><div class="baris antara"><h2>Daftar tamu</h2>${tamu.length > 0 && html`<button type="button" data-csv>Unduh untuk Excel</button>`}</div>
${tamu.length ? html`<label>Cari nama<input type="search" data-cari></label><ul class="daftar">${tamu.map(baris)}</ul>` : html`<p>Belum ada tamu.</p>`}</section>`,
    pasang() {
      const form = $('[data-tambah]');
      if (form) saatKirim(form, async (d) => {
        const h = bacaDaftarNama(d.nama, tamu.map((t) => t.nama));
        if (h.nama.length) await api.tambah('guests', h.nama.map((nama) => ({ invitation_id: u.id, nama, batas_orang: Number(d.batas) })));
        await tampil();
        const catatan = [`${h.nama.length} tamu ditambahkan`];
        if (h.ganda.length) catatan.push(`${h.ganda.length} nama ganda dilewati`);
        if (h.terlaluPanjang.length) catatan.push(`${h.terlaluPanjang.length} nama terlalu panjang dilewati`);
        beriKabar(`${catatan.join(', ')}.`);
      });
      $('[data-cari]')?.addEventListener('input', (e) => {
        const cari = e.target.value.trim().toLocaleLowerCase('id');
        $$('.tamu').forEach((li, i) => { li.hidden = !tamu[i].nama.toLocaleLowerCase('id').includes(cari); });
      });
      $('[data-csv]')?.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = URL.createObjectURL(new Blob([csvTamu(tamu, link)], { type: 'text/csv' }));
        a.download = `tamu-${u.slug}.csv`;
        a.click();
        URL.revokeObjectURL(a.href);
      });
      for (const b of $$('[data-aksi]')) b.addEventListener('click', () => {
        const t = tamu.find((x) => x.id === b.closest('.tamu').dataset.id);
        const aksi = {
          salin: () => salin(link(t), `Link ${t.nama} tersalin.`),
          ucapan: async () => { await api.ubah(`rsvps?guest_id=eq.${t.id}`, { tampil: !t.rsvps.tampil }); await tampil(); },
          ubah: () => dialogTamu(t),
          hapus: async () => {
            if (!await pastikan(`Hapus ${t.nama}?`, 'Link tamu ini tidak bisa dibuka lagi, dan jawabannya ikut terhapus.', 'Hapus tamu')) return;
            await api.hapus(`guests?id=eq.${t.id}`);
            await tampil();
          },
        }[b.dataset.aksi];
        kerjakan(b, async () => aksi());
      });
    },
  };
}

function dialogTamu(t) {
  dialog(html`<form><h2>Ubah tamu</h2><label>Nama<input name="nama" value="${t.nama}" maxlength="100" required></label>
<label>Batas orang<input name="batas" type="number" min="1" max="20" value="${t.batas_orang}" required></label>
<div class="baris"><button class="utama">Simpan tamu</button><button type="button" data-tutup>Batal</button></div></form>`, (d) => {
    saatKirim($('form', d), async (f) => {
      await api.ubah(`guests?id=eq.${t.id}`, { nama: f.nama.replace(/\s+/g, ' ').trim(), batas_orang: Number(f.batas) });
      d.close();
      await tampil();
    });
  });
}

/* ---------- isi dan tampilan, dengan pratinjau ---------- */

function pratinjau(ambil) {
  const bingkai = $('.pratinjau iframe');
  const pesan = $('.pratinjau .salah');
  let jam;
  const gambar = () => {
    let hasil;
    // Musik dimatikan supaya tidak berbunyi setiap kali pratinjau diperbarui.
    try { hasil = renderUndangan({ ...ambil(), musik: false }, { tamu: 'Nama Tamu' }); } catch (e) { pesan.textContent = e.message; return; }
    pesan.textContent = '';
    const lama = bingkai.contentWindow;
    const terbuka = lama?.document.querySelector('.terbuka');
    const y = lama?.scrollY ?? 0;
    bingkai.onload = () => {
      if (!terbuka) return;
      bingkai.contentDocument.querySelector('[data-buka]')?.click();
      bingkai.contentWindow.scrollTo(0, y);
    };
    bingkai.srcdoc = hasil;
  };
  gambar();
  return () => { clearTimeout(jam); jam = setTimeout(gambar, 500); };
}

const bingkaiPratinjau = html`<aside class="pratinjau"><h2>Pratinjau</h2><p class="salah" role="status"></p><iframe title="Pratinjau undangan"></iframe></aside>`;
const tombolGanti = html`<div class="ganti"><button type="button" data-lihat="isi" aria-pressed="true">Isian</button><button type="button" data-lihat="hasil" aria-pressed="false">Pratinjau</button></div>`;
const batangSimpan = (teks) => html`<div class="simpan"><button class="utama">${teks}</button><span class="redup" data-tersimpan></span></div>`;

function pasangGanti() {
  for (const b of $$('.ganti button')) b.addEventListener('click', () => {
    $('.sunting').dataset.lihat = b.dataset.lihat;
    $$('.ganti button').forEach((x) => x.setAttribute('aria-pressed', x === b));
  });
}
const tandaiKotor = () => { kotor = true; $('[data-tersimpan]').textContent = 'Ada perubahan yang belum disimpan.'; };

const teks = (label, jalur, nilai, opsi = {}) => html`<label>${label}${opsi.bantu && html`<small>${opsi.bantu}</small>`}${opsi.panjang
  ? html`<textarea data-jalur="${jalur}" maxlength="600">${nilai}</textarea>`
  : html`<input data-jalur="${jalur}" value="${nilai}" maxlength="${opsi.maks ?? 200}">`}</label>`;

function tabIsi(u, izin) {
  if (!izin.isi) return { isi: html`<p>Isi undangan diatur oleh pengelola. Hubungi pengelola jika ada yang perlu diubah.</p>` };
  const draf = structuredClone(u.isi);
  const waktu = (a, i) => {
    const m = pisahWaktu(a.mulai);
    return html`<div class="dua"><label>Tanggal<input type="date" data-waktu="${i}" data-bagian="tanggal" value="${m.tanggal}"></label>
<label>Zona waktu<select data-waktu="${i}" data-bagian="zona">${Object.keys(ZONA).map((z) => html`<option${z === a.zona && html` selected`}>${z}</option>`)}</select></label>
<label>Jam mulai<input type="time" data-waktu="${i}" data-bagian="mulai" value="${m.jam}"></label>
<label>Jam selesai<small>Boleh kosong</small><input type="time" data-waktu="${i}" data-bagian="selesai" value="${pisahWaktu(a.selesai).jam}"></label></div>`;
  };
  const butir = (kunci, i, isi, bisaHapus = true) => html`<div class="butir">${isi}${bisaHapus && html`<div><button type="button" class="bahaya" data-hapus="${kunci}.${i}">Hapus bagian ini</button></div>`}</div>`;
  const kolom = () => html`
<fieldset class="kartu"><legend>Mempelai</legend>${teks('Kalimat pembuka', 'pembuka', draf.pembuka, { panjang: true })}
${draf.mempelai.map((m, i) => butir('mempelai', i, html`${teks('Nama panggilan', `mempelai.${i}.panggilan`, m.panggilan)}${teks('Nama lengkap', `mempelai.${i}.lengkap`, m.lengkap, { bantu: 'Boleh memakai gelar' })}${teks('Orang tua', `mempelai.${i}.orangTua`, m.orangTua)}`, false))}</fieldset>
<fieldset class="kartu"><legend>Acara</legend>${draf.acara.map((a, i) => butir('acara', i, html`${teks('Nama acara', `acara.${i}.nama`, a.nama)}${waktu(a, i)}${teks('Tempat', `acara.${i}.tempat`, a.tempat)}${teks('Alamat', `acara.${i}.alamat`, a.alamat)}${teks('Titik peta', `acara.${i}.titikPeta`, a.titikPeta, { bantu: 'Koordinat seperti -6.2,106.8 atau nama tempat di Google Maps' })}`, draf.acara.length > 1))}
<div><button type="button" data-tambah="acara">Tambah acara</button></div></fieldset>
<fieldset class="kartu"><legend>Kutipan</legend>${teks('Ayat atau kutipan', 'kutipan.teks', draf.kutipan?.teks, { panjang: true, bantu: 'Kosongkan jika tidak dipakai' })}${teks('Sumber', 'kutipan.sumber', draf.kutipan?.sumber, { maks: 100 })}</fieldset>
<fieldset class="kartu"><legend>Cerita</legend>${(draf.cerita ?? []).map((c, i) => butir('cerita', i, html`${teks('Waktu', `cerita.${i}.waktu`, c.waktu, { maks: 50 })}${teks('Judul', `cerita.${i}.judul`, c.judul, { maks: 100 })}${teks('Cerita', `cerita.${i}.isi`, c.isi, { panjang: true })}`))}
<div><button type="button" data-tambah="cerita">Tambah cerita</button></div></fieldset>
<fieldset class="kartu"><legend>Amplop digital</legend><p class="redup">Nomor rekening hanya terlihat oleh tamu yang membuka lewat link pribadinya. Periksa lagi nomornya sebelum disimpan.</p>${(draf.amplop ?? []).map((r, i) => butir('amplop', i, html`${teks('Bank atau dompet digital', `amplop.${i}.bank`, r.bank, { maks: 50 })}${teks('Nomor', `amplop.${i}.nomor`, r.nomor, { maks: 30 })}${teks('Atas nama', `amplop.${i}.nama`, r.nama, { maks: 100 })}`))}
<div><button type="button" data-tambah="amplop">Tambah rekening</button></div></fieldset>
<fieldset class="kartu"><legend>Penutup</legend>${teks('Kalimat penutup', 'penutup', draf.penutup, { panjang: true })}
<label class="cek"><input type="checkbox" data-musik${draf.musik && html` checked`}>Putar musik setelah undangan dibuka</label></fieldset>`;
  const kosong = {
    acara: () => ({ ...draf.acara.at(-1), nama: 'Acara baru' }),
    cerita: () => ({ judul: '', isi: '' }),
    amplop: () => ({ bank: '', nomor: '', nama: '' }),
  };
  const BATAS = { acara: 10, cerita: 10, amplop: 5 };
  const data = () => ({ ...pasangFoto(rapikanIsi(draf), u.photos), slug: u.slug, tema: u.tema, tampilan: u.tampilan });

  return {
    isi: html`${tombolGanti}<div class="sunting" data-lihat="isi"><form novalidate><div class="sunting-isi daftar">${kolom()}</div><p class="salah" role="alert" data-salah></p>${batangSimpan('Simpan isi')}</form>${bingkaiPratinjau}</div>`,
    pasang() {
      pasangGanti();
      const segarkan = pratinjau(data);
      const wadah = $('.sunting-isi');
      const gambarUlang = () => { wadah.innerHTML = kolom().toString(); tandaiKotor(); segarkan(); };
      wadah.addEventListener('input', ({ target: t }) => {
        if (t.dataset.jalur) pasang(draf, t.dataset.jalur, t.value.trim());
        else if (t.dataset.waktu) {
          const i = Number(t.dataset.waktu);
          const v = Object.fromEntries($$(`[data-waktu="${i}"]`, wadah).map((x) => [x.dataset.bagian, x.value]));
          Object.assign(draf.acara[i], { zona: v.zona, mulai: gabungWaktu(v.tanggal, v.mulai, v.zona), selesai: gabungWaktu(v.tanggal, v.selesai, v.zona) });
          if (!draf.acara[i].selesai) delete draf.acara[i].selesai;
        } else if ('musik' in t.dataset) draf.musik = t.checked;
        tandaiKotor();
        segarkan();
      });
      wadah.addEventListener('click', ({ target: t }) => {
        if (t.dataset.tambah) {
          const k = t.dataset.tambah;
          draf[k] ??= [];
          if (draf[k].length >= BATAS[k]) { beriKabar(`Paling banyak ${BATAS[k]}.`); return; }
          draf[k].push(kosong[k]());
          gambarUlang();
          $(`[data-jalur^="${k}.${draf[k].length - 1}."]`, wadah).focus();
        } else if (t.dataset.hapus) {
          const [k, i] = t.dataset.hapus.split('.');
          draf[k].splice(Number(i), 1);
          gambarUlang();
        }
      });
      saatKirim($('.sunting form'), async () => {
        const salah = periksaUndangan(data(), Object.keys(TEMA));
        $('[data-salah]').textContent = salah.map(bacaSalah).join('\n');
        if (salah.length) return;
        await api.fungsi('ubah_isi', { undangan: u.id, isi_baru: rapikanIsi(draf) });
        kotor = false;
        $('[data-tersimpan]').textContent = 'Tersimpan. Tamu langsung melihat versi ini.';
      });
    },
  };
}

// "acara[0].tempat: wajib diisi" menjadi "Acara 1, tempat: wajib diisi".
const bacaSalah = (s) => s.replace(/^([a-z])([A-Za-z]*)\[(\d+)\]\.?/, (_, a, b, n) => `${a.toUpperCase()}${b} ${Number(n) + 1}, `)
  .replace('orangTua', 'orang tua').replace('titikPeta', 'titik peta').replace(/^pembuka/, 'Pembuka').replace(/^penutup/, 'Penutup').replace(/^kutipan\./, 'Kutipan, ');

const NAMA_WARNA = { latar: 'Latar', teks: 'Tulisan', utama: 'Warna utama', aksen: 'Aksen', kartu: 'Kartu' };
const PERAN = { judul: 'Font nama dan judul', isi: 'Font isi' };

function tabTampilan(u, izin) {
  if (!izin.tema) return { isi: html`<p>Tema dan font diatur oleh pengelola. Hubungi pengelola jika ingin menggantinya.</p>` };
  let tema = u.tema;
  const t = structuredClone(u.tampilan ?? {});
  const kolom = () => {
    const warna = { ...TEMA[tema].warna, ...t.warna };
    const font = { ...TEMA[tema].font, ...t.font };
    const gaya = Object.keys(PASANGAN_FONT).find((k) => ['judul', 'isi'].every((p) => PASANGAN_FONT[k][p] === font[p]));
    return html`<fieldset class="kartu"><legend>Tema</legend><div class="pilihan">${Object.entries(TEMA).map(([id, x]) => html`<label><input type="radio" name="tema" value="${id}"${id === tema && html` checked`}>${x.nama}</label>`)}</div></fieldset>
<fieldset class="kartu"><legend>Gaya font</legend><div class="pilihan">${Object.entries(PASANGAN_FONT).map(([id, f]) => html`<label><input type="radio" name="gaya" value="${id}"${id === gaya && html` checked`}><span class="contoh" style="font-family:${susunanFont(f.judul)}">${pasangan(u)}</span>${id[0].toUpperCase()}${id.slice(1)}</label>`)}</div>
<div class="dua">${Object.entries(PERAN).map(([p, label]) => html`<label>${label}<select name="font-${p}">${fontUntuk(p).map((n) => html`<option${n === font[p] && html` selected`}>${n}</option>`)}</select></label>`)}
<label>Ukuran nama<select name="ukuran">${['kecil', 'normal', 'besar'].map((x) => html`<option value="${x}"${x === (t.ukuranJudul ?? 'normal') && html` selected`}>${x[0].toUpperCase()}${x.slice(1)}</option>`)}</select></label></div></fieldset>
<fieldset class="kartu"><legend>Warna</legend><p class="redup">Tulisan di tombol berwarna terang, jadi pilih warna utama yang cukup gelap.</p><div class="dua">${WARNA.map((w) => html`<label>${NAMA_WARNA[w]}<input type="color" name="warna-${w}" value="${warna[w]}"></label>`)}</div>
<div><button type="button" data-bawaan>Kembalikan warna dan font bawaan tema</button></div></fieldset>`;
  };
  return {
    isi: html`${tombolGanti}<div class="sunting" data-lihat="isi"><form><div class="sunting-isi daftar">${kolom()}</div>${batangSimpan('Simpan tampilan')}</form>${bingkaiPratinjau}</div>`,
    pasang() {
      if (!document.getElementById('semua-font')) {
        const l = document.createElement('link');
        Object.assign(l, { id: 'semua-font', rel: 'stylesheet', href: urlFont(Object.keys(FONT).filter((n) => Object.values(PASANGAN_FONT).some((f) => f.judul === n))) });
        document.head.append(l);
      }
      pasangGanti();
      const segarkan = pratinjau(() => ({ ...pasangFoto(u.isi, u.photos), slug: u.slug, tema, tampilan: t }));
      const wadah = $('.sunting-isi');
      const ulang = () => {
        const fokus = document.activeElement?.name;
        const nilai = document.activeElement?.value;
        wadah.innerHTML = kolom().toString();
        if (fokus) ($$(`[name="${fokus}"]`, wadah).find((x) => x.type !== 'radio' || x.value === nilai))?.focus();
      };
      wadah.addEventListener('input', ({ target: x }) => {
        const [jenis, bagian] = x.name.split('-');
        if (jenis === 'tema') { tema = x.value; delete t.warna; delete t.font; }
        else if (jenis === 'gaya') t.font = { judul: PASANGAN_FONT[x.value].judul, isi: PASANGAN_FONT[x.value].isi };
        else if (jenis === 'font') t.font = { ...t.font, [bagian]: x.value };
        else if (jenis === 'ukuran') t.ukuranJudul = x.value;
        else if (jenis === 'warna') t.warna = { ...t.warna, [bagian]: x.value };
        if (jenis !== 'warna' && jenis !== 'ukuran') ulang();
        tandaiKotor();
        segarkan();
      });
      wadah.addEventListener('click', ({ target: x }) => {
        if (!('bawaan' in x.dataset)) return;
        delete t.warna; delete t.font; delete t.ukuranJudul;
        ulang(); tandaiKotor(); segarkan();
      });
      saatKirim($('.sunting form'), async () => {
        await api.fungsi('pilih_tema', { undangan: u.id, tema_baru: tema, tampilan_baru: t });
        kotor = false;
        $('[data-tersimpan]').textContent = 'Tersimpan. Tamu langsung melihat versi ini.';
      });
    },
  };
}

/* ---------- foto ---------- */

async function tabFoto(u, izin) {
  if (!izin.foto) return { isi: html`<p>Foto diatur oleh pengelola. Hubungi pengelola jika ingin menggantinya.</p>` };
  if (!await api.fotoAktif()) return { isi: html`<p>Unggah foto belum aktif. ${profil.peran === 'super_admin' ? 'Sambungkan dulu penyimpanan R2 di Cloudflare; langkahnya ada di README.' : 'Hubungi pengelola.'}</p>` };
  const tempat = [['sampul', 'Foto sampul', 'Foto tegak, wajah di tengah atas'], ...u.isi.mempelai.map((m, i) => [`mempelai${i + 1}`, `Foto ${m.panggilan}`, 'Foto sendiri, setengah badan'])];
  const galeri = u.photos.filter((f) => f.jenis === 'galeri');
  const masukan = (jenis, label, banyak) => html`<label class="tombol unggah">${label}<input type="file" accept="image/jpeg,image/png,image/webp" data-unggah="${jenis}"${banyak && html` multiple`}></label>`;
  return {
    isi: html`<section class="kartu"><h2>Foto utama</h2><div class="foto-daftar">${tempat.map(([jenis, label, bantu]) => {
      const f = u.photos.findLast((x) => x.jenis === jenis);
      return html`<div class="foto-butir"><h3>${label}</h3>${f ? html`<img src="${alamatFoto(f.kunci)}" alt="${label}">` : html`<p class="foto-kosong">${bantu}</p>`}
${masukan(jenis, f ? 'Ganti foto' : 'Pilih foto')}${f && html`<button type="button" class="bahaya" data-hapus-foto="${jenis}">Hapus</button>`}</div>`;
    })}</div></section>
<section class="kartu"><div class="baris antara"><h2>Galeri</h2>${masukan('galeri', 'Tambah foto', true)}</div>
<p class="redup">Paling banyak ${GALERI_MAKS} foto. Foto otomatis dikecilkan supaya undangan cepat terbuka. ${galeri.length} foto terpasang.</p>
${galeri.length > 0 && html`<ul class="foto-daftar daftar">${galeri.map((f, i) => html`<li class="foto-butir"><img src="${alamatFoto(f.kunci)}" alt="Foto galeri ${i + 1}" loading="lazy">
${i > 0 && html`<button type="button" data-maju="${i}">Pindah ke depan</button>`}<button type="button" class="bahaya" data-hapus-galeri="${i}">Hapus</button></li>`)}</ul>`}</section>`,
    pasang() {
      for (const x of $$('[data-unggah]')) x.addEventListener('change', () => kerjakan(x, async () => {
        const jenis = x.dataset.unggah;
        let berkas = [...x.files];
        if (!berkas.length) return;
        const muat = GALERI_MAKS - galeri.length;
        const lebih = jenis === 'galeri' ? Math.max(0, berkas.length - muat) : 0;
        if (lebih) berkas = berkas.slice(0, muat);
        const lama = u.photos.filter((f) => f.jenis === jenis);
        let urutan = Math.max(0, ...galeri.map((f) => f.urutan));
        const gagal = [];
        let berhasil = 0;
        for (const b of berkas) {
          kabarTetap(`Mengunggah ${berhasil + gagal.length + 1} dari ${berkas.length}…`);
          try {
            urutan += 1;
            await api.unggahFoto(u.id, await kecilkan(b), jenis, jenis === 'galeri' ? urutan : 0);
            berhasil += 1;
          } catch (e) {
            if (e.status === 401) throw e;
            gagal.push(e.message);
            if (e.status === 0 || e.status === 403 || e.status === 409) break;
          }
        }
        // Foto lama baru dihapus setelah penggantinya tersimpan.
        if (jenis !== 'galeri' && berhasil) for (const f of lama) await api.hapusFoto(f.kunci).catch(() => {});
        await tampil();
        const catatan = berhasil ? [`${berhasil} foto tersimpan.`] : [];
        if (lebih) catatan.push(`${lebih} foto dilewati karena galeri penuh.`);
        beriKabar([...catatan, ...gagal].join(' '));
      }));
      const buang = (b, foto) => kerjakan(b, async () => {
        if (!await pastikan('Hapus foto ini?', 'Foto langsung hilang dari undangan.', 'Hapus foto')) return;
        for (const f of foto) await api.hapusFoto(f.kunci);
        await tampil();
      });
      for (const b of $$('[data-hapus-foto]')) b.addEventListener('click', () => buang(b, u.photos.filter((f) => f.jenis === b.dataset.hapusFoto)));
      for (const b of $$('[data-hapus-galeri]')) b.addEventListener('click', () => buang(b, [galeri[b.dataset.hapusGaleri]]));
      for (const b of $$('[data-maju]')) b.addEventListener('click', () => kerjakan(b, async () => {
        const baru = [...galeri];
        const i = Number(b.dataset.maju);
        [baru[i - 1], baru[i]] = [baru[i], baru[i - 1]];
        for (const [n, f] of baru.entries()) if (f.urutan !== n + 1) await api.ubah(`photos?id=eq.${f.id}`, { urutan: n + 1 });
        await tampil();
      }));
    },
  };
}

/* ---------- pengaturan, khusus super admin ---------- */

const IZIN = {
  klien_kelola_tamu: 'Mengelola daftar tamu', klien_ubah_isi: 'Mengubah isi undangan',
  klien_pilih_tema: 'Memilih tema, warna, dan font', klien_kelola_foto: 'Mengunggah foto',
};

async function tabPengaturan(u) {
  const klien = await api.baca(`invitation_members?select=user_id,profiles(email,peran)&invitation_id=eq.${u.id}`);
  const tunjukkanSandi = (email, sandi) => dialog(html`<form method="dialog"><h2>Akun klien siap</h2>
<p>Kirim ke klien secara pribadi. Kata sandi ini hanya ditampilkan sekali, dan sebaiknya langsung diganti setelah masuk.</p>
<p>Email: <strong>${email}</strong></p><p>Kata sandi: <span class="sandi">${sandi}</span></p>
<div class="baris"><button type="button" class="utama" data-salin-akun>Salin info masuk</button><button>Tutup</button></div></form>`, (d) => {
    $('[data-salin-akun]', d).addEventListener('click', () => salin(`Dashboard undangan: ${location.origin}/dashboard/\nEmail: ${email}\nKata sandi: ${sandi}`, 'Info masuk tersalin.'));
  });
  return {
    isi: html`<form class="kartu" data-atur><h2>Masa aktif dan kuota</h2><div class="dua">
<label>Alamat undangan<small>Link yang sudah dikirim berhenti berfungsi jika ini diubah.</small><input name="slug" value="${u.slug}" pattern="[a-z0-9]+(-[a-z0-9]+)*" title="Huruf kecil, angka, dan tanda hubung" maxlength="80" required></label>
<label>Kuota tamu<input name="kuota_tamu" type="number" min="0" max="10000" value="${u.kuota_tamu}" required></label>
<label>Mulai aktif<input name="mulai" type="date" value="${tanggalWib(u.aktif_mulai)}" required></label>
<label>Aktif sampai<input name="sampai" type="date" value="${tanggalWib(u.aktif_sampai)}" required></label>
<label>Simpan data setelah berakhir<small>Dalam hari. Setelah itu tamu, RSVP, dan isinya dihapus permanen.</small><input name="simpan_hari" type="number" min="0" max="365" value="${u.simpan_hari}" required></label></div>
<h3>Yang boleh dilakukan klien</h3><div>${Object.entries(IZIN).map(([k, label]) => html`<label class="cek"><input type="checkbox" name="${k}"${u[k] && html` checked`}>${label}</label>`)}</div>
<div><button class="utama">Simpan pengaturan</button></div></form>
<section class="kartu"><h2>Akun klien</h2>${klien.length ? html`<ul class="daftar">${klien.map((k) => html`<li class="baris antara"><span>${k.profiles.email}</span><span class="baris">${k.profiles.peran === 'klien' && html`<button type="button" data-reset="${k.profiles.email}">Buat sandi baru</button>`}<button type="button" class="bahaya" data-cabut="${k.user_id}">Cabut akses</button></span></li>`)}</ul>` : html`<p>Belum ada klien yang bisa membuka undangan ini.</p>`}
<form data-klien class="dua"><label>Email klien<input name="email" type="email" required></label><div class="baris"><button class="utama">Beri akses</button></div></form></section>
<section class="kartu"><h2>Hapus undangan</h2><p>Semua tamu, RSVP, dan isinya ikut terhapus dan tidak bisa dikembalikan.</p><div><button type="button" class="bahaya" data-hapus-undangan>Hapus undangan</button></div></section>`,
    pasang() {
      saatKirim($('[data-atur]'), async (d) => {
        const mulai = d.mulai === tanggalWib(u.aktif_mulai) ? u.aktif_mulai : `${d.mulai}T00:00:00+07:00`;
        const sampai = d.sampai === tanggalWib(u.aktif_sampai) ? u.aktif_sampai : akhirHari(d.sampai);
        if (Date.parse(sampai) <= Date.parse(mulai)) { beriKabar('Tanggal berakhir harus setelah tanggal mulai.'); return; }
        const hapusPada = Date.parse(sampai) + Number(d.simpan_hari) * 864e5;
        if (hapusPada < Date.now() && !await pastikan('Data akan segera dihapus', 'Dengan tanggal ini, masa simpan undangan sudah lewat. Semua datanya terhapus permanen pada pembersihan malam ini.', 'Tetap simpan')) return;
        await api.ubah(`invitations?id=eq.${u.id}`, {
          slug: d.slug, kuota_tamu: Number(d.kuota_tamu), aktif_mulai: mulai, aktif_sampai: sampai, simpan_hari: Number(d.simpan_hari),
          ...Object.fromEntries(Object.keys(IZIN).map((k) => [k, k in d])),
        });
        await tampil();
        beriKabar('Pengaturan tersimpan.');
      });
      saatKirim($('[data-klien]'), async ({ email }) => {
        const alamat = email.trim().toLowerCase();
        const { sandi } = await api.kelolaKlien({ aksi: 'tambah', undangan: u.id, email: alamat });
        await tampil();
        if (sandi) tunjukkanSandi(alamat, sandi);
        else beriKabar('Akses diberikan. Klien masuk dengan kata sandi yang sudah dimilikinya.');
      });
      for (const b of $$('[data-reset]')) b.addEventListener('click', () => kerjakan(b, async () => {
        if (!await pastikan('Buat kata sandi baru?', `Kata sandi lama ${b.dataset.reset} tidak bisa dipakai lagi.`, 'Buat sandi baru')) return;
        const { sandi } = await api.kelolaKlien({ aksi: 'sandi-baru', email: b.dataset.reset });
        tunjukkanSandi(b.dataset.reset, sandi);
      }));
      for (const b of $$('[data-cabut]')) b.addEventListener('click', () => kerjakan(b, async () => {
        await api.hapus(`invitation_members?invitation_id=eq.${u.id}&user_id=eq.${b.dataset.cabut}`);
        await tampil();
        beriKabar('Akses dicabut.');
      }));
      $('[data-hapus-undangan]').addEventListener('click', ({ target }) => kerjakan(target, async () => {
        if (!await pastikan(`Hapus undangan ${pasangan(u)}?`, 'Semua tamu, RSVP, dan isinya terhapus permanen. Unduh daftar tamu dulu jika masih diperlukan.', 'Hapus permanen')) return;
        await api.hapus(`invitations?id=eq.${u.id}`);
        location.hash = '#/';
      }));
    },
  };
}

/* ---------- navigasi ---------- */

const TAB = { tamu: ['Tamu', tabTamu], isi: ['Isi', tabIsi], foto: ['Foto', tabFoto], tampilan: ['Tampilan', tabTampilan], pengaturan: ['Pengaturan', tabPengaturan] };

async function tampilUndangan(id, tab) {
  const [u] = await api.baca(`invitations?select=*,photos(id,kunci,jenis,alt,urutan,dibuat)&photos.order=urutan,dibuat&id=eq.${encodeURIComponent(id)}`);
  if (!u) return { isi: html`<h1>Undangan tidak ditemukan</h1><p><a href="#/">Kembali ke daftar undangan</a></p>` };
  const admin = profil.peran === 'super_admin';
  const berlaku = Date.now() < Date.parse(u.aktif_sampai);
  const boleh = (k) => admin || (berlaku && u[k]);
  const izin = { tamu: boleh('klien_kelola_tamu'), isi: boleh('klien_ubah_isi'), tema: boleh('klien_pilih_tema'), foto: boleh('klien_kelola_foto'), ucapan: admin || berlaku };
  const daftarTab = Object.keys(TAB).filter((k) => k !== 'pengaturan' || admin);
  const pilih = daftarTab.includes(tab) ? tab : 'tamu';
  const isi = await TAB[pilih][1](u, izin);
  return {
    isi: html`<div class="baris antara"><div><h1>${pasangan(u)}</h1><p class="redup">${statusUndangan(u)}</p></div><a class="tombol" href="/${u.slug}" target="_blank" rel="noopener">Buka undangan</a></div>
<nav class="tab" aria-label="Bagian undangan">${daftarTab.map((k) => html`<a href="#/u/${u.id}/${k}"${k === pilih && html` aria-current="page"`}>${TAB[k][0]}</a>`)}</nav>${isi.isi}`,
    pasang: isi.pasang,
  };
}

async function tampil() {
  nomorTampil += 1;
  const nomor = nomorTampil;
  if (!api.pengguna()) { tampilMasuk(); return; }
  try {
    profil ??= (await api.baca(`profiles?select=peran&id=eq.${api.pengguna().id}`))[0];
    if (!profil) throw new api.SalahApi('Akun ini sudah tidak ada.', 401);
    const [, u, id, tab] = location.hash.split('/');
    const layar = u === 'u' && id ? await tampilUndangan(id, tab) : await tampilDaftar();
    if (!layar || nomor !== nomorTampil) return; // sudah pindah halaman sebelum data datang
    kotor = false;
    app.innerHTML = kerangka(layar.isi).toString();
    $('[data-sandi]').addEventListener('click', dialogSandi);
    $('[data-keluar]').addEventListener('click', async () => { if (await bolehPergi()) { await api.keluar(); kotor = false; profil = undefined; tampilMasuk(); } });
    layar.pasang?.();
  } catch (e) {
    if (nomor !== nomorTampil) return;
    if (e.status === 401) { await api.keluar(); profil = undefined; tampilMasuk(e.message); return; }
    console.error(e);
    app.innerHTML = html`<main class="sempit"><div class="kartu"><h1>Belum bisa dimuat</h1><p>${pesanSalah(e)}</p><button type="button" class="utama">Coba lagi</button></div></main>`.toString();
    $('button').addEventListener('click', tampil);
  }
}

const bolehPergi = async () => !kotor || pastikan('Tinggalkan tanpa menyimpan?', 'Perubahan yang belum disimpan akan hilang.', 'Tinggalkan');
let hashKini = location.hash;
addEventListener('hashchange', async () => {
  if (location.hash === hashKini) return;
  const tuju = location.hash;
  if (kotor) {
    history.replaceState(null, '', hashKini || '#/');
    if (!await bolehPergi()) return;
    kotor = false;
    history.pushState(null, '', tuju);
  }
  hashKini = tuju;
  kabar.textContent = '';
  await tampil();
  scrollTo(0, 0);
});
addEventListener('beforeunload', (e) => { if (kotor) e.preventDefault(); });
tampil();
