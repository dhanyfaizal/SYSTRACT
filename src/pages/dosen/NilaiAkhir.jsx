import { useState, useEffect } from 'react'
import { Award, Settings2, Save, Loader2, BookOpen, TrendingUp, Eye, EyeOff } from 'lucide-react'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/auth'
import { useMuatData } from '@/hooks/useMuatData'
import { muatRekapNilai, muatBobot, teksBobot, BOBOT_BAWAAN } from '@/lib/nilaiAkhir'
import toast from 'react-hot-toast'
import Sk from '@/components/ui/Skeleton'

const GRADES = [
  { min:80, letter:'A',  color:'#166534', bg:'#bbf7d0' },
  { min:75, letter:'AB', color:'#15803d', bg:'#dcfce7' },
  { min:70, letter:'B',  color:'#1d4ed8', bg:'#dbeafe' },
  { min:65, letter:'BC', color:'#2563eb', bg:'#eff6ff' },
  { min:60, letter:'C',  color:'#d97706', bg:'#fef9c3' },
  { min:55, letter:'CD', color:'#b45309', bg:'#fef3c7' },
  { min:45, letter:'D',  color:'#ea580c', bg:'#ffedd5' },
  { min:0,  letter:'E',  color:'#dc2626', bg:'#fee2e2' },
]
function letterGrade(score) { return GRADES.find(g => score >= g.min) || GRADES[7] }
function gradeStyle(score)  { return letterGrade(score) }

// Nilai dihitung server (rekap_nilai_kursus); halaman ini hanya menampilkan dan menyimpannya.
async function muatNilaiKursus(courseId) {
  const [enr, terbit, rekap, bobot] = await Promise.all([
    supabase.from('enrollments')
      .select('student:profiles!student_id(id,full_name,nim,avatar_url)').eq('course_id', courseId).eq('status', 'approved'),
    supabase.from('final_grades').select('student_id,final_score,published').eq('course_id', courseId),
    muatRekapNilai(courseId),
    muatBobot(courseId),
  ])
  if (enr.error) throw enr.error
  if (terbit.error) throw terbit.error
  const tersimpan = Object.fromEntries((terbit.data || []).map(g => [g.student_id, g]))
  const peserta = (enr.data || []).map(e => e.student).filter(Boolean)
    .map(s => ({ ...s, ...rekap[s.id], published: !!tersimpan[s.id]?.published, tersimpan: tersimpan[s.id]?.final_score ?? null }))
    .sort((a, b) => (b.nilai ?? -1) - (a.nilai ?? -1))
  return { peserta, bobot }
}

export default function NilaiAkhir() {
  const { user } = useAuth()
  const [courses,   setCourses]   = useState([])
  const [courseId,  setCourseId]  = useState('')
  const nilai = useMuatData(courseId, muatNilaiKursus)
  const loading = nilai.loading
  const computed = nilai.data?.peserta || []
  // Perubahan bobot yang belum disimpan, hanya untuk kursus yang sedang dibuka.
  const [ubahan, setUbahan] = useState({ courseId: '', nilai: {} })
  const bobot = nilai.data?.bobot || BOBOT_BAWAAN
  const config = { ...bobot, ...(ubahan.courseId === courseId ? ubahan.nilai : {}) }
  const ubahBobot = (kunci, v) => setUbahan(u => ({ courseId, nilai: { ...(u.courseId === courseId ? u.nilai : {}), [kunci]: v } }))
  const [savingCfg, setSavingCfg] = useState(false)
  const [calculating, setCalc]    = useState(false)
  const [showCfg,   setShowCfg]   = useState(false)
  const [publishing, setPublish]  = useState(false)

  useEffect(() => {
    supabase.from('courses').select('id,code,name').eq('dosen_id', user?.id).eq('is_active', true)
      .then(({ data }) => { setCourses(data||[]); if (data?.length) setCourseId(data[0].id) })
  }, [user])

  async function saveConfig() {
    const total = Number(config.tugas_weight) + Number(config.uts_weight) + Number(config.uas_weight) + Number(config.attendance_weight)
    if (total !== 100) { toast.error(`Total bobot harus 100% (saat ini ${total}%)`); return }
    setSavingCfg(true)
    const { error } = await supabase.from('grade_configs').upsert({ ...config, course_id: courseId, updated_at: new Date().toISOString() }, { onConflict: 'course_id' })
    setSavingCfg(false)
    if (error) { toast.error('Gagal menyimpan konfigurasi'); return }
    toast.success('Bobot disimpan. Klik Hitung & Simpan untuk memperbarui nilai peserta.')
    setUbahan({ courseId: '', nilai: {} })
    nilai.muatUlang()
  }

  async function calculateAndSave() {
    setCalc(true)
    const { data: jumlah, error } = await supabase.rpc('simpan_nilai_akhir', { p_course: courseId })
    setCalc(false)
    if (error) { console.error(error); toast.error('Gagal menyimpan nilai'); return }
    toast.success(`${jumlah} nilai akhir disimpan`)
    nilai.muatUlang()
  }

  async function togglePublish(published) {
    setPublish(true)
    const { data, error } = await supabase.from('final_grades').update({ published }).eq('course_id', courseId).select('id')
    setPublish(false)
    if (error) { toast.error('Gagal mengubah status publikasi'); return }
    if (!data?.length) { toast.error('Belum ada nilai tersimpan. Klik Hitung & Simpan dulu.'); return }
    toast.success(published ? 'Nilai dipublikasikan ke peserta' : 'Nilai disembunyikan')
    nilai.muatUlang()
  }

  const totalWeight = Number(config.tugas_weight)+Number(config.uts_weight)+Number(config.uas_weight)+Number(config.attendance_weight)
  const allPublished = computed.length > 0 && computed.every(c => c.published)
  const passCount = computed.filter(c => (c.nilai ?? 0) >= Number(config.passing_score)).length

  return (
    <div>
      <div className="page-header" style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:10 }}>
        <div>
          <h1 className="page-title" style={{ display:'flex', alignItems:'center', gap:8 }}>
            <Award size={20} color="var(--indigo-600)"/> Nilai Akhir
          </h1>
          <p className="page-subtitle">Kalkulasi otomatis berdasarkan komponen penilaian</p>
        </div>
        <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap' }}>
          <select className="input" style={{ maxWidth:260 }} value={courseId} onChange={e=>setCourseId(e.target.value)}>
            {courses.map(c=><option key={c.id} value={c.id}>{c.code} — {c.name}</option>)}
          </select>
          <button className="btn btn-secondary btn-sm" onClick={()=>setShowCfg(!showCfg)} style={{ display:'flex', alignItems:'center', gap:5 }}>
            <Settings2 size={13}/> Bobot
          </button>
          <button className="btn btn-primary btn-sm" onClick={calculateAndSave} disabled={calculating||!computed.length} style={{ display:'flex', alignItems:'center', gap:5 }}>
            {calculating ? <Loader2 size={13} style={{ animation:'spin .7s linear infinite' }}/> : <Award size={13}/>}
            Hitung & Simpan
          </button>
          <button className="btn btn-sm" onClick={()=>togglePublish(!allPublished)} disabled={publishing}
            style={{ display:'flex', alignItems:'center', gap:5, background: allPublished?'#fef3c7':'#dcfce7', color: allPublished?'#92400e':'#15803d', border:'1px solid', borderColor: allPublished?'#fde68a':'#bbf7d0' }}>
            {allPublished ? <EyeOff size={13}/> : <Eye size={13}/>}
            {allPublished ? 'Sembunyikan' : 'Publikasikan'}
          </button>
        </div>
      </div>

      {/* Config panel */}
      {showCfg && (
        <div className="card" style={{ padding:'20px 24px', marginBottom:20 }}>
          <div style={{ fontWeight:700, fontSize:14, marginBottom:16, display:'flex', alignItems:'center', gap:6 }}>
            <Settings2 size={14} color="var(--indigo-600)"/> Konfigurasi Bobot Penilaian
            <span style={{ marginLeft:'auto', fontSize:12, fontWeight:400, color: totalWeight===100 ? '#16a34a' : '#dc2626' }}>
              Total: {totalWeight}% {totalWeight===100 ? '✓' : '(harus 100%)'}
            </span>
          </div>
          <div style={{ display:'grid', gridTemplateColumns:'repeat(5,1fr)', gap:14 }}>
            {[
              { key:'tugas_weight',      label:'Tugas (%)',       color:'#f59e0b' },
              { key:'uts_weight',        label:'Kuis/UTS (%)',        color:'#6366f1' },
              { key:'uas_weight',        label:'Ujian Akhir (%)',  color:'#ef4444' },
              { key:'attendance_weight', label:'Progres Belajar (%)', color:'#10b981' },
              { key:'passing_score',     label:'Batas Kelulusan',  color:'#64748b' },
            ].map(f=>(
              <div key={f.key}>
                <label style={{ fontSize:11, fontWeight:700, color:f.color, display:'block', marginBottom:5 }}>{f.label}</label>
                <input className="input" type="number" min={0} max={100}
                  value={config[f.key] ?? 0}
                  onChange={e=>ubahBobot(f.key, +e.target.value)}/>
              </div>
            ))}
          </div>
          <div style={{ marginTop:14, display:'flex', justifyContent:'flex-end' }}>
            <button className="btn btn-primary btn-sm" onClick={saveConfig} disabled={savingCfg} style={{ display:'flex', alignItems:'center', gap:5 }}>
              {savingCfg?<Loader2 size={13} style={{ animation:'spin .7s linear infinite' }}/>:<Save size={13}/>} Simpan Bobot
            </button>
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="stats-grid" style={{ marginBottom:20 }}>
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background:'#dbeafe' }}><BookOpen size={16} color="#2563eb"/></div>
          <div className="stat-card-label">Mahasiswa</div>
          <div className="stat-card-value">{computed.length}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background:'#dcfce7' }}><TrendingUp size={16} color="#16a34a"/></div>
          <div className="stat-card-label">Lulus (≥{config.passing_score})</div>
          <div className="stat-card-value" style={{ color:'#16a34a' }}>{passCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background:'#fee2e2' }}><Award size={16} color="#dc2626"/></div>
          <div className="stat-card-label">Tidak Lulus</div>
          <div className="stat-card-value" style={{ color:'#dc2626' }}>{computed.length - passCount}</div>
        </div>
        <div className="stat-card">
          <div className="stat-card-icon" style={{ background:'#fef3c7' }}><TrendingUp size={16} color="#d97706"/></div>
          <div className="stat-card-label">Rata-rata</div>
          <div className="stat-card-value">
            {computed.length ? (computed.reduce((s,c)=>s+(c.nilai ?? 0),0)/computed.length).toFixed(1) : '—'}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card">
        <div className="card-header">
          <span style={{ fontWeight:700, fontSize:13 }}>Rekap Nilai Akhir</span>
          <span style={{ fontSize:11, color:'var(--gray-400)' }}>
            Bobot: {teksBobot(bobot)}
          </span>
        </div>
        {!loading && nilai.galat ? (
          <div role="alert" style={{ padding:'24px 20px', fontSize:13, color:'#b91c1c' }}>
            Nilai gagal dimuat.{' '}
            <button type="button" className="btn btn-secondary btn-sm" onClick={nilai.muatUlang}>Coba lagi</button>
          </div>
        ) : loading ? (
          <div style={{ padding:'16px 0' }}>
            <Sk.StatCards n={4}/>
            <Sk.Table rows={5} cols={6}/>
          </div>
        ) : (
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse' }}>
              <thead>
                <tr style={{ background:'var(--gray-50)', borderBottom:'2px solid var(--gray-200)' }}>
                  {['#','Mahasiswa','Tugas','Kuis/UTS','Ujian Akhir','Progres Belajar','Nilai Akhir','Grade','Status'].map(h=>(
                    <th key={h} style={{ padding:'10px 14px', textAlign:'left', fontSize:11, fontWeight:700, color:'var(--gray-500)', textTransform:'uppercase', letterSpacing:'.4px', whiteSpace:'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {computed.map((c,i)=>{
                  const gs = gradeStyle(c.nilai ?? 0)
                  const pass = (c.nilai ?? 0) >= Number(config.passing_score)
                  return (
                    <tr key={c.id} style={{ borderBottom:'1px solid var(--gray-100)', background: i%2===0?'transparent':'var(--gray-50)' }}>
                      <td style={{ padding:'10px 14px', fontSize:12, color:'var(--gray-400)', fontWeight:600 }}>{i+1}</td>
                      <td style={{ padding:'10px 14px' }}>
                        <div style={{ fontWeight:600, fontSize:13 }}>{c.full_name}</div>
                        <div style={{ fontSize:11, color:'var(--gray-400)' }}>{c.nim}</div>
                      </td>
                      {[c.tugas, c.kuis, c.ujian].map((v,j)=>(
                        <td key={j} style={{ padding:'10px 14px', fontSize:12, fontWeight:600, color:'var(--gray-700)' }}>
                          <div>{v != null ? Number(v).toFixed(1) : <span style={{ color:'var(--gray-300)' }}>—</span>}</div>
                          <div style={{ height:3, width:60, background:'var(--gray-100)', borderRadius:99, marginTop:4 }}>
                            <div style={{ height:'100%', width:`${Math.min(v||0,100)}%`, background:'var(--indigo-600)', borderRadius:99 }}/>
                          </div>
                        </td>
                      ))}
                      <td style={{ padding:'10px 14px' }}>
                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                          <span style={{ fontSize:13, fontWeight:700, color:'var(--gray-800)' }}>
                            {c.progres != null ? `${Math.round(c.progres)}%` : '—'}
                          </span>
                          <span style={{ fontSize:9, color:'var(--gray-400)' }}>Otomatis Progres</span>
                        </div>
                      </td>
                      <td style={{ padding:'10px 14px' }}>
                        <div style={{ fontSize:18, fontWeight:800, color: pass?'#065f46':'#991b1b' }}>
                          {c.nilai != null ? Number(c.nilai).toFixed(1) : '—'}
                        </div>
                        {c.tersimpan !== null && c.nilai != null && Math.abs(c.tersimpan - c.nilai) >= 0.05 && (
                          <div style={{ fontSize:10, color:'#b45309' }}>tersimpan {Number(c.tersimpan).toFixed(1)}, klik Hitung &amp; Simpan</div>
                        )}
                        <div>
                        </div>
                      </td>
                      <td style={{ padding:'10px 14px' }}>
                        <span style={{ fontSize:14, fontWeight:800, padding:'3px 10px', borderRadius:8, background:gs.bg, color:gs.color }}>{c.nilai != null ? gs.letter : '—'}</span>
                      </td>
                      <td style={{ padding:'10px 14px' }}>
                        <span style={{ fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:99,
                          background: c.published ? '#dcfce7' : '#f1f5f9',
                          color: c.published ? '#16a34a' : 'var(--gray-400)' }}>
                          {c.published ? '● Publik' : '○ Draft'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
                {computed.length === 0 && (
                  <tr><td colSpan={9} style={{ padding:48, textAlign:'center', color:'var(--gray-300)' }}>
                    Belum ada data mahasiswa
                  </td></tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
