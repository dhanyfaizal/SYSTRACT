// Materi yang benar-benar dipelajari peserta: punya lampiran, tautan, atau slide (SPA).
// Baris materi tanpa isi (mis. pengganti pertemuan UTS/UAS "Evaluasi materi pertemuan 1-7")
// tidak tampil di ruang belajar peserta dan tidak dihitung syarat sertifikat di server
// (ajukan_sertifikat). Aturan ini harus sama dengan keduanya.
export function materiPunyaIsi(m) {
  if (!m) return false
  if (Array.isArray(m.attachments) && m.attachments.length > 0) return true
  if (m.webview_link) return true
  return m.webslide_content != null
}
