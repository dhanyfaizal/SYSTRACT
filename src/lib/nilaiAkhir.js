// Nilai akhir dihitung di server (migrasi 20261215090000_nilai_akhir_satu_rumus.sql) supaya halaman
// Nilai Akhir, Rekap, Tinjau progres, dan sertifikat selalu menampilkan angka yang sama.
// Jangan menghitung ulang nilai akhir di sisi klien.
import { supabase } from '@/lib/supabase'

export const BATAS_LULUS = 70
export const BOBOT_BAWAAN = { tugas_weight: 30, uts_weight: 35, uas_weight: 35, attendance_weight: 0, passing_score: BATAS_LULUS }

/** Nilai semua peserta (pendaftaran disetujui) satu kursus, per id peserta. */
export async function muatRekapNilai(courseId) {
  const { data, error } = await supabase.rpc('rekap_nilai_kursus', { p_course: courseId })
  if (error) throw error
  return Object.fromEntries((data || []).map((r) => [r.student_id, r]))
}

export async function muatBobot(courseId) {
  const { data, error } = await supabase.from('grade_configs').select('*').eq('course_id', courseId).maybeSingle()
  if (error) throw error
  return data || { ...BOBOT_BAWAAN, course_id: courseId }
}

export function teksBobot(b) {
  return `Tugas ${b.tugas_weight}% · Kuis/UTS ${b.uts_weight}% · Ujian Akhir ${b.uas_weight}% · Progres ${b.attendance_weight}%`
}
