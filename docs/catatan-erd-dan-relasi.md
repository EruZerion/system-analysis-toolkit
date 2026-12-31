# Catatan: Model ERD, Atribut, dan Relasi

Dokumen ini menjelaskan aturan yang diterapkan `src/erd.js` saat Anda menambah
entity maupun relation, serta apa saja yang diperiksa ulang oleh
`validateErd(store)`. Semua contoh memakai CLI `sat` dan data proyek biasa
(`--data ./data`).

## Ringkasan

- Entity memiliki `name` unik (perbandingan tanpa membedakan huruf besar/kecil)
  dan daftar `attributes`.
- Atribut menyimpan `name`, `type`, `pk`, `fk`, dan `nullable`.
- Relation menghubungkan dua entity yang **sudah ada** dengan kardinalitas
  `1:1`, `1:N`, atau `N:M`.
- Masalah struktural ditolak saat data ditambahkan; `validateErd` memeriksa
  ulang seluruh dokumen dan mengembalikan semua temuan sekaligus.
- Id dibuat berurutan per koleksi: `ENT-001`, `REL-001`, dan seterusnya.

## Atribut Entity

Atribut dapat ditulis sebagai string `name:type[:flags]` atau sebagai objek
`{ name, type, pk, fk, nullable }`.

| Flag (bentuk string) | Efek |
| --- | --- |
| `pk` | `pk: true` (primary key) |
| `fk` | `fk: true` (foreign key) |
| `not-null` | `nullable: false` |
| `required` | `nullable: false` (alias `not-null`) |
| tanpa flag | `nullable: true` (default) |

Catatan penting:

- Token `nullable` **tidak** dikenali di bentuk string; nilai default-nya memang
  sudah `true`. Untuk menyatakan nullable secara eksplisit, gunakan bentuk objek.
- `name` dan `type` wajib diisi. Atribut tanpa nama atau tipe ditolak dengan
  pesan seperti `Attribute #2 name is required`.
- Nama atribut harus unik **di dalam satu entity**, juga tanpa membedakan huruf
  besar/kecil: `Duplicate attribute "id" on entity "Book"`.

## Menambah Entity dan Relation

```bash
sat add-entity --name Book \
  --attr "id:integer:pk" \
  --attr "title:string:not-null" \
  --attr "author_id:integer:fk"

sat add-entity --name Loan \
  --attr "id:integer:pk" \
  --attr "book_id:integer:fk"

sat add-relation --from Loan --to Book --cardinality N:M --label contains
```

Aturan yang ditegakkan saat menulis:

| Aturan | Pesan bila dilanggar |
| --- | --- |
| Nama entity tidak boleh kosong | `Entity name is required` |
| Nama entity unik (case-insensitive) | `Entity "Book" already exists` |
| Kardinalitas harus `1:1`, `1:N`, atau `N:M` | `Invalid cardinality "1:M". Expected one of: 1:1, 1:N, N:M` |
| Relation duplikat (from+to+kardinalitas sama) ditolak | `Relation Loan -> Book (N:M) already exists` |
| Entity yang masih direferensikan relation tidak bisa dihapus | `Cannot remove entity "Book": referenced by 1 relation(s)` |

`--from` dan `--to` boleh berisi nama entity atau id (`ENT-001`), dan
pencariannya case-insensitive (`getEntity`). Relation selalu menyimpan **nama
kanonik** entity, bukan id. Karena itu tidak ada operasi rename entity: nama
yang sudah dipakai relation akan tetap seperti saat relation dibuat.

## Validasi Ulang dengan `validateErd`

`validateErd(store)` mengembalikan `{ valid, errors }`. Ia memeriksa:

1. Nama entity kosong.
2. Entity duplikat (case-insensitive).
3. Relation dengan source entity yang tidak dikenal.
4. Relation dengan target entity yang tidak dikenal.
5. Relation dengan kardinalitas tidak valid.

```js
import { Store } from './src/store.js';
import { validateErd } from './src/erd.js';

const store = await new Store('./data').load();
const { valid, errors } = validateErd(store);

if (!valid) {
  errors.forEach((message) => console.error('-', message));
}
```

Perlu dicatat: `validateErd` hanya memeriksa struktur entity dan relation di
atas. Kelengkapan atribut (misalnya setiap entity punya primary key) dinilai
terpisah oleh analysis checklist (`sat check`), bukan oleh validator ini.

## Checklist

- [ ] Nama entity unik dan tidak hanya berbeda huruf besar/kecil.
- [ ] Setiap entity punya minimal satu atribut dengan flag `pk`.
- [ ] Kolom penghubung diberi flag `fk` pada entity yang merujuk.
- [ ] Kolom wajib diisi memakai `not-null` atau `required`.
- [ ] Kardinalitas relation benar-benar `1:1`, `1:N`, atau `N:M`.
- [ ] Kedua entity relation sudah dibuat sebelum `add-relation`.
- [ ] Jalankan `sat check` dan pastikan `ERD-05` (struktur valid) lulus.
