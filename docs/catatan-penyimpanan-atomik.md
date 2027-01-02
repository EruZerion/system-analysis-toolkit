# Catatan: Penyimpanan Atomik dan Versi Skema (`src/store.js`)

## Ringkasan

Toolkit ini menyimpan seluruh proyek dalam satu dokumen JSON, `project.json`,
di dalam direktori data. `src/store.js` bertanggung jawab atas lokasi file,
migrasi versi skema, dan penulisan atomik sehingga proses yang berhenti di
tengah jalan tidak meninggalkan file setengah tertulis.

## Lokasi data

| Sumber | Nilai |
|---|---|
| Default | `./data` relatif terhadap direktori kerja |
| Environment | `SAT_DATA_DIR` |
| Opsi CLI | `--data <dir>` |
| Nama file | `project.json` (`STORE_FILENAME`) |

Urutan prioritas ditentukan pemanggil: `bin/cli.js` memakai `--data` bila ada,
selain itu `defaultDataDir()` yang membaca `SAT_DATA_DIR` lalu jatuh ke
`<cwd>/data`.

```bash
SAT_DATA_DIR=~/analysis/library sat list
sat list --data ./my-project
```

## Struktur dokumen

`createEmptyStore()` menghasilkan dokumen awal:

```json
{
  "schemaVersion": 1,
  "project": { "name": "Untitled Project", "description": "" },
  "requirements": [],
  "actors": [],
  "useCases": [],
  "entities": [],
  "relations": []
}
```

Lima koleksi wajib (`STORE_KEYS`) adalah `requirements`, `actors`,
`useCases`, `entities`, dan `relations`.

## Migrasi saat memuat

`migrateStore(raw)` dijalankan setiap kali `load()` dan `save()`:

| Kondisi input | Hasil |
|---|---|
| Bukan objek JSON (null, array, string) | `Error: Data store must be a JSON object` |
| `schemaVersion` tidak ada | Dianggap versi `0`, lalu dimigrasi ke versi 1 |
| Versi `0` (tanpa versi) | Diisi default v1, `schemaVersion` menjadi `1` |
| Versi `1` | Dipakai apa adanya |
| Versi > `SCHEMA_VERSION` | Ditolak: `Unsupported schema version ...` |
| Versi bukan bilangan bulat / negatif | `Error: Invalid schema version ...` |
| Koleksi hilang atau bukan array | Diganti `[]` |
| `project` hilang | Diisi `{ name: 'Untitled Project', description: '' }` |

Dokumen dari versi yang lebih baru sengaja ditolak agar data tidak rusak oleh
toolkit yang lebih lama.

## Penulisan atomik

`Store.save()` menulis ke file sementara di direktori yang sama, lalu
`rename()` menimpa target:

```text
.project.json.<pid>.<timestamp>.<random>.tmp   →   project.json
```

`rename` pada filesystem yang sama bersifat atomik: pembaca melihat isi lama
atau isi baru, tidak pernah campuran. Jika penulisan gagal, file sementara
dihapus dan error diteruskan.

Pemakaian lewat API:

```js
import { Store } from './src/store.js';

const store = new Store('./data');
await store.init({ name: 'Library System' });   // gagal bila sudah ada

await store.update((data) => {
  data.requirements.push({
    id: 'REQ-001', title: 'Members can borrow books',
    type: 'functional', priority: 'must', status: 'approved', actor: 'Member',
  });
});
```

`init()` menolak menimpa dokumen yang sudah ada. `update()` melakukan
load → mutasi → save dalam satu pemanggilan.

## Batasan penting

- `update()` bukan transaksi ber-lock. Dua proses yang menulis bersamaan bisa
  saling menimpa (last write wins). Untuk skrip paralel, gunakan direktori data
  terpisah atau lock eksternal.
- Atomik hanya menjamin isi file tidak setengah jadi, bukan durability penuh:
  tidak ada `fsync` eksplisit sebelum `rename`.
- File sementara berada di direktori data yang sama, jadi jangan menaruh
  direktori data di filesystem yang berbeda dari target akhir.
- Jangan menurunkan `schemaVersion` secara manual; ubah `SCHEMA_VERSION` dan
  tambahkan cabang migrasi di `migrateStore()` bila bentuk data berubah.

## Checklist kontributor

- [ ] Semua perubahan data lewat `Store`, bukan menulis `project.json` langsung.
- [ ] Setiap perubahan bentuk dokumen disertai kenaikan `SCHEMA_VERSION` dan
      cabang migrasi.
- [ ] Jalankan `node --test` (termasuk `test/store.test.js`) setelah mengubah
      `store.js`.
- [ ] Uji kasus file tidak ada, JSON rusak, dan versi skema lebih baru.
- [ ] Cadangkan `project.json` sebelum bereksperimen dengan migrasi.
