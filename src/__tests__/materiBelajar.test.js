import { describe, it, expect } from 'vitest'
import { materiPunyaIsi } from '@/lib/materiBelajar'

describe('materiPunyaIsi (sama dengan aturan ajukan_sertifikat)', () => {
  it('materi pengganti UTS/UAS tanpa isi tidak dihitung', () => {
    expect(materiPunyaIsi({ title: 'Evaluasi materi pertemuan 1-7', attachments: [], webview_link: null, webslide_content: null })).toBe(false)
    expect(materiPunyaIsi({ attachments: null })).toBe(false)
    expect(materiPunyaIsi(null)).toBe(false)
  })
  it('materi dengan lampiran, tautan, atau slide dihitung', () => {
    expect(materiPunyaIsi({ attachments: [{ url: 'x' }] })).toBe(true)
    expect(materiPunyaIsi({ attachments: [], webview_link: 'https://drive' })).toBe(true)
    expect(materiPunyaIsi({ attachments: [], webslide_content: { slides: [] } })).toBe(true)
  })
})

import { ukuranRincian } from '@/lib/sertifikat'

describe('ukuranRincian (sertifikat belakang muat satu halaman)', () => {
  const baris = (n, panjang) => Array.from({ length: n }, () => ({ topik: 'x'.repeat(panjang) }))
  it('isi pendek memakai huruf terbesar', () => {
    expect(ukuranRincian(baris(6, 150)).topik).toBe(12.5)
  })
  it('makin panjang makin kecil, tidak pernah di bawah 9,5', () => {
    expect(ukuranRincian(baris(8, 250)).topik).toBe(11.5)
    expect(ukuranRincian(baris(8, 380)).topik).toBe(10.5)
    expect(ukuranRincian(baris(12, 500))).toMatchObject({ topik: 9.5, batasBaris: 4 })
    expect(ukuranRincian(baris(8, 250)).batasBaris).toBeUndefined()
    expect(ukuranRincian(null).topik).toBe(12.5)
  })
})
