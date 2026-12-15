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
