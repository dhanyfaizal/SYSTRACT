import { useState } from 'react'
import { Award } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import toast from 'react-hot-toast'
import Sk from '@/components/ui/Skeleton'
import { useKursusDiampu, useDataKursus } from './useDataKursus'
import { materiPunyaIsi } from '@/lib/materiBelajar'
import TinjauProgres from './TinjauProgres'
import { muatRekapNilai } from '@/lib/nilaiAkhir'

// Semua data yang dibutuhkan untuk menilai kelayakan sertifikat peserta satu kursus.
async function muatDataKelas(cid) {
  try {
    const [enrRes, matRes, assignRes, examRes, sertRes, rekap] = await Promise.all([
      supabase.from('enrollments').select('*, student:profiles!student_id(id, full_name, nim, avatar_url)').eq('course_id', cid).eq('status', 'approved'),
      supabase.from('materials').select('*').eq('course_id', cid),
      supabase.from('assignments').select('*').eq('course_id', cid),
      supabase.from('exams').select('*').eq('course_id', cid).eq('is_published', true),
      supabase.from('certificates').select('student_id, score').eq('course_id', cid).is('revoked_at', null),
      muatRekapNilai(cid),
    ])

    const assigns = assignRes.data || []
    const exms = examRes.data || []
    const assignIds = assigns.map(a => a.id)
    const examIds = exms.map(e => e.id)

    const [progRes, subRes, exAnsRes] = await Promise.all([
      supabase.from('course_progress').select('*').eq('course_id', cid),
      assignIds.length > 0 ? supabase.from('submissions').select('*').in('assignment_id', assignIds) : Promise.resolve({ data: [] }),
      examIds.length > 0 ? supabase.from('exam_answers').select('*').in('exam_id', examIds) : Promise.resolve({ data: [] })
    ])

    return {
      enrollments: enrRes.data || [],
      materials: matRes.data || [],
      progress: progRes.data || [],
      assignments: assigns,
      submissions: subRes.data || [],
      exams: exms,
      examAnswers: exAnsRes.data || [],
      rekap,
      nilaiSertifikat: Object.fromEntries((sertRes.data || []).map(c => [c.student_id, c.score])),
    }
  } catch (err) {
    toast.error('Gagal memuat data kelas')
    throw err
  }
}



/* ─────────────────────────────────────────────────────────── */
/*  TAB: VALIDASI SERTIFIKAT                                   */
/* ─────────────────────────────────────────────────────────── */
export default function SertifikatTab({ userId }) {
  const { courses, courseId: selectedCourse, setCourseId: setSelectedCourse, siap } = useKursusDiampu(userId)
  const kelas = useDataKursus(selectedCourse, muatDataKelas)
  const loading = !siap || kelas.loading
  const { enrollments = [], materials: semuaMateri = [], progress = [], assignments = [], submissions = [], exams = [], examAnswers = [], rekap = {}, nilaiSertifikat = {} } = kelas.data || {}
  // Hanya materi yang dipelajari peserta (sama dengan ruang belajar & syarat sertifikat di server);
  // pertemuan UTS/UAS dinilai lewat bagian Evaluasi.
  const materials = semuaMateri.filter(materiPunyaIsi)
  const idMateri = new Set(materials.map(m => m.id))
  const loadClassData = () => kelas.muatUlang()

  const [activeStudent, setActiveStudent] = useState(null)
  const [certNotes, setCertNotes] = useState('')
  const [savingCert, setSavingCert] = useState(false)
  const [taskGrading, setTaskGrading] = useState({})

  async function saveTaskGrade(sub, assignment) {
    const g = taskGrading[sub.id] || {}
    const grade = parseFloat(g.grade)
    if (isNaN(grade) || grade < 0 || grade > assignment.max_score) {
      toast.error(`Nilai harus antara 0–${assignment.max_score}`); return
    }
    const toastId = toast.loading('Menyimpan nilai...')
    try {
      const { error } = await supabase.from('submissions').update({
        grade,
        feedback: g.feedback || '',
        status: 'graded',
        graded_by: userId,
        graded_at: new Date().toISOString()
      }).eq('id', sub.id)

      if (error) throw error
      toast.success('Nilai tugas berhasil disimpan!', { id: toastId })
      loadClassData(selectedCourse)
    } catch(err) {
      console.error(err)
      toast.error('Gagal menyimpan nilai', { id: toastId })
    }
  }

  async function returnTaskForRevision(sub) {
    const g = taskGrading[sub.id] || {}
    const toastId = toast.loading('Mengembalikan tugas...')
    try {
      const { error } = await supabase.from('submissions').update({
        status: 'revision',
        grade: null,
        feedback: g.feedback || 'Silakan perbaiki tugas Anda.',
        graded_by: userId,
        graded_at: new Date().toISOString()
      }).eq('id', sub.id)

      if (error) throw error
      toast.success('Tugas dikembalikan untuk revisi!', { id: toastId })
      loadClassData(selectedCourse)
    } catch(err) {
      console.error(err)
      toast.error('Gagal mengembalikan tugas', { id: toastId })
    }
  }

  async function validateCertificate(enroll, nextStatus) {
    if (nextStatus === 'returned' && !certNotes.trim()) {
      toast.error('Silakan isi catatan revisi sebelum mengembalikan sertifikat'); return
    }
    setSavingCert(true)
    const toastId = toast.loading('Memproses sertifikat...')
    try {
      const { error } = await supabase.from('enrollments')
        .update({
          certificate_status: nextStatus,
          certificate_notes: certNotes,
          certificate_validated_at: nextStatus === 'validated' ? new Date().toISOString() : null,
          certificate_validated_by: userId
        })
        .eq('id', enroll.id)

      if (error) throw error
      toast.success(nextStatus === 'validated' ? 'Sertifikat berhasil disetujui & diterbitkan! 🎓' : 'Sertifikat dikembalikan untuk revisi.', { id: toastId })
      
      setActiveStudent(prev => prev ? { ...prev, certificate_status: nextStatus, certificate_notes: certNotes } : null)
      loadClassData(selectedCourse)
    } catch(err) {
      console.error(err)
      // 22023 = penolakan server dengan alasan yang bisa dibaca (syarat belum lengkap).
      toast.error(err.code === '22023' ? err.message : 'Gagal memproses validasi sertifikat', { id: toastId, duration: 7000 })
    } finally {
      setSavingCert(false)
    }
  }

  async function perbaruiNilai(enroll) {
    setSavingCert(true)
    const toastId = toast.loading('Memperbarui nilai sertifikat...')
    const { data, error } = await supabase.rpc('perbarui_nilai_sertifikat', { p_enrollment: enroll.id })
    setSavingCert(false)
    if (error) {
      console.error(error)
      toast.error(error.code === '22023' ? error.message : 'Gagal memperbarui nilai sertifikat', { id: toastId, duration: 7000 })
      return
    }
    toast.success(`Nilai di sertifikat sekarang ${Number(data).toLocaleString('id-ID')}`, { id: toastId })
    loadClassData(selectedCourse)
  }

  if (loading && courses.length === 0) return <div><Sk.PageHeader/><Sk.Table rows={5} cols={5}/></div>

  return (
    <div style={{ display:'flex', flexDirection:'column', gap:12 }}>
      {/* Course selector */}
      <div style={{ display:'flex', alignItems:'center', gap:12 }}>
        <select className="input" style={{ maxWidth:340 }} value={selectedCourse} onChange={e => setSelectedCourse(e.target.value)}>
          {courses.map(c => <option key={c.id} value={c.id}>{c.code} – {c.name}</option>)}
        </select>
        <span style={{ fontSize:12, color:'var(--gray-400)' }}>{enrollments.length} mahasiswa</span>
      </div>

      {enrollments.length === 0 ? (
        <div className="empty-state card" style={{ padding:40 }}>
          <Award size={32} color="var(--gray-200)"/>
          <p className="empty-state-text">Belum ada mahasiswa terdaftar di mata kuliah ini</p>
        </div>
      ) : (
        <div className="card" style={{ padding:0, overflowX:'auto' }}>
          <table className="table" style={{ width:'100%', borderCollapse:'collapse' }}>
            <thead>
              <tr style={{ background:'var(--gray-50)', textAlign:'left' }}>
                <th style={{ padding:'12px 16px', fontSize:11, fontWeight:700, color:'var(--gray-500)', borderBottom:'1px solid var(--gray-100)' }}>Mahasiswa</th>
                <th style={{ padding:'12px 16px', fontSize:11, fontWeight:700, color:'var(--gray-500)', borderBottom:'1px solid var(--gray-100)', textAlign:'center' }}>Materi</th>
                <th style={{ padding:'12px 16px', fontSize:11, fontWeight:700, color:'var(--gray-500)', borderBottom:'1px solid var(--gray-100)', textAlign:'center' }}>Ujian</th>
                <th style={{ padding:'12px 16px', fontSize:11, fontWeight:700, color:'var(--gray-500)', borderBottom:'1px solid var(--gray-100)', textAlign:'center' }}>Tugas</th>
                <th style={{ padding:'12px 16px', fontSize:11, fontWeight:700, color:'var(--gray-500)', borderBottom:'1px solid var(--gray-100)' }}>Status Sertifikat</th>
                <th style={{ padding:'12px 16px', fontSize:11, fontWeight:700, color:'var(--gray-500)', borderBottom:'1px solid var(--gray-100)', textAlign:'right' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {enrollments.map(e => {
                const sId = e.student_id
                
                // Progress counts
                const matDone = progress.filter(p => p.student_id === sId && idMateri.has(p.material_id)).length
                const matTotal = materials.length

                const examDone = exams.filter(ex => {
                  const studentAns = examAnswers.filter(a => a.student_id === sId && a.exam_id === ex.id)
                  const maxScore = studentAns.length > 0 ? Math.max(...studentAns.map(a => a.score || 0)) : 0
                  return maxScore >= (ex.passing_grade ?? 70)
                }).length
                const examTotal = exams.length

                const taskDone = assignments.filter(a => {
                  const sub = submissions.find(s => s.student_id === sId && s.assignment_id === a.id)
                  return sub && (sub.status === 'submitted' || sub.status === 'graded')
                }).length
                const taskTotal = assignments.length

                const isAllDone = (matTotal > 0 && matDone === matTotal) && (examTotal > 0 && examDone === examTotal) && (taskTotal === 0 || taskDone === taskTotal)
                const cStatus = e.certificate_status || 'unvalidated'

                let badgeColor = 'badge-slate'
                let badgeText = 'Belum Lengkap'
                if (cStatus === 'validated') {
                  badgeColor = 'badge-green'; badgeText = 'Sudah Valid'
                } else if (cStatus === 'pending') {
                  badgeColor = 'badge-amber'; badgeText = 'Menunggu Validasi'
                } else if (cStatus === 'returned') {
                  badgeColor = 'badge-red'; badgeText = 'Revisi / Dikembalikan'
                } else if (isAllDone) {
                  badgeColor = 'badge-indigo'; badgeText = 'Siap Divalidasi'
                }

                return (
                  <tr key={e.id} style={{ borderBottom:'1px solid var(--gray-100)' }}>
                    <td style={{ padding:'14px 16px' }}>
                      <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                        <div className="avatar" style={{ width:32, height:32 }}>
                          {e.student?.avatar_url ? <img src={e.student.avatar_url} alt=""/> : e.student?.full_name?.[0]||'M'}
                        </div>
                        <div>
                          <div style={{ fontWeight:700, fontSize:13, color:'var(--gray-900)' }}>{e.student?.full_name}</div>
                          <div style={{ fontSize:10, color:'var(--gray-400)' }}>{e.student?.nim}</div>
                        </div>
                      </div>
                    </td>
                    <td style={{ padding:'14px 16px', textAlign:'center', fontSize:12, fontWeight:600 }}>
                      <span style={{ color: matDone === matTotal && matTotal > 0 ? 'var(--success)' : 'var(--gray-700)' }}>
                        {matDone} / {matTotal}
                      </span>
                    </td>
                    <td style={{ padding:'14px 16px', textAlign:'center', fontSize:12, fontWeight:600 }}>
                      <span style={{ color: examDone === examTotal && examTotal > 0 ? 'var(--success)' : 'var(--gray-700)' }}>
                        {examDone} / {examTotal}
                      </span>
                    </td>
                    <td style={{ padding:'14px 16px', textAlign:'center', fontSize:12, fontWeight:600 }}>
                      <span style={{ color: taskDone === taskTotal && taskTotal > 0 ? 'var(--success)' : 'var(--gray-700)' }}>
                        {taskDone} / {taskTotal}
                      </span>
                    </td>
                    <td style={{ padding:'14px 16px' }}>
                      <span className={`badge-pill ${badgeColor}`} style={{ fontSize:10 }}>{badgeText}</span>
                    </td>
                    <td style={{ padding:'14px 16px', textAlign:'right' }}>
                      <button 
                        className="btn btn-secondary btn-sm" 
                        onClick={() => {
                          setActiveStudent(e)
                          setCertNotes(e.certificate_notes || '')
                        }}
                      >
                        {cStatus === 'pending' ? 'Tinjau & Validasi' : 'Tinjau Ulang'}
                      </button>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      {activeStudent && (
        <TinjauProgres
          siswa={activeStudent}
          materials={materials}
          progress={progress}
          exams={exams}
          examAnswers={examAnswers}
          assignments={assignments}
          submissions={submissions}
          taskGrading={taskGrading}
          setTaskGrading={setTaskGrading}
          onSimpanNilai={saveTaskGrade}
          onKembalikanTugas={returnTaskForRevision}
          certNotes={certNotes}
          setCertNotes={setCertNotes}
          onValidasi={(status) => validateCertificate(activeStudent, status)}
          onPerbaruiNilai={() => perbaruiNilai(activeStudent)}
          rekap={rekap[activeStudent.student_id]}
          nilaiSertifikat={nilaiSertifikat[activeStudent.student_id]}
          savingCert={savingCert}
          onTutup={() => { setActiveStudent(null); setCertNotes('') }}
        />
      )}
    </div>
  )
}
