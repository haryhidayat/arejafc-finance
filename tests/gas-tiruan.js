/* Tiruan kecil layanan Google Apps Script, untuk menjalankan Kode.gs di Node atau browser. */
(function (root) {
  'use strict';
  // Keterbatasan: hanya meniru perilaku yang dipakai Kode.gs, bukan seluruh layanan Google.
  function buatGas(alat) {
    const props = {}, cache = {}, berkas = {}, buku = {}, email = [], pemicu = [];
    let jam = null, nomor = 0;
    const kini = () => jam ? jam() : Date.now();
    const id = (p) => p + (++nomor);
    const uuid = () => 'xxxxxxxx-xxxx-4xxx-axxx-xxxxxxxxxxxx'.replace(/x/g, () => alat.acak().toString(16));
    function Sheet(nama) {
      const sel = []; let maks = 1000;
      return {
        _sel: sel, getName: () => nama, getLastRow: () => sel.length, getMaxRows: () => maks,
        insertRowsAfter: (_, n) => { maks += n; }, setFrozenRows() {},
        getDataRange: () => ({ getValues: () => sel.map((r) => r.slice()) }),
        getRange: (b, k, nb, nk) => {
          const r = {
            setNumberFormats: () => r, setFontWeight: () => r,
            setValues: (v) => {
              if (v.length !== nb || v[0].length !== nk) throw new Error('Ukuran range tidak cocok');
              v.forEach((isi, i) => {
                if (isi.some((x) => /^=/.test(String(x)))) throw new Error('Rumus tertulis ke sheet');
                while (sel.length < b + i) sel.push([]);
                sel[b - 1 + i] = isi.slice();
              });
              return r;
            }
          };
          return r;
        }
      };
    }
    function File(blob) {
      const f = { _id: id('file'), _sampah: false, getId: () => f._id, getBlob: () => blob, setTrashed: (x) => { f._sampah = x; }, moveTo() {} };
      berkas[f._id] = f; return f;
    }
    function Folder() {
      const f = { _id: id('folder'), getId: () => f._id, createFolder: Folder, createFile: File };
      berkas[f._id] = f; return f;
    }
    const blob = (isi, tipe, nama) => {
      const b = { _isi: isi, _nama: nama, getBytes: () => isi, getContentType: () => tipe, getAs: (t) => blob(isi, t, nama), setName: (n) => { b._nama = n; return b; } };
      return b;
    };
    const cacheApi = {
      get: (k) => cache[k] && cache[k].sampai > kini() ? cache[k].v : null,
      put: (k, v, d) => { if (v.length > 102400) throw new Error('Argument too large'); cache[k] = { v, sampai: kini() + d * 1000 }; },
      remove: (k) => { delete cache[k]; }
    };
    return {
      _: { props, cache, berkas, buku, email, pemicu, aturJam: (f) => { jam = f; } },
      PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => k in props ? props[k] : null, setProperty: (k, v) => { props[k] = String(v); } }) },
      CacheService: { getScriptCache: () => cacheApi },
      LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock() {} }) },
      SpreadsheetApp: {
        flush() {}, openById: (i) => buku[i],
        create: () => {
          let sheets = [Sheet('Sheet1')];
          const b = {
            _id: id('buku'), getId: () => b._id, getUrl: () => 'https://contoh/' + b._id, setSpreadsheetTimeZone() {},
            getSheets: () => sheets.slice(), getSheetByName: (n) => sheets.find((s) => s.getName() === n) || null,
            insertSheet: (n) => { const s = Sheet(n); sheets.push(s); return s; },
            deleteSheet: (s) => { sheets = sheets.filter((x) => x !== s); }
          };
          buku[b._id] = b; berkas[b._id] = { moveTo() {} }; return b;
        }
      },
      DriveApp: { createFolder: Folder, getFolderById: (i) => berkas[i], getFileById: (i) => { if (!berkas[i]) throw new Error('Tidak ada'); return berkas[i]; } },
      MailApp: { sendEmail: (m) => { email.push(m); } },
      Session: { getEffectiveUser: () => ({ getEmail: () => 'pemilik@contoh.test' }) },
      ScriptApp: {
        getProjectTriggers: () => pemicu.slice(), deleteTrigger: (t) => { pemicu.splice(pemicu.indexOf(t), 1); },
        newTrigger: (fn) => { const t = { getHandlerFunction: () => fn }; const b = { timeBased: () => b, onMonthDay: () => b, atHour: () => b, inTimezone: () => b, create: () => { pemicu.push(t); return t; } }; return b; }
      },
      ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ setMimeType: () => ({ getContent: () => t }) }) },
      Utilities: {
        DigestAlgorithm: { SHA_256: 1 }, Charset: { UTF_8: 1 }, getUuid: uuid,
        computeDigest: (_, s) => alat.digest(s), base64EncodeWebSafe: (b) => alat.enc(b).replace(/\+/g, '-').replace(/\//g, '_'),
        base64Encode: alat.enc, base64Decode: alat.dec, newBlob: blob,
        formatDate: (d, tz, pola) => {
          const w = new Date((d.getTime ? d.getTime() : d) + 7 * 3600e3).toISOString();
          return pola === 'yyyy-MM-dd' ? w.slice(0, 10) : /SSS/.test(pola) ? w.slice(0, 23) : w.slice(0, 19);
        }
      }
    };
  }
  if (typeof module !== 'undefined') module.exports = buatGas; else root.buatGas = buatGas;
})(typeof window === 'undefined' ? globalThis : window);
