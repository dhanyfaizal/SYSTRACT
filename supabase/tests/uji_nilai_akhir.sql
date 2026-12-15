-- Uji satu rumus Nilai Akhir & nilai sertifikat (20261215090000_nilai_akhir_satu_rumus.sql).
-- Datanya meniru kasus produksi: UTS 28 lalu 100, UAS 100, tiga tugas, materi pengganti UTS/UAS kosong.
\set ON_ERROR_STOP 1
SET client_min_messages = warning;
BEGIN;

INSERT INTO auth.users (id) VALUES
  ('00000000-0000-0000-0000-0000000000d1'), ('00000000-0000-0000-0000-0000000000d2'),
  ('00000000-0000-0000-0000-0000000000a1'), ('00000000-0000-0000-0000-0000000000b1') ON CONFLICT DO NOTHING;
INSERT INTO profiles (id, full_name, role) VALUES
  ('00000000-0000-0000-0000-0000000000d1', 'Dosen Uji', 'dosen'), ('00000000-0000-0000-0000-0000000000d2', 'Dosen Lain', 'dosen'),
  ('00000000-0000-0000-0000-0000000000a1', 'Peserta A', 'mahasiswa'), ('00000000-0000-0000-0000-0000000000b1', 'Peserta B', 'mahasiswa')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role, full_name = EXCLUDED.full_name;
INSERT INTO courses (id, code, name, dosen_id) VALUES ('10000000-0000-0000-0000-000000000002', 'NIL', 'Kursus Nilai', '00000000-0000-0000-0000-0000000000d1');
INSERT INTO enrollments (id, course_id, student_id, status) VALUES
  ('30000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 'approved'),
  ('30000000-0000-0000-0000-0000000000b1', '10000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 'pending');
INSERT INTO materials (id, course_id, title, week_number, webslide_content) VALUES
  ('20000000-0000-0000-0000-000000000011', '10000000-0000-0000-0000-000000000002', 'Pertemuan 1', 1, '{"slides":[]}'),
  ('20000000-0000-0000-0000-000000000012', '10000000-0000-0000-0000-000000000002', 'Pengganti UTS', 8, NULL);
INSERT INTO assignments (id, course_id, title, max_score) VALUES
  ('40000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'Tugas 1', 100),
  ('40000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Tugas 2', 50);
INSERT INTO exams (id, course_id, title, type, is_published) VALUES
  ('50000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000002', 'Evaluasi UTS', 'uts', true),
  ('50000000-0000-0000-0000-000000000002', '10000000-0000-0000-0000-000000000002', 'Evaluasi UAS', 'uas', true),
  ('50000000-0000-0000-0000-000000000003', '10000000-0000-0000-0000-000000000002', 'Draf', 'uas', false);

-- Belum ada nilai: penerbitan ditolak dan tidak ada sertifikat yang tertinggal.
DO $$
DECLARE pesan text;
BEGIN
  BEGIN
    UPDATE enrollments SET certificate_status = 'validated' WHERE id = '30000000-0000-0000-0000-0000000000a1';
  EXCEPTION WHEN invalid_parameter_value THEN pesan := SQLERRM; END;
  ASSERT pesan LIKE '%1 materi belum selesai, 2 evaluasi belum lulus, 2 tugas belum dinilai, nilai akhir%', 'alasan penolakan: ' || coalesce(pesan, 'tidak ditolak');
  ASSERT NOT EXISTS (SELECT 1 FROM certificates WHERE enrollment_id = '30000000-0000-0000-0000-0000000000a1'), 'sertifikat tidak boleh terbit';
END $$;

INSERT INTO exam_answers (exam_id, student_id, attempt_number, score, submitted_at) VALUES
  ('50000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 1, 28, now()),
  ('50000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 2, 100, now()),
  ('50000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 3, NULL, NULL),
  ('50000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 1, 80, now());
INSERT INTO submissions (assignment_id, student_id, grade, status) VALUES
  ('40000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-0000000000a1', 90, 'graded'),
  ('40000000-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000a1', 50, 'graded');
INSERT INTO course_progress (student_id, course_id, material_id) VALUES
  ('00000000-0000-0000-0000-0000000000a1', '10000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000011');

DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM hitung_nilai_kursus('10000000-0000-0000-0000-000000000002');
  ASSERT (SELECT count(*) FROM hitung_nilai_kursus('10000000-0000-0000-0000-000000000002')) = 1, 'hanya pendaftar disetujui';
  ASSERT r.tugas = 95 AND r.kuis = 100 AND r.ujian = 80 AND r.progres = 100, 'komponen: ' || r::text;
  ASSERT r.nilai = 91.5 AND r.huruf = 'A' AND r.kurang = '{}', 'nilai berbobot 30/35/35: ' || r::text;
END $$;

UPDATE enrollments SET certificate_status = 'validated' WHERE id = '30000000-0000-0000-0000-0000000000a1';
DO $$
BEGIN
  ASSERT (SELECT score FROM certificates WHERE enrollment_id = '30000000-0000-0000-0000-0000000000a1') = 91.5, 'nilai di sertifikat';
  ASSERT (SELECT final_score = 91.5 AND published FROM final_grades WHERE student_id = '00000000-0000-0000-0000-0000000000a1'), 'nilai peserta ikut terbit';
END $$;
CREATE TEMP TABLE nomor_awal ON COMMIT DROP AS
  SELECT certificate_code, issued_at FROM certificates WHERE enrollment_id = '30000000-0000-0000-0000-0000000000a1';

-- Sertifikat lama tanpa nilai: pengampu memperbarui, nomor & tanggal tetap; dosen lain ditolak.
UPDATE certificates SET score = NULL WHERE enrollment_id = '30000000-0000-0000-0000-0000000000a1';
SET LOCAL ROLE authenticated;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d2';
DO $$
DECLARE n integer := 0;
BEGIN
  BEGIN PERFORM perbarui_nilai_sertifikat('30000000-0000-0000-0000-0000000000a1'); EXCEPTION WHEN insufficient_privilege THEN n := n + 1; END;
  BEGIN PERFORM * FROM rekap_nilai_kursus('10000000-0000-0000-0000-000000000002'); EXCEPTION WHEN insufficient_privilege THEN n := n + 1; END;
  BEGIN PERFORM simpan_nilai_akhir('10000000-0000-0000-0000-000000000002'); EXCEPTION WHEN insufficient_privilege THEN n := n + 1; END;
  BEGIN PERFORM * FROM hitung_nilai_kursus('10000000-0000-0000-0000-000000000002'); EXCEPTION WHEN insufficient_privilege THEN n := n + 1; END;
  ASSERT n = 4, 'dosen lain harus ditolak';
END $$;
SET LOCAL request.jwt.claim.sub = '00000000-0000-0000-0000-0000000000d1';
DO $$
BEGIN
  ASSERT perbarui_nilai_sertifikat('30000000-0000-0000-0000-0000000000a1') = 91.5, 'perbarui nilai';
  ASSERT (SELECT count(*) FROM rekap_nilai_kursus('10000000-0000-0000-0000-000000000002')) = 1, 'rekap pengampu';
  ASSERT simpan_nilai_akhir('10000000-0000-0000-0000-000000000002') = 1, 'simpan nilai';
END $$;
RESET ROLE;
DO $$
BEGIN
  ASSERT (SELECT c.score = 91.5 AND c.certificate_code = a.certificate_code AND c.issued_at = a.issued_at
            FROM certificates c, nomor_awal a WHERE c.enrollment_id = '30000000-0000-0000-0000-0000000000a1'), 'nomor & tanggal tetap';

  ASSERT NOT EXISTS (SELECT 1 FROM final_grades WHERE final_score > 100), 'tidak ada nilai di atas 100';
  -- Komponen yang tidak ada di kursus tidak ikut dibagi; nilai manual dihormati.
  DELETE FROM exams WHERE course_id = '10000000-0000-0000-0000-000000000002' AND type = 'uas';
  ASSERT (SELECT nilai FROM hitung_nilai_kursus('10000000-0000-0000-0000-000000000002')) = 97.7, 'tanpa UAS: (95×30 + 100×35) / 65';
  -- Kursus tanpa komponen apa pun: nilai kosong, bukan 100.
  INSERT INTO courses (id, code, name, dosen_id) VALUES ('10000000-0000-0000-0000-000000000003', 'KSG', 'Kosong', '00000000-0000-0000-0000-0000000000d1');
  INSERT INTO enrollments (course_id, student_id, status) VALUES ('10000000-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000a1', 'approved');
  ASSERT (SELECT nilai IS NULL AND kurang = ARRAY['nilai akhir belum ada'] FROM hitung_nilai_kursus('10000000-0000-0000-0000-000000000003')), 'kursus kosong';
  UPDATE final_grades SET is_manual = true, final_score = 72 WHERE student_id = '00000000-0000-0000-0000-0000000000a1';
  PERFORM catat_nilai_akhir('10000000-0000-0000-0000-000000000002', NULL, false);
  ASSERT (SELECT final_score = 72 AND published FROM final_grades WHERE student_id = '00000000-0000-0000-0000-0000000000a1'), 'nilai manual tidak ditimpa';
END $$;

ROLLBACK;
\echo 'Uji nilai akhir & sertifikat: lulus.'
