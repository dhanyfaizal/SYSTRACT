import { BarChart2, Download } from 'lucide-react'
import { Link } from 'react-router-dom'
import { supabase } from '@/lib/supabase'
import { muatRekapNilai, muatBobot, teksBobot } from '@/lib/nilaiAkhir'
import { gradeColor, gradeLetter } from './shared'
import { useKursusDiampu, useDataKursus } from './useDataKursus'


// Matriks nilai satu kursus: peserta × (tugas, progres, ujian). Nilai akhir diambil dari server,
// sama dengan halaman Nilai Akhir dan sertifikat.
async function muatMatriks(cid) {
  const [enrRes, tugasRes, ujianRes, rekap, bobot] = await Promise.all([
    supabase.from('enrollments')
      .select('student:profiles!student_id(id, full_name, nim)').eq('course_id', cid).eq('status', 'approved'),
    supabase.from('assignments')
      .select('id, title, max_score, submissions(student_id, grade, status)')
      .eq('course_id', cid).order('created_at'),
    supabase.from('exams')
      .select('id, title, type, exam_mode, exam_answers(student_id, score, submitted_at)')
      .eq('course_id', cid).eq('is_published', true).order('start_at'),
    muatRekapNilai(cid),
    muatBobot(cid),
  ])
  for (const r of [enrRes, tugasRes, ujianRes]) if (r.error) throw r.error
  const enrollments = enrRes.data, assignments = tugasRes.data, exams = ujianRes.data

  // Peserta yang pendaftarannya disetujui, urut nama.
  const students = (enrollments || []).map(e => e.student).filter(Boolean)
    .sort((x, y) => (x.full_name || '').localeCompare(y.full_name || '', 'id'))

  const tugasCols = (assignments || []).map(a => ({
    key: 'tugas_' + a.id, label: a.title, max: a.max_score, kind: 'tugas',
    dataByStudent: Object.fromEntries((a.submissions || []).filter(s => s.status === 'graded').map(s => [s.student_id, s.grade]))
  }))
  const ujianCols = (exams || []).map(e => {
    const byStudent = {}
    ;(e.exam_answers || []).filter(x => x.submitted_at).forEach(x => {
      if (byStudent[x.student_id] === undefined || (x.score ?? -1) > (byStudent[x.student_id] ?? -1))
        byStudent[x.student_id] = x.score
    })
    return { key: 'ujian_' + e.id, label: e.title, kind: 'ujian', max: 100, dataByStudent: byStudent }
  })
  const progresCol = {
    key: 'progres', label: 'Progres belajar', max: 100, kind: 'progres',
    dataByStudent: Object.fromEntries(Object.values(rekap).map(r => [r.student_id, r.progres])),
  }

  return { students, kolom: [...tugasCols, progresCol, ...ujianCols], rekap, bobot }
}

export default function RekapTab({ userId }) {
  const { courses, courseId, setCourseId } = useKursusDiampu(userId)
  const rekap = useDataKursus(courseId, muatMatriks)
  const matrix = rekap.loading ? null : rekap.data
  const loading = rekap.loading

  function exportCSV() {
    if (!matrix) return
    const { students, kolom, rekap } = matrix
    const kutip = v => `"${String(v ?? '').replace(/"/g, '""')}"`
    const header = ['NIM','Nama', ...kolom.map(c => kutip(c.label)), 'Nilai Akhir','Grade'].join(',')
    const rows = students.map(s => {
      const r = rekap[s.id]
      return [s.nim||'', kutip(s.full_name), ...kolom.map(c => c.dataByStudent[s.id] ?? ''), r?.nilai ?? '', r?.huruf ?? ''].join(',')
    })
    const csv  = [header, ...rows].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    const course = courses.find(c => c.id === courseId)
    a.href = url; a.download = `Rekap_${course?.code||'Nilai'}.csv`; a.click()
    URL.revokeObjectURL(url)
  }

  const { students = [], kolom = [], rekap: nilaiPeserta = {}, bobot } = matrix || {}

  return (
    <div>
      {/* Toolbar */}
      <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:16, flexWrap:'wrap' }}>
        <select className="input" style={{ maxWidth:300 }} value={courseId} onChange={e => setCourseId(e.target.value)}>
          {courses.map(c => <option key={c.id} value={c.id}>{c.code} – {c.name}</option>)}
        </select>
        <button className="btn btn-secondary btn-sm" onClick={exportCSV} disabled={!matrix||loading}
          style={{ display:'flex', alignItems:'center', gap:6 }}>
          <Download size={14}/> Ekspor CSV
        </button>
      </div>

      {bobot && (
        <p style={{ margin:'0 0 14px', fontSize:12, color:'var(--gray-500)' }}>
          Nilai akhir: {teksBobot(bobot)}. Ubah bobot di halaman <Link to="/nilai-akhir">Nilai Akhir</Link>.
        </p>
      )}
      {!loading && rekap.galat && (
        <div role="alert" className="card" style={{ padding:20, fontSize:13, color:'#b91c1c' }}>
          Rekap gagal dimuat.{' '}
          <button type="button" className="btn btn-secondary btn-sm" onClick={rekap.muatUlang}>Coba lagi</button>
        </div>
      )}

      {loading && <div className="spinner" style={{ margin:'40px auto' }}/>}

      {!loading && matrix && (
        <>
          {students.length === 0 ? (
            <div className="empty-state card" style={{ padding:40 }}>
              <BarChart2 size={32} color="var(--gray-200)"/>
              <p className="empty-state-text">Belum ada mahasiswa terdaftar</p>
            </div>
          ) : (
            <div className="card" style={{ overflow:'auto' }}>
              <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
                <thead>
                  <tr style={{ background:'var(--gray-50)' }}>
                    <th style={{ padding:'10px 14px', textAlign:'left', fontWeight:700, color:'var(--gray-500)', borderBottom:'1px solid var(--gray-200)', position:'sticky', left:0, background:'var(--gray-50)', whiteSpace:'nowrap', minWidth:170 }}>Mahasiswa</th>
                    {kolom.map(c => (
                      <th key={c.key} style={{
                        padding:'10px 10px', textAlign:'center', fontWeight:700, color:'var(--gray-500)',
                        borderBottom:'1px solid var(--gray-200)', whiteSpace:'nowrap',
                        background: 'var(--gray-50)'
                      }}>
                        <div style={{ fontSize:11 }}>
                          {c.label}
                        </div>
                        <div style={{ fontSize:9, fontWeight:500, color:'var(--gray-400)', marginTop:1 }}>
                          {c.kind==='tugas'?'Tugas':c.kind==='progres'?'Otomatis':'Ujian'}
                        </div>
                      </th>
                    ))}
                    <th style={{ padding:'10px 10px', textAlign:'center', fontWeight:700, color:'var(--indigo-700)', borderBottom:'1px solid var(--gray-200)', borderLeft:'2px solid var(--gray-200)', background:'#eef2ff', whiteSpace:'nowrap' }}>
                      Nilai Akhir
                    </th>
                    <th style={{ padding:'10px 10px', textAlign:'center', fontWeight:700, color:'var(--indigo-700)', borderBottom:'1px solid var(--gray-200)', background:'#eef2ff', whiteSpace:'nowrap' }}>
                      Grade
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {students.map((s, si) => {
                    const final  = nilaiPeserta[s.id]?.nilai ?? null
                    const fStr   = final !== null ? Number(final).toFixed(1) : null
                    const grade  = gradeLetter(final)
                    const rowBg  = si%2===0 ? '#fff' : 'var(--gray-50)'
                    return (
                      <tr key={s.id} style={{ background: rowBg }}>
                        <td style={{ padding:'10px 14px', borderBottom:'1px solid var(--gray-100)', position:'sticky', left:0, background: rowBg }}>
                          <div style={{ fontWeight:600, color:'var(--gray-800)' }}>{s.full_name}</div>
                          <div style={{ fontSize:10, color:'var(--gray-400)', marginTop:1 }}>{s.nim}</div>
                        </td>
                        {kolom.map((c, ci) => {
                          const v = c.dataByStudent[s.id]
                          return (
                            <td key={ci} style={{ padding:'10px', textAlign:'center', borderBottom:'1px solid var(--gray-100)' }}>
                              {v !== undefined && v !== null
                                ? <span style={{ fontWeight:700, color: gradeColor(Number(v)/c.max*100) }}>{v}</span>
                                : <span style={{ color:'var(--gray-300)' }}>–</span>}
                            </td>
                          )
                        })}
                        <td style={{ padding:'10px', textAlign:'center', borderBottom:'1px solid var(--gray-100)', borderLeft:'2px solid var(--gray-200)', background: si%2===0?'#f5f3ff':'#ede9fe' }}>
                          {fStr ? <span style={{ fontWeight:800, fontSize:15, color: gradeColor(final) }}>{fStr}</span>
                                : <span style={{ color:'var(--gray-300)' }}>–</span>}
                        </td>
                        <td style={{ padding:'10px', textAlign:'center', borderBottom:'1px solid var(--gray-100)', background: si%2===0?'#f5f3ff':'#ede9fe' }}>
                          {fStr ? (
                            <span style={{ fontWeight:800, fontSize:13, padding:'3px 10px', borderRadius:99, background: gradeColor(final)+'22', color: gradeColor(final) }}>
                              {grade}
                            </span>
                          ) : <span style={{ color:'var(--gray-300)' }}>–</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Legend */}
          <div style={{ display:'flex', gap:12, marginTop:12, fontSize:11, color:'var(--gray-500)', flexWrap:'wrap', alignItems:'center' }}>
            <span style={{ color:'#16a34a', fontWeight:700 }}>■ A ≥80</span>
            <span style={{ color:'#22c55e', fontWeight:700 }}>■ AB 75–79</span>
            <span style={{ color:'#3b82f6', fontWeight:700 }}>■ B 70–74</span>
            <span style={{ color:'#6366f1', fontWeight:700 }}>■ BC 65–69</span>
            <span style={{ color:'#ca8a04', fontWeight:700 }}>■ C 60–64</span>
            <span style={{ color:'#f97316', fontWeight:700 }}>■ CD 55–59</span>
            <span style={{ color:'#dc2626', fontWeight:700 }}>■ D 45–54</span>
            <span style={{ color:'#991b1b', fontWeight:700 }}>■ E &lt;45</span>
            <span>· – = belum dikerjakan atau belum dinilai (dihitung 0)</span>
          </div>
        </>
      )}
    </div>
  )
}
