-- ============================================================
-- SYSTRACT · Jam evaluasi dihitung dari ujian saja
-- ------------------------------------------------------------
-- Materi pertemuan 8/16 tanpa isi ("Evaluasi materi pertemuan …") hanya penanda jadwal. Bila kursus
-- punya ujian UTS/UAS, jamnya sudah dihitung dari ujian itu, jadi penandanya tidak dihitung lagi.
-- Bila ujiannya belum ada, jam penanda tetap dihitung.
-- Sertifikat yang sudah terbit tidak berubah (rincian jam dibekukan saat terbit).
-- Satu transaksi; aman dijalankan ulang.
-- ============================================================

BEGIN;

-- Materi penanda yang jamnya diganti ujian. p_hanya_terbit: sertifikat hanya menghitung ujian terbit,
-- panel beban belajar menghitung semua ujian. "Tanpa isi" sama dengan materiPunyaIsi() di klien.
CREATE OR REPLACE FUNCTION public.materi_diganti_ujian(p_course uuid, p_hanya_terbit boolean)
RETURNS SETOF uuid LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  SELECT m.id FROM materials m
   WHERE m.course_id = p_course AND m.week_number IN (8, 16)
     AND NOT coalesce(jsonb_typeof(m.attachments) = 'array' AND jsonb_array_length(m.attachments) > 0, false)
     AND coalesce(m.webview_link, '') = ''
     AND (m.webslide_content IS NULL OR m.webslide_content = 'null'::jsonb)
     AND EXISTS (SELECT 1 FROM exams e
                  WHERE e.course_id = p_course
                    AND e.type::text = CASE m.week_number WHEN 8 THEN 'uts' ELSE 'uas' END
                    AND (e.is_published OR NOT p_hanya_terbit));
$$;
REVOKE ALL ON FUNCTION public.materi_diganti_ujian(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.materi_diganti_ujian(uuid, boolean) TO authenticated;

-- Sama dengan 20261112170000, kecuali penanda di atas tidak dihitung.
CREATE OR REPLACE FUNCTION public.ringkasan_beban_belajar(p_course uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
  WITH aktivitas AS (
    SELECT coalesce(m.jenis_aktivitas,
             CASE WHEN m.mime_type ILIKE 'video%' OR m.webview_link ~* '(youtube\.com|youtu\.be|vimeo\.com)'
                  THEN 'video' ELSE 'bacaan' END) AS jenis,
           m.estimasi_menit AS menit, m.cpmk_kode
      FROM materials m WHERE m.course_id = p_course
       AND m.id NOT IN (SELECT public.materi_diganti_ujian(p_course, false))
    UNION ALL
    SELECT 'tugas', a.estimasi_menit, a.cpmk_kode FROM assignments a WHERE a.course_id = p_course
    UNION ALL
    SELECT CASE WHEN coalesce(e.exam_mode, 'ujian') = 'ujian' THEN 'evaluasi' ELSE 'kuis' END,
           coalesce(e.estimasi_menit, e.duration_minutes), e.cpmk_kode
      FROM exams e WHERE e.course_id = p_course
    UNION ALL
    SELECT 'forum', f.estimasi_menit, f.cpmk_kode FROM forums f WHERE f.course_id = p_course
  ),
  per_jenis AS (
    SELECT jenis, count(*) AS jumlah, coalesce(sum(menit), 0) AS menit,
           count(*) FILTER (WHERE menit IS NULL) AS belum_diisi
      FROM aktivitas GROUP BY jenis
  ),
  cpmk_kursus AS (
    SELECT c->>'kode' AS kode, c->>'deskripsi' AS deskripsi, ord
      FROM courses k, jsonb_array_elements(CASE WHEN jsonb_typeof(k.cpmk) = 'array' THEN k.cpmk ELSE '[]'::jsonb END)
           WITH ORDINALITY AS t(c, ord)
     WHERE k.id = p_course AND c ? 'kode'
  ),
  cakupan AS (
    SELECT ck.kode, ck.deskripsi, ck.ord,
           count(a.jenis) AS jumlah_aktivitas, coalesce(sum(a.menit), 0) AS menit
      FROM cpmk_kursus ck
      LEFT JOIN aktivitas a ON ck.kode = ANY (a.cpmk_kode)
     GROUP BY ck.kode, ck.deskripsi, ck.ord
  ),
  total AS (
    SELECT coalesce(sum(menit), 0) AS menit, coalesce(sum(belum_diisi), 0) AS belum_diisi, coalesce(sum(jumlah), 0) AS jumlah
      FROM per_jenis
  )
  SELECT jsonb_build_object(
    'sks',               k.credits,
    'target_menit',      coalesce(k.credits, 0) * 45 * 60,
    'total_menit',       t.menit,
    'jumlah_aktivitas',  t.jumlah,
    'belum_diisi',       t.belum_diisi,
    'sks_setara',        floor(t.menit / 2700.0)::int,
    'memenuhi_target',   k.credits IS NOT NULL AND k.credits > 0 AND t.menit >= k.credits * 45 * 60,
    'per_jenis',         coalesce((SELECT jsonb_object_agg(jenis, jsonb_build_object('jumlah', jumlah, 'menit', menit, 'belum_diisi', belum_diisi)) FROM per_jenis), '{}'::jsonb),
    'cpmk',              coalesce((SELECT jsonb_agg(jsonb_build_object('kode', kode, 'deskripsi', deskripsi, 'jumlah_aktivitas', jumlah_aktivitas, 'menit', menit) ORDER BY ord) FROM cakupan), '[]'::jsonb)
  )
    FROM courses k CROSS JOIN total t
   WHERE k.id = p_course;
$$;
REVOKE ALL ON FUNCTION public.ringkasan_beban_belajar(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.ringkasan_beban_belajar(uuid) TO authenticated;

-- Sama dengan 20261112200000, kecuali penanda di atas tidak dihitung.
CREATE OR REPLACE FUNCTION public.rincian_beban_sertifikat(p_course uuid)
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  WITH materi AS (
    SELECT md.urut, md.nama, m.week_number, m.title, coalesce(m.estimasi_menit, 0) AS menit
      FROM materials m CROSS JOIN LATERAL public.modul_dari_pertemuan(m.week_number) md
     WHERE m.course_id = p_course
       AND m.id NOT IN (SELECT public.materi_diganti_ujian(p_course, true))
  ),
  modul AS (
    SELECT urut, nama,
           min(coalesce(week_number, 0)) AS dari, max(coalesce(week_number, 0)) AS sampai,
           string_agg(title, ', ' ORDER BY week_number, title) AS topik,
           sum(menit) AS menit
      FROM materi GROUP BY urut, nama
  ),
  lain AS (
    SELECT 100 AS urut, 'Tugas & proyek' AS nama, string_agg(title, ', ' ORDER BY created_at) AS topik,
           sum(coalesce(estimasi_menit, 0)) AS menit, count(*) AS n
      FROM assignments WHERE course_id = p_course
    UNION ALL
    SELECT 101, 'Forum diskusi', string_agg(title, ', ' ORDER BY created_at), sum(coalesce(estimasi_menit, 0)), count(*)
      FROM forums WHERE course_id = p_course
    UNION ALL
    SELECT 102, 'Kuis & latihan', string_agg(title, ', ' ORDER BY created_at),
           sum(coalesce(estimasi_menit, duration_minutes, 0)), count(*)
      FROM exams WHERE course_id = p_course AND is_published AND coalesce(exam_mode, 'ujian') <> 'ujian'
    UNION ALL
    SELECT 103, 'Evaluasi', string_agg(title, ', ' ORDER BY created_at),
           sum(coalesce(estimasi_menit, duration_minutes, 0)), count(*)
      FROM exams WHERE course_id = p_course AND is_published AND coalesce(exam_mode, 'ujian') = 'ujian'
  ),
  baris AS (
    SELECT urut, nama,
           CASE WHEN dari = 0 AND sampai = 0 THEN 'Materi umum'
                WHEN dari = sampai THEN 'Pertemuan ' || dari
                ELSE 'Pertemuan ' || dari || '–' || sampai END AS keterangan,
           topik, menit::integer AS menit
      FROM modul
    UNION ALL
    SELECT urut, nama, n || ' aktivitas', topik, menit::integer FROM lain WHERE n > 0
  ),
  total AS (SELECT coalesce(sum(menit), 0)::integer AS menit FROM baris)
  SELECT jsonb_build_object(
    'total_menit', t.menit,
    'sks_setara',  floor(t.menit / 2700.0)::integer,
    'baris',       coalesce((SELECT jsonb_agg(jsonb_build_object('nama', nama, 'keterangan', keterangan, 'topik', topik, 'menit', menit) ORDER BY urut) FROM baris), '[]'::jsonb))
    FROM total t;
$$;
REVOKE ALL ON FUNCTION public.rincian_beban_sertifikat(uuid) FROM PUBLIC, anon, authenticated;

COMMIT;
