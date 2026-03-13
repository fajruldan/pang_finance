// ─────────────────────────────────────────────
// x-dape Google Apps Script
// Deploy: Execute as Me, Anyone can access
// ─────────────────────────────────────────────

const SH_TRANSAKSI  = 'Transaksi';
const SH_TABUNGAN   = 'Tabungan';
const SH_ANGGARAN   = 'Anggaran';
const SH_RINGKASAN  = 'Ringkasan';

const WARNA_HEADER  = '#1E3A1E';
const WARNA_TEKS_H  = '#FFC300';
const WARNA_MASUK   = '#E8F5E9';
const WARNA_KELUAR  = '#FFEBEE';
const WARNA_TABUNG  = '#E3F2FD';
const WARNA_ANGG    = '#FFF3E0';

// ─── ENDPOINT ────────────────────────────────
function doGet(e) {
  const action = (e.parameter && e.parameter.action) || 'get_all';
  try {
    if (action === 'get_transaksi')  { hapusDuplikat(); return jsonResp(getTransaksi()); }
    if (action === 'get_tabungan')   return jsonResp(getTabungan());
    if (action === 'get_anggaran')   return jsonResp(getAnggaran());
    if (action === 'get_all')        { hapusDuplikat(); return jsonResp({
      transactions: getTransaksi(),
      goals:        getTabungan(),
      budgets:      getAnggaran(),
    }); }
    return jsonResp({status:'error', pesan:'Aksi tidak dikenal'});
  } catch(err) {
    return jsonResp({status:'error', pesan: err.toString()});
  }
}

// ─── HAPUS DUPLIKAT DI SHEETS ─────────────────
function hapusDuplikat() {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName(SH_TRANSAKSI);
  if (!sheet || sheet.getLastRow() <= 1) return;

  const data  = sheet.getDataRange().getValues();
  const seen  = new Set();
  const hapus = [];

  for (let i = 1; i < data.length; i++) {
    const id  = String(data[i][6] || '');
    const key = id || (String(data[i][3]) + '_' + String(data[i][0]) + '_' + String(data[i][5]));
    if (seen.has(key)) {
      hapus.push(i + 1); 
    } else {
      seen.add(key);
    }
  }

  for (let i = hapus.length - 1; i >= 0; i--) {
    sheet.deleteRow(hapus[i]);
  }
}

function doPost(e) {
  try {
    // BUGFIX: Mencegah crash jika e.postData kosong / malformed request
    if (!e || !e.postData || !e.postData.contents) {
      return jsonResp({status: 'error', pesan: 'Payload data kosong.'});
    }

    const body   = JSON.parse(e.postData.contents);
    const action = body.action || 'tambah_transaksi';

    if (action === 'add_transaction'    || action === 'tambah_transaksi')   return jsonResp(tambahTransaksi(body));
    if (action === 'delete_transaction' || action === 'hapus_transaksi')    return jsonResp(hapusTransaksi(body.id));
    if (action === 'format_sheet')      return jsonResp(formatUlangSheet());
    if (action === 'save_all_goals'     || action === 'simpan_tabungan')    return jsonResp(simpanSemuaTabungan(body.goals || body.tabungan));
    if (action === 'save_all_budgets'   || action === 'simpan_anggaran')    return jsonResp(simpanSemuaAnggaran(body.budgets || body.anggaran));
    
    return jsonResp(tambahTransaksi(body));
  } catch(err) {
    return jsonResp({status:'error', pesan: 'Gagal parse JSON: ' + err.toString()});
  }
}

// ─── TRANSAKSI ───────────────────────────────
function getTransaksi() {
  const sheet = buatAtauAmbilSheet(SH_TRANSAKSI,
    ['Tanggal','Waktu','Tipe','Keterangan','Kategori','Jumlah','ID']);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  return data.slice(1).map(r => ({
    id:     r[6] || (r[3] + '_' + formatTanggal(r[0])),
    date:   formatTanggal(r[0]),
    time:   r[1],
    type:   r[2] === 'Pemasukan' ? 'income' : 'expense',
    desc:   r[3],
    cat:    r[4],
    icon:   '💸',
    amount: parseFloat(r[5]) || 0,
    synced: true,
  })).filter(t => t.date);
}

function tambahTransaksi(body) {
  const sheet = buatAtauAmbilSheet(SH_TRANSAKSI,
    ['Tanggal','Waktu','Tipe','Keterangan','Kategori','Jumlah','ID']);

  const data = sheet.getDataRange().getValues();
  for (let i = 1; i < data.length; i++) {
    if (formatTanggal(data[i][0]) == body.date &&
        data[i][3] == body.desc &&
        parseFloat(data[i][5]) == body.amount) return {status:'duplikat'};
  }

  const tipe = (body.type === 'income') ? 'Pemasukan' : 'Pengeluaran';
  const waktuWITA = getWaktuLokal(body.time);
  const txId = body.id ? String(body.id) : String(Date.now());
  sheet.appendRow([body.date, waktuWITA, tipe, body.desc, body.cat, body.amount, txId]);

  const baris = sheet.getLastRow();
  const warna = (body.type === 'income') ? WARNA_MASUK : WARNA_KELUAR;
  sheet.getRange(baris, 1, 1, 7).setBackground(warna);
  sheet.getRange(baris, 1, 1, 3).setHorizontalAlignment('center');
  sheet.getRange(baris, 4, 1, 1).setHorizontalAlignment('left');
  sheet.getRange(baris, 5, 1, 1).setHorizontalAlignment('center');
  sheet.getRange(baris, 6).setNumberFormat('"Rp "#,##0').setFontWeight('bold').setHorizontalAlignment('right').setFontSize(11);
  sheet.getRange(baris, 1, 1, 6).setFontSize(10).setVerticalAlignment('middle');
  sheet.setRowHeight(baris, 32);
  sheet.getRange(baris, 1, 1, 6).setBorder(true,true,true,true,true,true,'#2d4a2d',SpreadsheetApp.BorderStyle.SOLID);
  
  if (!sheet.isColumnHiddenByUser(7)) sheet.hideColumns(7);

  perbaruiRingkasan();
  return {status:'ok'};
}

function hapusTransaksi(id) {
  const sheet = buatAtauAmbilSheet(SH_TRANSAKSI,
    ['Tanggal','Waktu','Tipe','Keterangan','Kategori','Jumlah','ID']);
  const data = sheet.getDataRange().getValues();
  
  let terhapus = false;
  for (let i = data.length - 1; i >= 1; i--) {
    if (String(data[i][6]) === String(id)) {
      sheet.deleteRow(i + 1);
      terhapus = true;
      break; 
    }
  }
  
  // BUGFIX: Pastikan ringkasan terupdate begitu data dihapus
  if (terhapus) {
    perbaruiRingkasan();
    return {status:'ok'};
  }
  
  return {status:'tidak_ditemukan', pesan: 'ID tidak ditemukan di sheet'};
}

// ─── TABUNGAN ────────────────────────────────
function getTabungan() {
  const sheet = buatAtauAmbilSheet(SH_TABUNGAN,
    ['Nama','Target','Terkumpul','Sisa','Persen (%)','Deadline']);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  return data.slice(1).map(r => ({
    name:     r[0],
    icon:     '🎯',
    target:   parseFloat(r[1]) || 0,
    current:  parseFloat(r[2]) || 0,
    deadline: r[5] || '',
    color:    '#888',
  })).filter(g => g.name);
}

function simpanSemuaTabungan(tabungan) {
  if (!tabungan || !tabungan.length) return {status:'ok'};
  const sheet = buatAtauAmbilSheet(SH_TABUNGAN,
    ['Nama','Target','Terkumpul','Sisa','Persen (%)','Deadline']);

  if (sheet.getLastRow() > 1) sheet.deleteRows(2, sheet.getLastRow() - 1);

  tabungan.forEach(g => {
    const sisa   = (g.target || 0) - (g.current || 0);
    const persen = g.target > 0 ? Math.round((g.current / g.target) * 100) : 0;
    sheet.appendRow([g.name, g.target, g.current, sisa, persen, g.deadline || '']);
    const baris = sheet.getLastRow();
    sheet.getRange(baris, 1, 1, 6).setBackground(WARNA_TABUNG).setHorizontalAlignment('center');
    sheet.getRange(baris, 2, 1, 4).setNumberFormat('"Rp "#,##0').setHorizontalAlignment('right');
    sheet.getRange(baris, 5).setNumberFormat('0"%"').setHorizontalAlignment('center');
  });

  sheet.autoResizeColumns(1, 6);
  buatChartTabungan(sheet, tabungan);
  return {status:'ok'};
}

function buatChartTabungan(sheet, tabungan) {
  const charts = sheet.getCharts();
  charts.forEach(c => sheet.removeChart(c));

  if (tabungan.length === 0) return;

  sheet.getRange('H1').setValue('Nama');
  sheet.getRange('I1').setValue('Terkumpul');
  sheet.getRange('J1').setValue('Target');
  sheet.getRange('H1:J1').setBackground(WARNA_HEADER).setFontColor(WARNA_TEKS_H).setFontWeight('bold');

  tabungan.forEach((g, i) => {
    sheet.getRange(i + 2, 8).setValue(g.name);
    sheet.getRange(i + 2, 9).setValue(g.current || 0);
    sheet.getRange(i + 2, 10).setValue(g.target || 0);
  });

  const dataRange = sheet.getRange(1, 8, tabungan.length + 1, 3);
  const chart = sheet.newChart()
    .setChartType(Charts.ChartType.BAR)
    .addRange(dataRange)
    .setPosition(2, 14, 0, 0)
    .setOption('title', 'Progress Tabungan')
    .setOption('titleTextStyle', {color: '#1E3A1E', bold: true, fontSize: 14})
    .setOption('backgroundColor', '#F1F8E9')
    .setOption('legend', {position: 'bottom'})
    .setOption('colors', ['#4ade80', '#1E3A1E'])
    .setOption('hAxis', {format: 'Rp #,##0', title: 'Jumlah (Rp)'})
    .setOption('vAxis', {title: 'Nama Tabungan'})
    .setOption('width', 600)
    .setOption('height', Math.max(200, tabungan.length * 60 + 80))
    .build();

  sheet.insertChart(chart);
}

// ─── ANGGARAN ────────────────────────────────
function getAnggaran() {
  const sheet = buatAtauAmbilSheet(SH_ANGGARAN,
    ['Nama','Batas per Bulan']);
  const data = sheet.getDataRange().getValues();
  if (data.length <= 1) return [];
  return data.slice(1).map(r => ({
    name:  r[0],
    icon:  '💰',
    limit: parseFloat(r[1]) || 0,
    color: '#888',
  })).filter(b => b.name);
}

function simpanSemuaAnggaran(anggaran) {
  if (!anggaran || !anggaran.length) return {status:'ok'};
  const sheet = buatAtauAmbilSheet(SH_ANGGARAN,
    ['Nama','Batas per Bulan']);
  if (sheet.getLastRow() > 1) sheet.deleteRows(2, sheet.getLastRow() - 1);
  anggaran.forEach(b => {
    sheet.appendRow([b.name, b.limit]);
    const baris = sheet.getLastRow();
    sheet.getRange(baris, 1, 1, 2).setBackground(WARNA_ANGG).setHorizontalAlignment('center');
    sheet.getRange(baris, 2).setNumberFormat('"Rp "#,##0').setHorizontalAlignment('right');
  });
  sheet.autoResizeColumns(1, 2);
  return {status:'ok'};
}

// ─── RINGKASAN ───────────────────────────────
function perbaruiRingkasan() {
  const ss   = SpreadsheetApp.getActiveSpreadsheet();
  let ring   = ss.getSheetByName(SH_RINGKASAN);
  if (!ring) ring = ss.insertSheet(SH_RINGKASAN, 0);
  ring.clearContents();
  ring.clearFormats();

  const txSheet = ss.getSheetByName(SH_TRANSAKSI);
  if (!txSheet || txSheet.getLastRow() <= 1) return;

  const txData = txSheet.getDataRange().getValues().slice(1);
  const bulanan = {};

  txData.forEach(r => {
    const raw = r[0]; 
    let bln;
    if (raw instanceof Date) {
      bln = Utilities.formatDate(raw, 'Asia/Makassar', 'yyyy-MM');
    } else {
      const str = String(raw).trim();
      if (str.match(/^\d{4}-\d{2}/)) {
        bln = str.substring(0, 7);
      } else {
        bln = str.substring(0, 7);
      }
    }
    if (!bln || bln.length < 7) return;
    if (!bulanan[bln]) bulanan[bln] = {pemasukan:0, pengeluaran:0, jumlah:0};
    const nominal = parseFloat(r[5]) || 0; 
    if (r[2] === 'Pemasukan') bulanan[bln].pemasukan  += nominal;
    else                      bulanan[bln].pengeluaran += nominal;
    bulanan[bln].jumlah++;
  });

  const headers = ['Bulan','Pemasukan','Pengeluaran','Selisih','Jml Transaksi','Status','Terakhir Diperbarui'];
  ring.appendRow(headers);
  const hRange = ring.getRange(1, 1, 1, 7);
  hRange.setBackground(WARNA_HEADER).setFontColor(WARNA_TEKS_H).setFontWeight('bold').setFontSize(11);
  ring.setFrozenRows(1);

  const bulanUrut = Object.keys(bulanan).sort();
  let totMasuk = 0, totKeluar = 0, totJml = 0;

  bulanUrut.forEach(bln => {
    const b   = bulanan[bln];
    const sel = b.pemasukan - b.pengeluaran;
    totMasuk  += b.pemasukan;
    totKeluar += b.pengeluaran;
    totJml    += b.jumlah;

    const status  = sel >= 0 ? '✅ Untung' : '❌ Tekor';
    const skrg    = new Date();
    const waktu   = Utilities.formatDate(skrg, 'Asia/Makassar', 'dd-MM-yyyy HH:mm');

    const parts2    = bln.split('-');
    const thn2      = parts2[0];
    const bln2      = parseInt(parts2[1]);
    const namaBulan = getNamaBulan(bln2) + ' ' + thn2;

    ring.appendRow([namaBulan, b.pemasukan, b.pengeluaran, sel, b.jumlah, status, waktu]);
    const baris = ring.getLastRow();
    const warna = sel >= 0 ? WARNA_MASUK : WARNA_KELUAR;
    ring.getRange(baris, 1, 1, 7).setBackground(warna).setHorizontalAlignment('center');
    ring.getRange(baris, 2, 1, 4).setNumberFormat('"Rp "#,##0').setHorizontalAlignment('right');
    ring.getRange(baris, 6)
      .setFontColor(sel >= 0 ? '#1B5E20' : '#B71C1C')
      .setFontWeight('bold').setHorizontalAlignment('center');
  });

  ring.appendRow(['TOTAL', totMasuk, totKeluar, totMasuk - totKeluar, totJml, '', '']);
  const totBaris = ring.getLastRow();
  ring.getRange(totBaris, 1, 1, 7)
    .setBackground('#0F1A0F').setFontColor(WARNA_TEKS_H)
    .setFontWeight('bold').setFontSize(11).setHorizontalAlignment('center');
  ring.getRange(totBaris, 2, 1, 4).setNumberFormat('"Rp "#,##0').setHorizontalAlignment('right');

  ring.setColumnWidth(1, 140);
  ring.setColumnWidth(2, 150);
  ring.setColumnWidth(3, 150);
  ring.setColumnWidth(4, 150);
  ring.setColumnWidth(5, 120);
  ring.setColumnWidth(6, 100);
  ring.setColumnWidth(7, 180);

  ring.getRange(1, 1, ring.getLastRow(), 1).setHorizontalAlignment('center');
  ring.getRange(1, 5, ring.getLastRow(), 3).setHorizontalAlignment('center');

  buatChartRingkasan(ring, bulanUrut, bulanan);
}

function buatChartRingkasan(sheet, bulanUrut, bulanan) {
  const charts = sheet.getCharts();
  charts.forEach(c => sheet.removeChart(c));
  if (bulanUrut.length === 0) return;

  sheet.getRange('I1').setValue('Bulan');
  sheet.getRange('J1').setValue('Pemasukan');
  sheet.getRange('K1').setValue('Pengeluaran');
  sheet.getRange('I1:K1').setBackground(WARNA_HEADER).setFontColor(WARNA_TEKS_H).setFontWeight('bold');

  bulanUrut.forEach((bln, i) => {
    const parts = bln.split('-');
    const thn   = parts[0];
    const bln2  = parseInt(parts[1]);
    sheet.getRange(i + 2, 9).setValue(getNamaBulan(bln2) + ' ' + thn);
    sheet.getRange(i + 2, 10).setValue(bulanan[bln].pemasukan);
    sheet.getRange(i + 2, 11).setValue(bulanan[bln].pengeluaran);
  });

  const dataRange = sheet.getRange(1, 9, bulanUrut.length + 1, 3);
  const chart = sheet.newChart()
    .setChartType(Charts.ChartType.COLUMN)
    .addRange(dataRange)
    .setPosition(2, 13, 0, 0)
    .setOption('title', 'Pemasukan vs Pengeluaran per Bulan')
    .setOption('titleTextStyle', {color: '#1E3A1E', bold: true, fontSize: 14})
    .setOption('backgroundColor', '#F1F8E9')
    .setOption('legend', {position: 'bottom'})
    .setOption('colors', ['#4ade80', '#f87171'])
    .setOption('vAxis', {format: 'Rp #,##0', title: 'Jumlah (Rp)'})
    .setOption('hAxis', {title: 'Bulan'})
    .setOption('width', 600)
    .setOption('height', 350)
    .build();

  sheet.insertChart(chart);
}

// ─── HELPER ──────────────────────────────────
function getNamaBulan(n) {
  const nama = ['','Januari','Februari','Maret','April','Mei','Juni',
                   'Juli','Agustus','September','Oktober','November','Desember'];
  return nama[n] || '';
}

function formatHeader(sheet, cols) {
  const h = sheet.getRange(1, 1, 1, cols);
  h.setBackground(WARNA_HEADER)
   .setFontColor(WARNA_TEKS_H)
   .setFontWeight('bold')
   .setFontSize(11)
   .setHorizontalAlignment('center')
   .setVerticalAlignment('middle');
  sheet.setRowHeight(1, 36);
  sheet.setFrozenRows(1);
}

function formatUlangSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();

  const trx = ss.getSheetByName(SH_TRANSAKSI);
  if (trx) {
    const lastRow = trx.getLastRow();
    formatHeader(trx, 7);

    trx.setColumnWidth(1, 110); 
    trx.setColumnWidth(2, 110); 
    trx.setColumnWidth(3, 110); 
    trx.setColumnWidth(4, 220); 
    trx.setColumnWidth(5, 160); 
    trx.setColumnWidth(6, 150); 
    trx.setColumnWidth(7, 50);  

    if (lastRow > 1) {
      const rows = lastRow - 1;
      trx.getRange(2, 1, rows, 7).setFontSize(10).setVerticalAlignment('middle');
      trx.setRowHeightsForced(2, rows, 32);

      trx.getRange(2, 1, rows, 1).setHorizontalAlignment('center'); 
      trx.getRange(2, 2, rows, 1).setHorizontalAlignment('center'); 
      trx.getRange(2, 3, rows, 1).setHorizontalAlignment('center'); 
      trx.getRange(2, 4, rows, 1).setHorizontalAlignment('left');   
      trx.getRange(2, 5, rows, 1).setHorizontalAlignment('center'); 
      trx.getRange(2, 6, rows, 1).setNumberFormat('"Rp "#,##0')
         .setFontWeight('bold').setHorizontalAlignment('right');     

      for (let i = 2; i <= lastRow; i++) {
        const tipe = trx.getRange(i, 3).getValue();
        trx.getRange(i, 1, 1, 6).setBackground(tipe === 'Pemasukan' ? WARNA_MASUK : WARNA_KELUAR);
      }

      trx.getRange(1, 1, lastRow, 6)
         .setBorder(true, true, true, true, true, true, '#2d4a2d', SpreadsheetApp.BorderStyle.SOLID);
    }

    trx.hideColumns(7);
  }

  const tab = ss.getSheetByName(SH_TABUNGAN);
  if (tab) {
    const lastRow = tab.getLastRow();
    formatHeader(tab, 6);

    tab.setColumnWidth(1, 200); 
    tab.setColumnWidth(2, 150); 
    tab.setColumnWidth(3, 150); 
    tab.setColumnWidth(4, 150); 
    tab.setColumnWidth(5, 100); 
    tab.setColumnWidth(6, 130); 

    if (lastRow > 1) {
      const rows = lastRow - 1;
      tab.getRange(2, 1, rows, 6).setFontSize(10).setVerticalAlignment('middle');
      tab.setRowHeightsForced(2, rows, 32);

      tab.getRange(2, 1, rows, 1).setHorizontalAlignment('left').setFontWeight('bold');  
      tab.getRange(2, 2, rows, 3).setNumberFormat('"Rp "#,##0').setHorizontalAlignment('right'); 
      tab.getRange(2, 5, rows, 1).setNumberFormat('0"%"').setHorizontalAlignment('center').setFontWeight('bold'); 
      tab.getRange(2, 6, rows, 1).setHorizontalAlignment('center'); 

      for (let i = 2; i <= lastRow; i++) {
        const pct = tab.getRange(i, 5).getValue();
        const warna = pct >= 100 ? WARNA_MASUK : WARNA_TABUNG;
        tab.getRange(i, 1, 1, 6).setBackground(warna);
      }
      tab.getRange(1, 1, lastRow, 6)
         .setBorder(true, true, true, true, true, true, '#2d4a2d', SpreadsheetApp.BorderStyle.SOLID);
    }
  }

  const ang = ss.getSheetByName(SH_ANGGARAN);
  if (ang) {
    const lastRow = ang.getLastRow();
    formatHeader(ang, 2);

    ang.setColumnWidth(1, 220); 
    ang.setColumnWidth(2, 160); 

    if (lastRow > 1) {
      const rows = lastRow - 1;
      ang.getRange(2, 1, rows, 2).setFontSize(10).setVerticalAlignment('middle');
      ang.setRowHeightsForced(2, rows, 32);

      ang.getRange(2, 1, rows, 1).setHorizontalAlignment('left').setFontWeight('bold');
      ang.getRange(2, 2, rows, 1).setNumberFormat('"Rp "#,##0')
         .setHorizontalAlignment('right').setFontWeight('bold');

      for (let i = 2; i <= lastRow; i++) {
        ang.getRange(i, 1, 1, 2).setBackground(WARNA_ANGG);
      }
      ang.getRange(1, 1, lastRow, 2)
         .setBorder(true, true, true, true, true, true, '#2d4a2d', SpreadsheetApp.BorderStyle.SOLID);
    }
  }

  perbaruiRingkasan();

  return { status: 'ok', message: 'Semua sheet berhasil diformat' };
}

function buatAtauAmbilSheet(nama, headers) {
  const ss    = SpreadsheetApp.getActiveSpreadsheet();
  let sheet   = ss.getSheetByName(nama);
  if (!sheet) {
    sheet = ss.insertSheet(nama);
    sheet.appendRow(headers);
    const hRange = sheet.getRange(1, 1, 1, headers.length);
    hRange.setBackground(WARNA_HEADER).setFontColor(WARNA_TEKS_H)
      .setFontWeight('bold').setFontSize(11).setHorizontalAlignment('center');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  }
  return sheet;
}

function formatTanggal(val) {
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Makassar', 'yyyy-MM-dd');
  }
  return String(val);
}

function getWaktuLokal(timeStr) {
  try {
    const now = new Date();
    const wib = Utilities.formatDate(now, 'Asia/Makassar', 'HH:mm');
    return wib + ' WITA';
  } catch(e) {
    return timeStr || '';
  }
}

function jsonResp(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}
