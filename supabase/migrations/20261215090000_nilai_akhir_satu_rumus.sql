-- ============================================================
-- SYSTRACT · Satu rumus Nilai Akhir (Nilai Akhir, Rekap, Analitik, sertifikat)
-- ------------------------------------------------------------
-- Sebelumnya tiap halaman menghitung sendiri (semua percobaan ujian dijumlahkan sehingga nilai bisa
-- lebih dari 100), dan sertifikat memakai rata-rata ujian yang dibekukan saat terbit.
-- Sekarang dihitung server, sekali untuk semua:
--   Tugas   = rata-rata nilai tugas yang sudah dinilai; tugas yang belum dinilai = 0
--   Kuis    = rata-rata skor TERBAIK tiap kuis/UTS terbit;  Ujian = idem untuk UAS
--   Progres = materi berisi yang selesai / seluruh materi berisi
--   Nilai   = rata-rata berbobot (grade_configs). Komponen yang tidak ada di kursus tidak ikut dibagi.
-- Sertifikat hanya terbit bila syarat lengkap dan nilai mencapai batas lulus (bawaan 70).
-- Satu transaksi; aman dijalankan ulang.
-- ============================================================

BEGIN;

-- Batas lulus nilai akhir minimal 70 (sebelumnya 55).
ALTER TABLE public.grade_configs ALTER COLUMN passing_score SET DEFAULT 70;
UPDATE public.grade_configs SET passing_score = 70 WHERE coalesce(passing_score, 0) < 70;

CREATE OR REPLACE FUNCTION public.huruf_nilai(p_nilai numeric)
RETURNS text LANGUAGE sql IMMUTABLE SET search_path = public AS $$
  SELECT CASE WHEN p_nilai IS NULL THEN NULL
              WHEN p_nilai >= 80 THEN 'A'  WHEN p_nilai >= 75 THEN 'AB' WHEN p_nilai >= 70 THEN 'B'
              WHEN p_nilai >= 65 THEN 'BC' WHEN p_nilai >= 60 THEN 'C'  WHEN p_nilai >= 55 THEN 'CD'
              WHEN p_nilai >= 45 THEN 'D'  ELSE 'E' END;
$$;
REVOKE ALL ON FUNCTION public.huruf_nilai(numeric) FROM PUBLIC, anon, authenticated;

-- Nilai peserta yang pendaftarannya disetujui. Komponen NULL = kursus tidak memiliki komponen itu.
-- `kurang` = syarat sertifikat yang belum terpenuhi (kosong = siap terbit). Hanya untuk fungsi server.
CREATE OR REPLACE FUNCTION public.hitung_nilai_kursus(p_course uuid, p_student uuid DEFAULT NULL)
RETURNS TABLE (student_id uuid, tugas numeric, kuis numeric, ujian numeric, progres numeric,
               nilai numeric, huruf text, manual boolean, batas_lulus numeric, kurang text[])
LANGUAGE sql STABLE SET search_path = public AS $$
  WITH cfg AS (
    SELECT coalesce(g.tugas_weight, 30) AS bt, coalesce(g.uts_weight, 35) AS bk, coalesce(g.uas_weight, 35) AS bu,
           coalesce(g.attendance_weight, 0) AS bp, coalesce(g.passing_score, 70) AS lulus
      FROM (SELECT 1) satu LEFT JOIN grade_configs g ON g.course_id = p_course
  ),
  peserta AS (
    SELECT e.student_id FROM enrollments e
     WHERE e.course_id = p_course AND e.status = 'approved' AND (p_student IS NULL OR e.student_id = p_student)
  ),
  -- Sama dengan materiPunyaIsi() di src/lib/materiBelajar.js dan ajukan_sertifikat().
  materi AS (
    SELECT m.id FROM materials m
     WHERE m.course_id = p_course
       AND ((jsonb_typeof(m.attachments) = 'array' AND jsonb_array_length(m.attachments) > 0)
            OR coalesce(m.webview_link, '') <> ''
            OR (m.webslide_content IS NOT NULL AND m.webslide_content <> 'null'::jsonb))
  ),
  t AS (
    SELECT p.student_id, count(a.id) AS n, count(s.grade) AS dinilai,
           avg(least(100, coalesce(s.grade / nullif(a.max_score, 0) * 100, 0))) AS rata
      FROM peserta p
      JOIN assignments a ON a.course_id = p_course
      LEFT JOIN submissions s ON s.assignment_id = a.id AND s.student_id = p.student_id AND s.status = 'graded'
     GROUP BY p.student_id
  ),
  skor AS (
    SELECT p.student_id, e.id, e.type = 'uas' AS akhir, coalesce(e.passing_grade, 70) AS lulus,
           -- least(100, NULL) = 100 di Postgres, jadi skor kosong harus disaring lebih dulu.
           (SELECT max(least(100, a.score)) FROM exam_answers a
             WHERE a.score IS NOT NULL AND a.exam_id = e.id AND a.student_id = p.student_id AND a.submitted_at IS NOT NULL) AS terbaik
      FROM peserta p JOIN exams e ON e.course_id = p_course AND e.is_published
  ),
  x AS (
    SELECT s.student_id,
           avg(coalesce(s.terbaik, 0)) FILTER (WHERE NOT s.akhir) AS kuis,
           avg(coalesce(s.terbaik, 0)) FILTER (WHERE s.akhir) AS ujian,
           count(*) FILTER (WHERE coalesce(s.terbaik, -1) < s.lulus) AS belum
      FROM skor s GROUP BY s.student_id
  ),
  b AS (
    SELECT p.student_id, count(m.id) AS n, count(c.material_id) AS selesai
      FROM peserta p CROSS JOIN materi m
      LEFT JOIN (SELECT DISTINCT cp.student_id, cp.material_id FROM course_progress cp WHERE cp.course_id = p_course) c
             ON c.material_id = m.id AND c.student_id = p.student_id
     GROUP BY p.student_id
  ),
  k AS (
    SELECT p.student_id, t.rata AS tugas, x.kuis, x.ujian, b.selesai * 100.0 / nullif(b.n, 0) AS progres,
           coalesce(b.n - b.selesai, 0) AS kurang_materi, coalesce(x.belum, 0) AS kurang_ujian,
           coalesce(t.n - t.dinilai, 0) AS kurang_tugas
      FROM peserta p
      LEFT JOIN t ON t.student_id = p.student_id
      LEFT JOIN x ON x.student_id = p.student_id
      LEFT JOIN b ON b.student_id = p.student_id
  ),
  h AS (
    SELECT k.*, cfg.lulus, coalesce(fg.is_manual, false) AS manual,
           round((CASE WHEN fg.is_manual THEN least(100, coalesce(fg.final_score, 0)) ELSE
             (coalesce(k.tugas * cfg.bt, 0) + coalesce(k.kuis * cfg.bk, 0) + coalesce(k.ujian * cfg.bu, 0) + coalesce(k.progres * cfg.bp, 0))
             / nullif((CASE WHEN k.tugas   IS NULL THEN 0 ELSE cfg.bt END) + (CASE WHEN k.kuis    IS NULL THEN 0 ELSE cfg.bk END)
                    + (CASE WHEN k.ujian   IS NULL THEN 0 ELSE cfg.bu END) + (CASE WHEN k.progres IS NULL THEN 0 ELSE cfg.bp END), 0)
           END), 1) AS nilai
      FROM k CROSS JOIN cfg
      LEFT JOIN final_grades fg ON fg.course_id = p_course AND fg.student_id = k.student_id
  )
  SELECT h.student_id, round(h.tugas, 1), round(h.kuis, 1), round(h.ujian, 1), round(h.progres, 1),
         h.nilai, public.huruf_nilai(h.nilai), h.manual, h.lulus,
         array_remove(ARRAY[
           CASE WHEN h.kurang_materi > 0 THEN h.kurang_materi || ' materi belum selesai' END,
           CASE WHEN h.kurang_ujian  > 0 THEN h.kurang_ujian  || ' evaluasi belum lulus' END,
           CASE WHEN h.kurang_tugas  > 0 THEN h.kurang_tugas  || ' tugas belum dinilai' END,
           CASE WHEN h.nilai IS NULL THEN 'nilai akhir belum ada'
                WHEN h.nilai < h.lulus THEN format('nilai akhir %s di bawah batas lulus %s', h.nilai, trim_scale(h.lulus)) END
         ], NULL)
    FROM h;
$$;
REVOKE ALL ON FUNCTION public.hitung_nilai_kursus(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- Dibaca halaman instruktur (Nilai Akhir, Rekap, Analitik, Tinjau progres).
CREATE OR REPLACE FUNCTION public.rekap_nilai_kursus(p_course uuid)
RETURNS TABLE (student_id uuid, tugas numeric, kuis numeric, ujian numeric, progres numeric,
               nilai numeric, huruf text, manual boolean, batas_lulus numeric, kurang text[])
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_admin() OR public.is_pengampu(p_course)) THEN
    RAISE EXCEPTION 'Hanya pengampu kursus yang dapat melihat rekap nilai' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT * FROM public.hitung_nilai_kursus(p_course);
END;
$$;
REVOKE ALL ON FUNCTION public.rekap_nilai_kursus(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.rekap_nilai_kursus(uuid) TO authenticated;

-- Tulis hasil hitungan ke final_grades. Nilai manual tidak ditimpa; status publikasi hanya bisa naik.
CREATE OR REPLACE FUNCTION public.catat_nilai_akhir(p_course uuid, p_student uuid, p_terbitkan boolean)
RETURNS integer LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_n integer;
BEGIN
  INSERT INTO final_grades AS f (student_id, course_id, tugas_avg, uts_avg, uas_avg, attendance_pct,
                                 final_score, grade_letter, is_manual, published, updated_at)
  SELECT h.student_id, p_course, h.tugas, h.kuis, h.ujian, h.progres, h.nilai, h.huruf, false, p_terbitkan, now()
    FROM public.hitung_nilai_kursus(p_course, p_student) h
   WHERE h.nilai IS NOT NULL
  ON CONFLICT (student_id, course_id) DO UPDATE
    SET tugas_avg = EXCLUDED.tugas_avg, uts_avg = EXCLUDED.uts_avg, uas_avg = EXCLUDED.uas_avg,
        attendance_pct = EXCLUDED.attendance_pct,
        final_score  = CASE WHEN f.is_manual THEN f.final_score  ELSE EXCLUDED.final_score  END,
        grade_letter = CASE WHEN f.is_manual THEN f.grade_letter ELSE EXCLUDED.grade_letter END,
        published = coalesce(f.published, false) OR p_terbitkan, updated_at = now();
  GET DIAGNOSTICS v_n = ROW_COUNT;
  RETURN v_n;
END;
$$;
REVOKE ALL ON FUNCTION public.catat_nilai_akhir(uuid, uuid, boolean) FROM PUBLIC, anon, authenticated;

-- Tombol "Hitung & Simpan".
CREATE OR REPLACE FUNCTION public.simpan_nilai_akhir(p_course uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT (public.is_admin() OR public.is_pengampu(p_course)) THEN
    RAISE EXCEPTION 'Hanya pengampu kursus yang dapat menyimpan nilai' USING ERRCODE = '42501';
  END IF;
  RETURN public.catat_nilai_akhir(p_course, NULL, false);
END;
$$;
REVOKE ALL ON FUNCTION public.simpan_nilai_akhir(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.simpan_nilai_akhir(uuid) TO authenticated;

-- Nilai untuk sertifikat; gagal dengan alasan yang jelas bila syarat belum lengkap.
CREATE OR REPLACE FUNCTION public.nilai_untuk_sertifikat(p_student uuid, p_course uuid)
RETURNS numeric LANGUAGE plpgsql STABLE SET search_path = public AS $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.hitung_nilai_kursus(p_course, p_student);
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pendaftaran peserta di kursus ini belum disetujui' USING ERRCODE = '22023';
  END IF;
  IF cardinality(r.kurang) > 0 THEN
    RAISE EXCEPTION 'Sertifikat belum bisa diterbitkan: %', array_to_string(r.kurang, ', ') USING ERRCODE = '22023';
  END IF;
  RETURN r.nilai;
END;
$$;
REVOKE ALL ON FUNCTION public.nilai_untuk_sertifikat(uuid, uuid) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.terbitkan_sertifikat()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_r    jsonb;
  v_k    text[];
  v_skor numeric;
BEGIN
  IF NEW.certificate_status = 'validated'
     AND (TG_OP = 'INSERT' OR OLD.certificate_status IS DISTINCT FROM 'validated') THEN
    v_skor := public.nilai_untuk_sertifikat(NEW.student_id, NEW.course_id);
    v_r := public.rincian_beban_sertifikat(NEW.course_id);
    SELECT coalesce(kompetensi_singkat, '{}') INTO v_k FROM courses WHERE id = NEW.course_id;
    INSERT INTO certificates (student_id, course_id, enrollment_id, certificate_code, score, issued_at,
                              total_menit, sks_setara, rincian, competencies)
    VALUES (NEW.student_id, NEW.course_id, NEW.id, public.buat_nomor_sertifikat(), v_skor,
            coalesce(NEW.certificate_validated_at, now()),
            (v_r->>'total_menit')::integer, (v_r->>'sks_setara')::integer, v_r->'baris', v_k)
    ON CONFLICT (student_id, course_id) DO UPDATE
      SET revoked_at = NULL, enrollment_id = EXCLUDED.enrollment_id, score = EXCLUDED.score,
          total_menit = EXCLUDED.total_menit, sks_setara = EXCLUDED.sks_setara,
          rincian = EXCLUDED.rincian, competencies = EXCLUDED.competencies;
    -- Nilai yang dicetak di sertifikat juga tampil di halaman Nilai peserta.
    PERFORM public.catat_nilai_akhir(NEW.course_id, NEW.student_id, true);
  ELSIF TG_OP = 'UPDATE' AND OLD.certificate_status = 'validated'
        AND NEW.certificate_status IS DISTINCT FROM 'validated' THEN
    UPDATE certificates SET revoked_at = now()
     WHERE student_id = NEW.student_id AND course_id = NEW.course_id AND revoked_at IS NULL;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.terbitkan_sertifikat() FROM PUBLIC, anon, authenticated;

-- Rumus lama (rata-rata ujian) tidak dipakai lagi.
DROP FUNCTION IF EXISTS public.skor_sertifikat(uuid, uuid);

-- Perbarui nilai sertifikat yang sudah terbit; nomor, QR, dan tanggal terbit tidak berubah.
CREATE OR REPLACE FUNCTION public.perbarui_nilai_sertifikat(p_enrollment uuid)
RETURNS numeric LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_enr  enrollments%ROWTYPE;
  v_skor numeric;
BEGIN
  SELECT * INTO v_enr FROM enrollments WHERE id = p_enrollment;
  IF NOT FOUND OR NOT (public.is_admin() OR public.is_pengampu(v_enr.course_id)) THEN
    RAISE EXCEPTION 'Hanya pengampu kursus yang dapat memperbarui sertifikat' USING ERRCODE = '42501';
  END IF;
  v_skor := public.nilai_untuk_sertifikat(v_enr.student_id, v_enr.course_id);
  UPDATE certificates SET score = v_skor
   WHERE student_id = v_enr.student_id AND course_id = v_enr.course_id AND revoked_at IS NULL;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Sertifikat peserta ini belum terbit' USING ERRCODE = 'P0002';
  END IF;
  PERFORM public.catat_nilai_akhir(v_enr.course_id, v_enr.student_id, true);
  RETURN v_skor;
END;
$$;
REVOKE ALL ON FUNCTION public.perbarui_nilai_sertifikat(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.perbarui_nilai_sertifikat(uuid) TO authenticated;

-- Betulkan nilai yang sudah tersimpan (mis. 114,7). Nilai manual dan status publikasi tidak diubah.
UPDATE public.final_grades f
   SET tugas_avg = h.tugas, uts_avg = h.kuis, uas_avg = h.ujian, attendance_pct = h.progres,
       final_score = h.nilai, grade_letter = h.huruf, updated_at = now()
  FROM (SELECT DISTINCT course_id FROM public.final_grades) c
  CROSS JOIN LATERAL public.hitung_nilai_kursus(c.course_id) h
 WHERE f.course_id = c.course_id AND f.student_id = h.student_id
   AND NOT coalesce(f.is_manual, false) AND h.nilai IS NOT NULL;

COMMIT;
