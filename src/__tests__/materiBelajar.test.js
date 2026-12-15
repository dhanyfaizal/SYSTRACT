import { describe, it, expect } from 'vitest'
import { materiPunyaIsi, digantiUjian } from '@/lib/materiBelajar'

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

import { paskanRincian, rapikanTopik, UKURAN_RINCIAN } from '@/lib/sertifikat'

describe('paskanRincian (sertifikat belakang muat satu halaman)', () => {
  // Halaman tiruan: tinggi isi sebanding dengan ukuran huruf topik.
  const halaman = (tinggiPer) => {
    const gaya = {}
    return {
      gaya,
      style: { setProperty: (k, v) => { gaya[k] = v } },
      clientHeight: 100,
      get scrollHeight() { return parseFloat(gaya['--r-topik']) * tinggiPer / (gaya['--r-baris'] === 'none' ? 1 : 10) },
    }
  }
  it('isi pendek memakai ukuran terbesar', () => {
    expect(paskanRincian(halaman(1))).toBe(0)
  })
  it('mengecil sampai muat tanpa membatasi baris', () => {
    const h = halaman(9.8)
    expect(UKURAN_RINCIAN[paskanRincian(h)].topik).toBe(10)
    expect(h.gaya['--r-baris']).toBe('none')
  })
  it('isi sangat panjang dibatasi barisnya agar total jam tetap tampil', () => {
    expect(UKURAN_RINCIAN[paskanRincian(halaman(50))].batasBaris).toBe(4)
  })
})

describe('rapikanTopik', () => {
  it('menghapus koma setelah judul yang diakhiri titik', () => {
    expect(rapikanTopik('istilah dasar (error, failure)., Metodologi: model V, model W')).toBe('istilah dasar (error, failure). Metodologi: model V, model W')
    expect(rapikanTopik(null)).toBe('')
  })
})

describe('digantiUjian (jam evaluasi tidak dihitung dua kali)', () => {
  const penanda = { week_number: 8, attachments: [], webview_link: null, webslide_content: null }
  it('hanya penanda kosong yang ujiannya ada', () => {
    expect(digantiUjian(penanda, [{ type: 'uts' }])).toBe(true)
    expect(digantiUjian(penanda, [{ type: 'uas' }])).toBe(false)
    expect(digantiUjian(penanda, [])).toBe(false)
    expect(digantiUjian({ ...penanda, webslide_content: { slides: [] } }, [{ type: 'uts' }])).toBe(false)
    expect(digantiUjian({ ...penanda, week_number: 7 }, [{ type: 'uts' }])).toBe(false)
  })
})
