-- Uji jam evaluasi (20261215120000_jam_evaluasi_dari_ujian.sql) dengan menit dari kursus produksi.
\set ON_ERROR_STOP 1
SET client_min_messages = warning;
BEGIN;
INSERT INTO auth.users (id) VALUES ('00000000-0000-0000-0000-0000000000d1') ON CONFLICT DO NOTHING;
INSERT INTO profiles (id, full_name, role) VALUES ('00000000-0000-0000-0000-0000000000d1', 'Dosen Uji', 'dosen')
ON CONFLICT (id) DO UPDATE SET role = EXCLUDED.role;
INSERT INTO courses (id, code, name, dosen_id) VALUES ('10000000-0000-0000-0000-000000000004', 'JAM', 'Kursus Jam', '00000000-0000-0000-0000-0000000000d1');
INSERT INTO materials (course_id, title, week_number, estimasi_menit, webslide_content) VALUES
  ('10000000-0000-0000-0000-000000000004', 'Pertemuan 1', 1, 100, '{"slides":[]}'),
  ('10000000-0000-0000-0000-000000000004', 'Evaluasi materi pertemuan 1-7', 8, 90, NULL),
  ('10000000-0000-0000-0000-000000000004', 'Evaluasi materi pertemuan 9-15', 16, 90, NULL);
INSERT INTO exams (course_id, title, type, is_published, duration_minutes) VALUES
  ('10000000-0000-0000-0000-000000000004', 'Evaluasi UTS', 'uts', true, 120),
  ('10000000-0000-0000-0000-000000000004', 'Evaluasi UAS', 'uas', false, 120);
DO $$
DECLARE c uuid := '10000000-0000-0000-0000-000000000004'; r jsonb;
BEGIN
  -- UAS masih draf: panel menghitung kedua ujian, sertifikat masih memakai penanda pertemuan 16.
  ASSERT (ringkasan_beban_belajar(c)->>'total_menit')::int = 340, 'panel: ' || ringkasan_beban_belajar(c)::text;
  ASSERT (rincian_beban_sertifikat(c)->>'total_menit')::int = 310, 'sertifikat, UAS draf';
  UPDATE exams SET is_published = true WHERE course_id = c;
  r := rincian_beban_sertifikat(c);
  ASSERT (r->>'total_menit')::int = 340 AND jsonb_array_length(r->'baris') = 2, 'sertifikat: ' || r::text;
  ASSERT r->'baris'->1->>'nama' = 'Evaluasi' AND (r->'baris'->1->>'menit')::int = 240, 'satu baris Evaluasi';
  -- Materi pertemuan 8 yang benar-benar berisi tetap dihitung.
  UPDATE materials SET webslide_content = '{"slides":[]}' WHERE course_id = c AND week_number = 8;
  ASSERT (rincian_beban_sertifikat(c)->>'total_menit')::int = 430, 'materi berisi tetap dihitung';
  -- Tanpa ujian, penanda tetap dihitung.
  DELETE FROM exams WHERE course_id = c;
  ASSERT (rincian_beban_sertifikat(c)->>'total_menit')::int = 280, 'tanpa ujian';
END $$;
ROLLBACK;
\echo 'Uji jam evaluasi: lulus.'
