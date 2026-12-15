// Laporan kelayakan sertifikat untuk peserta (varian A): status, empat angka ringkas,
// lalu rincian per modul yang bisa dibuka. Pratinjau sertifikat dikirim sebagai children.
import { useState } from 'react'
import { FileDown, Loader2, Lock, Link2, ChevronRight, ChevronDown } from 'lucide-react'
import toast from 'react-hot-toast'
import { formatJam } from '@/lib/bebanBelajar'
import { urlVerifikasi } from '@/lib/sertifikat'

const tanggal = (v) => (v ? new Date(v).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '')
const BATAS_LULUS = 70

const BANNER = {
  validated: { bg: '#ecfdf5', border: '#a7f3d0', fg: '#065f46', bulat: '#059669', ikon: '✓', judul: 'Sertifikat sudah terbit' },
  pending: { bg: '#fffbeb', border: '#fde68a', fg: '#92400e', bulat: '#d97706', ikon: '…', judul: 'Menunggu validasi instruktur' },
  returned: { bg: '#fef2f2', border: '#fecaca', fg: '#991b1b', bulat: '#dc2626', ikon: '↩', judul: 'Dikembalikan untuk revisi' },
  unvalidated: { bg: '#f8fafc', border: '#e2e8f0', fg: '#334155', bulat: '#64748b', ikon: '!', judul: 'Persyaratan belum lengkap' },
}

function Kartu({ label, nilai, ket, selesai }) {
  return (
    <div className="card" style={{ padding: '14px 16px' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '.5px' }}>{label}</div>
      <div style={{ fontSize: 24, fontWeight: 800, color: 'var(--gray-900)', marginTop: 4 }}>{nilai}</div>
      <div style={{ fontSize: 12, marginTop: 2, color: selesai ? '#047857' : 'var(--gray-500)' }}>{ket}</div>
    </div>
  )
}

/**
 * @param {object[]} modul  [{ id, name, items }] dari silabus peserta (materi & ujian per modul)
 * @param {Function} selesaiMateri (item) => boolean
 * @param {object}   nilaiUjian    { [examId]: nilai tertinggi }
 */
export default function LaporanKelayakan({
  course, status, catatan, sertifikat, modul, selesaiMateri, nilaiUjian,
  tugas, pengumpulan, mengunduhPdf, onUnduhPdf, onCetak, children,
}) {
  const [terbuka, setTerbuka] = useState({})
  const s = BANNER[status] || BANNER.unvalidated
  const valid = status === 'validated'

  const semua = modul.flatMap((m) => m.items)
  const materi = semua.filter((i) => i.type === 'materi')
  const ujian = semua.filter((i) => i.type === 'ujian')
  const materiSelesai = materi.filter(selesaiMateri).length
  const lulus = (i) => (nilaiUjian[i.data.id] || 0) >= (i.data.passing_grade ?? BATAS_LULUS)
  const ujianLulus = ujian.filter(lulus).length
  const terkirim = tugas.filter((a) => pengumpulan[a.id]).length
  const dinilai = tugas.filter((a) => pengumpulan[a.id]?.status === 'graded').length
  const jamPerNama = Object.fromEntries((Array.isArray(sertifikat?.rincian) ? sertifikat.rincian : []).map((r) => [r.nama, r.menit]))

  async function salinTautan() {
    try {
      await navigator.clipboard.writeText(urlVerifikasi(sertifikat.certificate_code))
      toast.success('Tautan verifikasi disalin')
    } catch {
      toast.error('Gagal menyalin tautan')
    }
  }

  const baris = modul.map((m) => {
    const mat = m.items.filter((i) => i.type === 'materi')
    const uj = m.items.filter((i) => i.type === 'ujian')
    const selesai = mat.filter(selesaiMateri).length
    const isi = uj.length && !mat.length
      ? uj.map((i) => (nilaiUjian[i.data.id] ? `Nilai ${nilaiUjian[i.data.id]}` : 'Belum ujian')).join(' · ')
      : `${selesai}/${mat.length} materi`
    const tuntas = mat.every(selesaiMateri) && uj.every(lulus)
    return { ...m, isi, tuntas, statusTeks: tuntas ? (uj.length && !mat.length ? 'Lulus ✓' : 'Selesai ✓') : 'Belum selesai' }
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, padding: '6px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px' }}>
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800, color: 'var(--gray-950)' }}>Sertifikat kompetensi</h2>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--gray-500)' }}>{course?.name}{course?.credits ? ` · ${course.credits} SKS` : ''}</p>
        </div>
        {valid ? (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {sertifikat?.certificate_code && (
              <button className="btn btn-secondary btn-sm" onClick={salinTautan} style={{ gap: 6 }}><Link2 size={14} /> Salin tautan verifikasi</button>
            )}
            <button className="btn btn-secondary btn-sm" onClick={onCetak}>Cetak</button>
            <button className="btn btn-primary btn-sm" onClick={onUnduhPdf} disabled={mengunduhPdf} style={{ gap: 6 }}>
              {mengunduhPdf ? <Loader2 size={14} style={{ animation: 'spin .8s linear infinite' }} /> : <FileDown size={14} />} Unduh PDF
            </button>
          </div>
        ) : (
          <button className="btn btn-secondary btn-sm" disabled style={{ gap: 6, opacity: 0.6, cursor: 'not-allowed' }} title="Bisa diunduh setelah divalidasi instruktur">
            <Lock size={14} /> Unduh setelah divalidasi
          </button>
        )}
      </div>

      <div role="status" style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 14, background: s.bg, border: `1px solid ${s.border}`, borderRadius: 14, padding: '14px 18px', color: s.fg }}>
        <div aria-hidden="true" style={{ width: 40, height: 40, borderRadius: '50%', background: s.bulat, color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, fontWeight: 800, flexShrink: 0 }}>{s.ikon}</div>
        <div style={{ flex: '1 1 220px', minWidth: 0, overflowWrap: 'anywhere' }}>
          <div style={{ fontSize: 15, fontWeight: 800 }}>{s.judul}</div>
          <div style={{ fontSize: 13, marginTop: 2, lineHeight: 1.5 }}>
            {valid && `No. ${sertifikat?.certificate_code || '…'}${sertifikat?.issued_at ? ` · terbit ${tanggal(sertifikat.issued_at)}` : ''}`}
            {status === 'pending' && 'Progres dan tugas Anda sedang ditinjau instruktur. Sertifikat bisa diunduh setelah disetujui.'}
            {status === 'returned' && 'Instruktur meminta perbaikan sebelum sertifikat bisa divalidasi.'}
            {(!status || status === 'unvalidated') && `Selesaikan semua materi, lulus evaluasi (nilai ≥ ${BATAS_LULUS}), dan kumpulkan semua tugas. Sertifikat diajukan otomatis setelah semuanya lengkap.`}
          </div>
          {status === 'returned' && catatan && (
            <div style={{ marginTop: 8, background: '#fff', border: `1px solid ${s.border}`, borderRadius: 8, padding: '8px 12px', fontSize: 13, color: 'var(--gray-700)' }}>
              <strong style={{ color: s.fg }}>Catatan instruktur:</strong> {catatan}
            </div>
          )}
        </div>
        {valid && children && <a href="#pratinjau-sertifikat" style={{ fontSize: 13, fontWeight: 700, color: s.fg, whiteSpace: 'nowrap' }}>Lihat sertifikat →</a>}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
        <Kartu label="Materi" nilai={`${materiSelesai} / ${materi.length}`} ket={materiSelesai === materi.length ? 'Selesai dibaca' : `${materi.length - materiSelesai} belum dibaca`} selesai={materiSelesai === materi.length} />
        <Kartu label="Evaluasi" nilai={`${ujianLulus} / ${ujian.length}`} ket={ujian.length ? ujian.map((i) => `${i.data.title?.replace(/^Evaluasi\s*/i, '') || 'Ujian'} ${nilaiUjian[i.data.id] ?? '–'}`).join(' · ') : 'Tidak ada evaluasi'} selesai={ujianLulus === ujian.length} />
        <Kartu label="Tugas" nilai={`${terkirim} / ${tugas.length}`} ket={tugas.length === 0 ? 'Tidak ada tugas' : dinilai === tugas.length ? 'Semua dinilai' : `${dinilai} sudah dinilai`} selesai={terkirim === tugas.length} />
        <Kartu label="Jam belajar" nilai={sertifikat?.total_menit ? `${formatJam(sertifikat.total_menit)} jam` : '—'} ket={sertifikat?.total_menit ? 'Tercetak di sertifikat' : 'Dihitung saat sertifikat terbit'} selesai={!!sertifikat?.total_menit} />
      </div>

      <div className="card" style={{ padding: '6px 0' }}>
        <h3 style={{ margin: 0, fontSize: 14, fontWeight: 800, padding: '12px 18px 8px', color: 'var(--gray-900)' }}>Rincian per modul</h3>
        {baris.map((m) => (
          <div key={m.id} style={{ borderTop: '1px solid var(--gray-100)' }}>
            <button
              type="button"
              aria-expanded={!!terbuka[m.id]}
              onClick={() => setTerbuka((t) => ({ ...t, [m.id]: !t[m.id] }))}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit', flexWrap: 'wrap' }}
            >
              {terbuka[m.id] ? <ChevronDown size={16} color="var(--gray-400)" /> : <ChevronRight size={16} color="var(--gray-400)" />}
              <span style={{ flex: '1 1 220px', fontSize: 14, fontWeight: 600, color: 'var(--gray-800)' }}>{m.name}</span>
              <span style={{ fontSize: 12, color: 'var(--gray-500)', minWidth: 110 }}>{m.isi}</span>
              <span style={{ fontSize: 12, color: 'var(--gray-500)', minWidth: 60, textAlign: 'right' }}>{jamPerNama[m.name] ? `${formatJam(jamPerNama[m.name])} jam` : ''}</span>
              <span style={{ fontSize: 12, fontWeight: 700, minWidth: 96, textAlign: 'right', color: m.tuntas ? '#047857' : '#b45309' }}>{m.statusTeks}</span>
            </button>
            {terbuka[m.id] && (
              <ul style={{ listStyle: 'none', margin: 0, padding: '0 18px 12px 46px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {m.items.map((i) => {
                  const ok = i.type === 'materi' ? selesaiMateri(i) : lulus(i)
                  return (
                    <li key={i.id} style={{ display: 'flex', gap: 10, fontSize: 13 }}>
                      <span style={{ flex: 1, color: 'var(--gray-600)' }}>{i.label}</span>
                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', color: ok ? '#047857' : 'var(--gray-400)' }}>
                        {i.type === 'materi' ? (ok ? 'Selesai dibaca ✓' : 'Belum dibaca') : (nilaiUjian[i.data.id] ? `Nilai ${nilaiUjian[i.data.id]}${ok ? ' ✓' : ''}` : 'Belum ujian')}
                      </span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        ))}
        {tugas.length > 0 && (
          <div style={{ borderTop: '1px solid var(--gray-100)' }}>
            <button
              type="button"
              aria-expanded={!!terbuka.__tugas}
              onClick={() => setTerbuka((t) => ({ ...t, __tugas: !t.__tugas }))}
              style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 12, padding: '12px 18px', background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', font: 'inherit', color: 'inherit', flexWrap: 'wrap' }}
            >
              {terbuka.__tugas ? <ChevronDown size={16} color="var(--gray-400)" /> : <ChevronRight size={16} color="var(--gray-400)" />}
              <span style={{ flex: '1 1 220px', fontSize: 14, fontWeight: 600, color: 'var(--gray-800)' }}>Tugas & proyek</span>
              <span style={{ fontSize: 12, color: 'var(--gray-500)', minWidth: 110 }}>{terkirim}/{tugas.length} dikirim</span>
              <span style={{ fontSize: 12, color: 'var(--gray-500)', minWidth: 60, textAlign: 'right' }}>{jamPerNama['Tugas & proyek'] ? `${formatJam(jamPerNama['Tugas & proyek'])} jam` : ''}</span>
              <span style={{ fontSize: 12, fontWeight: 700, minWidth: 96, textAlign: 'right', color: dinilai === tugas.length ? '#047857' : '#b45309' }}>{dinilai === tugas.length ? 'Dinilai ✓' : terkirim === tugas.length ? 'Menunggu nilai' : 'Belum lengkap'}</span>
            </button>
            {terbuka.__tugas && (
              <ul style={{ listStyle: 'none', margin: 0, padding: '0 18px 12px 46px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {tugas.map((a) => {
                  const sub = pengumpulan[a.id]
                  const teks = !sub ? 'Belum dikirim' : sub.status === 'graded' ? `Dinilai ${sub.grade}` : sub.status === 'revision' ? 'Perlu revisi' : 'Menunggu nilai'
                  return (
                    <li key={a.id} style={{ display: 'flex', gap: 10, fontSize: 13, alignItems: 'center' }}>
                      <span style={{ flex: 1, color: 'var(--gray-600)' }}>{a.title}</span>
                      {sub?.webview_link && <a href={sub.webview_link} target="_blank" rel="noreferrer" style={{ fontSize: 12 }}>Buka ↗</a>}
                      <span style={{ fontWeight: 600, whiteSpace: 'nowrap', color: sub?.status === 'graded' ? '#047857' : sub ? '#b45309' : 'var(--danger)' }}>{teks}</span>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )}
      </div>

      {valid && children && (
        <div id="pratinjau-sertifikat" style={{ marginTop: 8 }}>
          <h3 style={{ fontSize: 14, fontWeight: 800, color: 'var(--gray-900)', margin: '0 0 12px' }}>Pratinjau sertifikat</h3>
          {children}
        </div>
      )}
    </div>
  )
}
