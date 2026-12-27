# Catatan: Cara Kerja Skor Analysis Checklist

Dokumen ini menjelaskan perhitungan skor yang dihasilkan perintah `sat check`
dan fungsi pustaka `analyzeChecklist(store)` di `src/checklist.js`. Tujuannya
agar angka skor dapat ditafsirkan, bukan sekadar dilihat.

## Ringkasan

- Checklist terdiri dari **14 pemeriksaan** (4 requirement, 5 use case, 5 ERD).
- Setiap pemeriksaan bersifat **lulus/gagal** dengan **bobot** tetap.
- Skor = `Math.round(earned / total * 100)`, yaitu persentase bobot yang lulus.
- Total bobot saat ini adalah **90**, lalu dinormalisasi menjadi skala 0-100.
  Artinya satu poin bobot bernilai sekitar 1,11 poin skor.

## Daftar Pemeriksaan dan Bobot

| ID | Pemeriksaan | Bobot | Lulus bila |
| --- | --- | --- | --- |
| REQ-01 | Minimal satu requirement terdokumentasi | 10 | `requirements.length > 0` |
| REQ-02 | Functional dan non-functional tercakup | 5 | ada minimal satu dari tiap tipe |
| REQ-03 | Setiap requirement punya prioritas MoSCoW valid | 5 | semua `priority` termasuk `must/should/could/wont` |
| REQ-04 | Setiap requirement punya actor pemilik | 5 | semua `actor` terisi |
| UC-01 | Minimal satu actor terdefinisi | 5 | `actors.length > 0` |
| UC-02 | Minimal satu use case terdokumentasi | 10 | `useCases.length > 0` |
| UC-03 | Setiap use case punya main flow | 5 | semua `mainFlow` berisi |
| UC-04 | Setiap use case terhubung ke requirement | 5 | semua `requirementIds` berisi |
| UC-05 | Semua tautan requirement pada use case valid | 5 | setiap id ada di daftar requirement |
| ERD-01 | Minimal satu entity terdefinisi | 10 | `entities.length > 0` |
| ERD-02 | Setiap entity punya atribut | 5 | semua `attributes` berisi |
| ERD-03 | Setiap entity punya primary key | 5 | ada atribut dengan flag `pk` |
| ERD-04 | Minimal satu relation terdefinisi | 5 | `relations.length > 0` |
| ERD-05 | Struktur ERD valid | 10 | `validateErd(store).valid` benar |

## Konversi Nilai ke Huruf

| Skor | Huruf |
| --- | --- |
| >= 90 | A |
| >= 75 | B |
| >= 60 | C |
| >= 40 | D |
| < 40 | E |

## Contoh Pemakaian

```js
import { analyzeChecklist } from './src/checklist.js';

const report = analyzeChecklist(store);
console.log(report.score, report.grade); // 78 'B'
console.log(`${report.passed}/${report.checks.length} pemeriksaan lulus`);

for (const item of report.checks.filter((c) => !c.passed)) {
  console.log(`[${item.id}] ${item.label} (bobot ${item.weight})`);
}
```

Lewat CLI, laporan ringkas ditampilkan sebagai:

```bash
sat check
# Analysis checklist: 86/100 (grade B) - 12/14 checks passed
```

## Checklist Menulis Requirement yang Baik

- [ ] Setiap requirement punya `--title` yang jelas dan `--description` singkat.
- [ ] Isi `--type` (`functional` atau `non-functional`) untuk semua requirement.
- [ ] Tetapkan `--priority` MoSCoW dan `--actor` pemilik pada tiap requirement.
- [ ] Hubungkan use case ke requirement dengan `--req REQ-xxx` agar UC-04 dan UC-05 lulus.
- [ ] Beri setiap entity atribut `pk` dan minimal satu relation agar ERD-03 dan ERD-04 lulus.

## Catatan

- Pemeriksaan yang bergantung pada daftar kosong (mis. REQ-03, UC-03) sengaja
  mensyaratkan daftar tidak kosong, sehingga project kosong tidak mendapat
  nilai huruf tinggi secara keliru.
- Bobot dapat berubah bila `src/checklist.js` disunting; angka di tabel di atas
  mengikuti versi file saat dokumen ini ditulis.
