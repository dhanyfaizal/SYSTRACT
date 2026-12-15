// Jendela "Tinjau progres" peserta (varian A): empat angka ringkas, tab Materi/Evaluasi/Tugas,
// dan panel validasi sertifikat di kanan. Penyimpanan nilai & validasi tetap di SertifikatTab.
import { useState } from 'react'
import { X, CheckCircle2, Circle } from 'lucide-react'
import { groupMaterialsIntoModules } from '@/lib/modules'
import { BATAS_LULUS } from '@/lib/nilaiAkhir'

const angka = (v) => (v === null || v === undefined ? '—' : Number(v).toLocaleString('id-ID'))
const STATUS = {
  validated: { teks: 'Sertifikat terbit', fg: '#047857', bg: '#d1fae5' },
  pending: { teks: 'Menunggu keputusan Anda', fg: '#92400e', bg: '#fef3c7' },
  returned: { teks: 'Dikembalikan untuk revisi', fg: '#b91c1c', bg: '#fee2e2' },
  unvalidated: { teks: 'Syarat belum lengkap', fg: '#475569', bg: '#f1f5f9' },
}

function Kartu({ label, nilai, ket, persen }) {
  return (
    <div style={{ border: '1px solid var(--gray-200)', borderRadius: 12, padding: '12px 14px' }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--gray-500)', textTransform: 'uppercase', letterSpacing: '.5px' }}>{label}</div>
      <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--gray-900)', marginTop: 4 }}>{nilai}</div>
      {persen !== undefined ? (
        <div style={{ height: 6, background: 'var(--gray-100)', borderRadius: 99, marginTop: 8, overflow: 'hidden' }}>
          <div style={{ width: `${persen}%`, height: '100%', background: persen >= 100 ? '#059669' : '#d97706' }} />
        </div>
      ) : (
        <div style={{ fontSize: 12, color: 'var(--gray-500)', marginTop: 4 }}>{ket}</div>
      )}
    </div>
  )
}

function Syarat({ ok, children }) {
  return (
    <li style={{ display: 'flex', gap: 8, alignItems: 'flex-start', fontSize: 13, color: 'var(--gray-700)' }}>
      {ok ? <CheckCircle2 size={16} color="#059669" style={{ flexShrink: 0, marginTop: 1 }} /> : <Circle size={16} color="#d97706" style={{ flexShrink: 0, marginTop: 1 }} />}
      <span>{children}</span>
    </li>
  )
}

export default function TinjauProgres({
  siswa, materials, progress, exams, examAnswers, assignments, submissions,
  taskGrading, setTaskGrading, onSimpanNilai, onKembalikanTugas,
  certNotes, setCertNotes, onValidasi, onPerbaruiNilai, savingCert, onTutup, rekap, nilaiSertifikat,
}) {
  const [tab, setTab] = useState('materi')
  const sid = siswa.student_id
  const status = STATUS[siswa.certificate_status || 'unvalidated'] || STATUS.unvalidated

  const sudahBaca = (m) => progress.some((p) => p.student_id === sid && p.material_id === m.id)
  const materiSelesai = materials.filter(sudahBaca).length
  const nilaiUjian = (ex) => {
    const ans = examAnswers.filter((a) => a.student_id === sid && a.exam_id === ex.id)
    return ans.length ? Math.max(...ans.map((a) => a.score || 0)) : null
  }
  const lulus = (ex) => (nilaiUjian(ex) ?? 0) >= (ex.passing_grade ?? BATAS_LULUS)
  const ujianLulus = exams.filter(lulus).length
  const kirimanDari = (a) => submissions.find((s) => s.student_id === sid && s.assignment_id === a.id)
  const terkirim = assignments.filter((a) => kirimanDari(a)).length
  const dinilai = assignments.filter((a) => kirimanDari(a)?.status === 'graded').length
  const modul = groupMaterialsIntoModules(materials)

  const syaratMateri = materials.length > 0 && materiSelesai === materials.length
  const syaratUjian = exams.length > 0 && ujianLulus === exams.length
  const syaratTugas = dinilai === assignments.length
  // Alasan dari server; penerbitan tetap diperiksa ulang di sana.
  const kurang = rekap?.kurang || []
  const batasNilai = rekap?.batas_lulus ?? BATAS_LULUS
  const terbit = siswa.certificate_status === 'validated'
  const nilaiBeda = terbit && rekap?.nilai != null && Number(nilaiSertifikat ?? -1) !== Number(rekap.nilai)

  const tombolTab = (kunci, teks) => (
    <button
      type="button"
      role="tab"
      aria-selected={tab === kunci}
      onClick={() => setTab(kunci)}
      style={{ border: tab === kunci ? 'none' : '1px solid var(--gray-200)', background: tab === kunci ? 'var(--indigo-600)' : 'var(--surface, #fff)', color: tab === kunci ? '#fff' : 'var(--gray-700)', fontWeight: 600, fontSize: 13, borderRadius: 8, padding: '8px 14px', cursor: 'pointer' }}
    >{teks}</button>
  )

  return (
    <div role="dialog" aria-modal="true" aria-label={`Tinjau progres ${siswa.student?.full_name || 'peserta'}`} style={{ position: 'fixed', inset: 0, background: 'rgba(15,23,42,.45)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: 16 }}>
      <div className="card animate-fade-in" style={{ width: '100%', maxWidth: 1060, height: 'min(88vh, 820px)', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden', borderRadius: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '16px 22px', borderBottom: '1px solid var(--gray-200)', flexWrap: 'wrap' }}>
          <div style={{ width: 40, height: 40, borderRadius: '50%', background: 'var(--indigo-50)', color: 'var(--indigo-700)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, overflow: 'hidden', flexShrink: 0 }}>
            {siswa.student?.avatar_url ? <img src={siswa.student.avatar_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : (siswa.student?.full_name?.[0] || '?')}
          </div>
          <div style={{ flex: '1 1 200px', minWidth: 0 }}>
            <div style={{ fontSize: 17, fontWeight: 800, color: 'var(--gray-900)' }}>{siswa.student?.full_name || 'Peserta'}</div>
            <div style={{ fontSize: 12, color: 'var(--gray-500)' }}>NIM {siswa.student?.nim || '—'}</div>
          </div>
          <span style={{ fontSize: 12, fontWeight: 700, color: status.fg, background: status.bg, borderRadius: 99, padding: '5px 12px' }}>{status.teks}</span>
          <button type="button" className="btn btn-ghost btn-icon btn-sm" aria-label="Tutup" onClick={onTutup}><X size={16} /></button>
        </div>

        {/* Layar sempit: seluruh isi digulir bersama; layar lebar: hanya daftar kiri yang digulir. */}
        <style>{'@media (max-width: 760px){.tinjau-isi{overflow-y:auto}.tinjau-badan{flex:none!important}.tinjau-daftar{overflow:visible!important}.tinjau-panel{max-width:none!important}}'}</style>
        <div className="tinjau-isi" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: 12, padding: '14px 22px' }}>
          <Kartu label="Materi" nilai={`${materiSelesai} / ${materials.length}`} persen={materials.length ? Math.round((materiSelesai / materials.length) * 100) : 0} />
          <Kartu label="Evaluasi" nilai={`${ujianLulus} / ${exams.length} lulus`} ket={exams.map((ex) => `${ex.title?.replace(/^Evaluasi\s*/i, '') || 'Ujian'} ${nilaiUjian(ex) ?? '–'}`).join(' · ') || 'Tidak ada evaluasi'} />
          <Kartu label="Tugas" nilai={`${dinilai} / ${assignments.length} dinilai`} ket={terkirim < assignments.length ? `${assignments.length - terkirim} belum dikirim` : 'Semua sudah dikirim'} />
          <Kartu label="Nilai akhir" nilai={angka(rekap?.nilai)} ket={`batas lulus ${angka(batasNilai)}`} />
          <Kartu label="Sertifikat" nilai={terbit ? 'Terbit' : siswa.certificate_status === 'pending' ? 'Diajukan' : siswa.certificate_status === 'returned' ? 'Revisi' : 'Belum'} ket={status.teks} />
        </div>

        <div className="tinjau-badan" style={{ flex: 1, display: 'flex', gap: 16, padding: '0 22px 18px', minHeight: 0, flexWrap: 'wrap' }}>
          <div style={{ flex: '999 1 480px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10, minHeight: 0, maxHeight: '100%' }}>
            <div role="tablist" style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {tombolTab('materi', `Materi ${materiSelesai}/${materials.length}`)}
              {tombolTab('evaluasi', `Evaluasi ${ujianLulus}/${exams.length}`)}
              {tombolTab('tugas', `Tugas (${assignments.length})`)}
            </div>
            <div className="tinjau-daftar" style={{ flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 10, paddingRight: 4 }}>
              {tab === 'materi' && (
                <>
                  {modul.map((m) => {
                    const selesai = m.items.filter(sudahBaca).length
                    return (
                      <div key={m.id} style={{ border: '1px solid var(--gray-200)', borderRadius: 12, padding: '12px 14px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ flex: 1, fontSize: 14, fontWeight: 700, color: 'var(--gray-900)' }}>{m.name}</span>
                          <span style={{ fontSize: 12, fontWeight: 700, color: selesai === m.items.length ? '#047857' : '#b45309' }}>{selesai}/{m.items.length}{selesai === m.items.length ? ' ✓' : ''}</span>
                        </div>
                        <ul style={{ listStyle: 'none', margin: '8px 0 0', padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: '4px 14px' }}>
                          {m.items.map((it) => {
                            const ok = sudahBaca(it)
                            return (
                              <li key={it.id} title={it.title} style={{ display: 'flex', gap: 6, alignItems: 'center', fontSize: 12, color: ok ? 'var(--gray-700)' : 'var(--gray-400)', minWidth: 0 }}>
                                {ok ? <CheckCircle2 size={13} color="#059669" style={{ flexShrink: 0 }} /> : <Circle size={13} style={{ flexShrink: 0 }} />}
                                <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{it.title}</span>
                              </li>
                            )
                          })}
                        </ul>
                      </div>
                    )
                  })}
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--gray-500)', background: 'var(--gray-50)', borderRadius: 10, padding: '10px 12px' }}>
                    Pertemuan UTS dan UAS dinilai di tab <strong>Evaluasi</strong>, jadi tidak dihitung sebagai materi.
                  </p>
                </>
              )}

              {tab === 'evaluasi' && (exams.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--gray-500)' }}>Belum ada evaluasi yang diterbitkan.</p>
              ) : exams.map((ex) => {
                const nilai = nilaiUjian(ex)
                const ok = lulus(ex)
                return (
                  <div key={ex.id} style={{ display: 'flex', alignItems: 'center', gap: 12, border: '1px solid var(--gray-200)', borderRadius: 12, padding: '12px 14px' }}>
                    <span style={{ flex: 1, fontSize: 14, fontWeight: 600 }}>{ex.title}</span>
                    <span style={{ fontSize: 12, color: 'var(--gray-500)' }}>batas lulus {ex.passing_grade ?? BATAS_LULUS}</span>
                    <span style={{ fontSize: 14, fontWeight: 800, minWidth: 92, textAlign: 'right', color: nilai === null ? 'var(--gray-400)' : ok ? '#047857' : '#b91c1c' }}>{nilai === null ? 'Belum ujian' : `${nilai} · ${ok ? 'Lulus' : 'Belum lulus'}`}</span>
                  </div>
                )
              }))}

              {tab === 'tugas' && (assignments.length === 0 ? (
                <p style={{ margin: 0, fontSize: 13, color: 'var(--gray-500)' }}>Kursus ini tidak memiliki tugas.</p>
              ) : assignments.map((a) => {
                const sub = kirimanDari(a)
                const g = taskGrading[sub?.id] || {}
                return (
                  <div key={a.id} style={{ border: '1px solid var(--gray-200)', borderRadius: 12, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>{a.title}</span>
                      {sub?.webview_link && <a href={sub.webview_link} target="_blank" rel="noreferrer" style={{ fontSize: 12, fontWeight: 600 }}>{sub.file_name || 'Buka kiriman'} ↗</a>}
                      <span style={{ fontSize: 12, fontWeight: 700, color: !sub ? 'var(--danger)' : sub.status === 'graded' ? '#047857' : sub.status === 'revision' ? '#b45309' : 'var(--indigo-700)' }}>
                        {!sub ? 'Belum dikirim' : sub.status === 'graded' ? `Nilai ${sub.grade}` : sub.status === 'revision' ? 'Diminta revisi' : 'Belum dinilai'}
                      </span>
                    </div>
                    {sub && (
                      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
                        <label style={{ width: 90, fontSize: 11, color: 'var(--gray-500)' }}>
                          Nilai (maks {a.max_score})
                          <input type="number" min={0} max={a.max_score} className="input" style={{ padding: '6px 8px', fontSize: 13, marginTop: 2 }}
                            value={g.grade ?? (sub.status === 'graded' ? sub.grade : '')}
                            onChange={(e) => setTaskGrading((p) => ({ ...p, [sub.id]: { ...p[sub.id], grade: e.target.value } }))} />
                        </label>
                        <label style={{ flex: '1 1 200px', fontSize: 11, color: 'var(--gray-500)' }}>
                          Catatan untuk peserta
                          <input type="text" placeholder="Beri catatan…" className="input" style={{ padding: '6px 8px', fontSize: 13, marginTop: 2 }}
                            value={g.feedback ?? (sub.feedback || '')}
                            onChange={(e) => setTaskGrading((p) => ({ ...p, [sub.id]: { ...p[sub.id], feedback: e.target.value } }))} />
                        </label>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => onSimpanNilai(sub, a)}>Simpan</button>
                        <button type="button" className="btn btn-secondary btn-sm" style={{ color: '#b91c1c', borderColor: '#fecaca' }} onClick={() => onKembalikanTugas(sub)}>Kembalikan</button>
                      </div>
                    )}
                  </div>
                )
              }))}
            </div>
          </div>

          <div className="tinjau-panel" style={{ flex: '1 1 300px', maxWidth: 360, border: '1px solid var(--gray-200)', borderRadius: 14, padding: 16, display: 'flex', flexDirection: 'column', gap: 12, background: 'var(--gray-50)', overflowY: 'auto' }}>
            <h4 style={{ margin: 0, fontSize: 14, fontWeight: 800, color: 'var(--indigo-700)' }}>Validasi sertifikat</h4>
            <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <Syarat ok={syaratMateri}>Semua materi selesai dibaca ({materiSelesai}/{materials.length})</Syarat>
              <Syarat ok={syaratUjian}>Evaluasi lulus (≥ {BATAS_LULUS}) · {ujianLulus}/{exams.length}</Syarat>
              <Syarat ok={syaratTugas}>Semua tugas dinilai ({dinilai}/{assignments.length}{terkirim < assignments.length ? `, ${assignments.length - terkirim} belum dikirim` : ''})</Syarat>
              <Syarat ok={(rekap?.nilai ?? 0) >= batasNilai}>Nilai akhir minimal {angka(batasNilai)} · {angka(rekap?.nilai)}</Syarat>
              <Syarat ok={terbit}>{status.teks}</Syarat>
            </ul>
            <label htmlFor="catatan-sertifikat" style={{ fontSize: 12, fontWeight: 700, color: 'var(--gray-700)' }}>Catatan untuk peserta</label>
            <textarea id="catatan-sertifikat" rows={5} className="input" placeholder="Apresiasi kelulusan, atau instruksi revisi (wajib bila dikembalikan)…" style={{ fontSize: 13, resize: 'vertical' }} value={certNotes} onChange={(e) => setCertNotes(e.target.value)} />
            <div style={{ flex: 1 }} />
            {terbit && (
              <div style={{ fontSize: 12, color: 'var(--gray-700)', display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span>Nilai tercetak di sertifikat: <strong>{angka(nilaiSertifikat)}</strong></span>
                {nilaiBeda && (
                  <button type="button" className="btn btn-secondary btn-sm" style={{ justifyContent: 'center' }} disabled={savingCert || kurang.length > 0} onClick={onPerbaruiNilai}>
                    Perbarui nilai sertifikat menjadi {angka(rekap.nilai)}
                  </button>
                )}
              </div>
            )}
            {kurang.length > 0 && <p id="alasan-sertifikat" style={{ margin: 0, fontSize: 12, color: '#b45309' }}>Belum bisa {terbit ? 'diperbarui' : 'diterbitkan'}: {kurang.join(', ')}.</p>}
            {!terbit && <button type="button" className="btn btn-primary" aria-describedby={kurang.length ? 'alasan-sertifikat' : undefined} onClick={() => onValidasi('validated')} disabled={savingCert || kurang.length > 0} style={{ background: '#059669', borderColor: '#059669', fontWeight: 700, gap: 6, justifyContent: 'center' }}>
              <CheckCircle2 size={15} /> Setujui &amp; terbitkan sertifikat
            </button>}
            <button type="button" className="btn btn-secondary" onClick={() => onValidasi('returned')} disabled={savingCert} style={{ color: '#b91c1c', borderColor: '#fecaca', fontWeight: 600, justifyContent: 'center' }}>
              Kembalikan untuk revisi
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  )
}
