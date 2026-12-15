import { Link } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'

// Kebijakan Privasi SYSTRACT (UU No. 27 Tahun 2022 tentang Pelindungan Data Pribadi).
// Isi disusun dari data yang benar-benar diproses aplikasi; tinjau ulang setiap kali fitur yang
// menyentuh data pribadi berubah, dan perbarui TANGGAL_BERLAKU.
// TODO(pengelola): isi KONTAK_PRIVASI dengan alamat email resmi pengelola data sebelum diluncurkan.
// Selama kosong, halaman mengarahkan peserta ke administrator lewat instruktur.
const KONTAK_PRIVASI = ''

function Kontak() {
  return KONTAK_PRIVASI
    ? <a href={`mailto:${KONTAK_PRIVASI}`}>{KONTAK_PRIVASI}</a>
    : <>administrator SYSTRACT melalui instruktur kursus Anda</>
}
const TANGGAL_BERLAKU = '15 Desember 2026'

const bagian = { margin: '28px 0 8px', fontSize: 16, fontWeight: 800, color: 'var(--gray-900)' }
const teks = { margin: '0 0 10px', fontSize: 14, lineHeight: 1.7, color: 'var(--gray-700)' }
const daftar = { margin: '0 0 10px', paddingLeft: 20, fontSize: 14, lineHeight: 1.7, color: 'var(--gray-700)' }

export default function KebijakanPrivasi() {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-page, #f8fafc)', padding: '32px 16px' }}>
      <article className="card" style={{ maxWidth: 760, margin: '0 auto', padding: '28px clamp(18px, 4vw, 40px) 36px' }}>
        <Link to="/login" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13, color: 'var(--indigo-600)', textDecoration: 'none' }}>
          <ArrowLeft size={14} /> Kembali
        </Link>

        <header style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '18px 0 6px' }}>
          <ShieldCheck size={28} color="var(--indigo-600)" aria-hidden="true" />
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: 'var(--gray-900)' }}>Kebijakan Privasi</h1>
        </header>
        <p style={{ ...teks, color: 'var(--gray-500)', fontSize: 13 }}>Berlaku sejak {TANGGAL_BERLAKU}</p>

        <p style={teks}>
          SYSTRACT adalah platform kursus daring STIKOM Yos Sudarso. Kebijakan ini menjelaskan data pribadi apa yang kami
          kumpulkan, untuk apa, siapa yang dapat melihatnya, dan hak Anda atas data tersebut sesuai Undang-Undang
          Nomor 27 Tahun 2022 tentang Pelindungan Data Pribadi. Dengan masuk dan menggunakan SYSTRACT, Anda menyatakan
          telah membaca kebijakan ini.
        </p>

        <h2 style={bagian}>1. Pengendali data</h2>
        <p style={teks}>
          Pengendali data pribadi di SYSTRACT adalah STIKOM Yos Sudarso. Pertanyaan dan permintaan terkait data pribadi
          dapat dikirim ke <Kontak />.
        </p>

        <h2 style={bagian}>2. Data yang kami kumpulkan</h2>
        <ul style={daftar}>
          <li><strong>Data akun dari Google</strong>: nama, alamat email, dan foto profil, saat Anda masuk dengan akun Google.</li>
          <li><strong>Data profil</strong> yang Anda isi: NIM, program studi, dan foto profil bila Anda menggantinya.</li>
          <li>
            <strong>Data kegiatan belajar</strong>: kursus yang Anda ikuti, progres dan lama membaca materi, jawaban
            latihan dan soal video, jawaban dan nilai ujian, tugas yang Anda kumpulkan (berupa tautan berkas, misalnya
            Google Drive), tulisan di forum diskusi, poin, nilai akhir, serta pengajuan dan penerbitan sertifikat.
          </li>
          <li>
            <strong>Catatan integritas ujian</strong>: pada ujian yang diawasi, sistem mencatat berapa kali Anda
            berpindah tab atau keluar dari layar penuh. Kami tidak merekam layar, kamera, atau mikrofon.
          </li>
          <li>
            <strong>Data di perangkat Anda</strong>: browser menyimpan preferensi tampilan (mis. tema gelap) dan cadangan
            progres belajar di penyimpanan lokal perangkat. Kami tidak memakai cookie iklan atau pelacak pihak ketiga.
          </li>
          <li>
            <strong>Catatan galat teknis</strong>: bila pemantauan galat diaktifkan, sistem mengirim pesan galat dan
            halaman tempat galat terjadi, ditandai dengan ID akun saja, tanpa nama, email, atau isi jawaban.
          </li>
        </ul>

        <h2 style={bagian}>3. Untuk apa data digunakan</h2>
        <ul style={daftar}>
          <li>Menyelenggarakan kursus: menampilkan materi, mencatat progres, dan membuka topik berikutnya.</li>
          <li>Menilai tugas, latihan, dan ujian, serta menghitung nilai akhir.</li>
          <li>Menerbitkan sertifikat kompetensi dan memungkinkan pihak lain memverifikasi keasliannya.</li>
          <li>Menjaga keamanan akun dan integritas ujian.</li>
          <li>Memperbaiki layanan, misalnya menemukan dan memperbaiki galat.</li>
          <li>Memenuhi kewajiban akademik dan administratif institusi.</li>
        </ul>
        <p style={teks}>
          Dasar pemrosesannya adalah persetujuan Anda, pelaksanaan layanan pendidikan yang Anda ikuti, dan pemenuhan
          kewajiban hukum institusi. Kami tidak menjual data pribadi Anda dan tidak memakainya untuk iklan.
        </p>

        <h2 style={bagian}>4. Siapa yang dapat melihat data Anda</h2>
        <ul style={daftar}>
          <li><strong>Instruktur pengampu</strong> kursus yang Anda ikuti: profil, progres, jawaban, tugas, nilai, dan catatan integritas ujian di kursus tersebut.</li>
          <li><strong>Administrator SYSTRACT</strong>: untuk pengelolaan akun, pendaftaran kursus, dan bantuan teknis.</li>
          <li><strong>Peserta lain</strong>: hanya nama dan tulisan Anda di forum diskusi kursus yang sama.</li>
          <li>
            <strong>Siapa pun yang memegang nomor atau kode QR sertifikat Anda</strong>: halaman verifikasi publik
            menampilkan nama, nama kursus, nomor sertifikat, tanggal terbit, jam belajar, dan kompetensi. Halaman ini
            tidak menampilkan email, NIM, atau nilai.
          </li>
        </ul>
        <p style={teks}>
          Pembatasan akses ini diterapkan di basis data, bukan hanya di tampilan aplikasi.
        </p>

        <h2 style={bagian}>5. Pihak yang membantu kami memproses data</h2>
        <ul style={daftar}>
          <li><strong>Google</strong>: layanan masuk (login) dan Google Drive untuk lampiran materi dan tugas.</li>
          <li><strong>Supabase</strong>: basis data dan penyimpanan berkas (misalnya foto profil).</li>
          <li><strong>Vercel</strong>: hosting aplikasi.</li>
          <li><strong>GitHub</strong>: penyimpanan cadangan basis data yang terenkripsi.</li>
          <li>
            <strong>Penyedia kecerdasan buatan</strong>: membantu instruktur menyusun materi dan soal. Yang dikirim
            hanya konten kursus yang disusun instruktur, bukan data peserta.
          </li>
        </ul>
        <p style={teks}>
          Sebagian server penyedia tersebut dapat berada di luar Indonesia. Kami memilih penyedia yang menerapkan
          standar keamanan yang memadai dan hanya memberikan data yang diperlukan untuk layanannya.
        </p>

        <h2 style={bagian}>6. Penyimpanan dan keamanan</h2>
        <ul style={daftar}>
          <li>Data dikirim melalui koneksi terenkripsi (HTTPS).</li>
          <li>Akses ke data dibatasi menurut peran (peserta, instruktur, administrator).</li>
          <li>Cadangan basis data dibuat setiap hari, dienkripsi, dan disimpan paling lama 30 hari.</li>
          <li>
            Data akun dan kegiatan belajar disimpan selama akun Anda aktif dan selama diperlukan untuk keperluan
            akademik. Data sertifikat yang telah terbit disimpan agar keasliannya tetap dapat diverifikasi.
          </li>
        </ul>

        <h2 style={bagian}>7. Hak Anda</h2>
        <p style={teks}>Sesuai UU Pelindungan Data Pribadi, Anda berhak untuk:</p>
        <ul style={daftar}>
          <li>mendapatkan informasi dan salinan data pribadi Anda;</li>
          <li>memperbaiki data yang tidak akurat (sebagian dapat Anda ubah sendiri di halaman Profil);</li>
          <li>meminta penghapusan data atau penutupan akun;</li>
          <li>menarik kembali persetujuan pemrosesan data;</li>
          <li>mengajukan keberatan atas pemrosesan tertentu.</li>
        </ul>
        <p style={teks}>
          Kirim permintaan ke <Kontak /> dari akun atau email yang terdaftar.
          Kami menanggapi paling lambat 3 × 24 jam sejak permintaan diterima. Penghapusan data dapat membuat sertifikat
          yang telah terbit tidak lagi dapat diverifikasi, dan sebagian data dapat tetap kami simpan bila diwajibkan
          peraturan akademik.
        </p>

        <h2 style={bagian}>8. Perubahan kebijakan</h2>
        <p style={teks}>
          Kebijakan ini dapat diperbarui bila layanan atau peraturan berubah. Tanggal berlaku di atas menunjukkan versi
          terakhir. Perubahan penting akan kami umumkan melalui pengumuman di SYSTRACT.
        </p>
      </article>
    </div>
  )
}
