export interface LawProposal {
  id: string;
  title: string;
  requiredInfluence: number;
  durationTurns: number; // 0 = efek instan, >0 = berlaku selama N putaran
  description: string;
  proposerImpact: string;
  coalitionImpact?: string;
  rivalImpact: string;
  effectType: 'ANTI_KPK' | 'LUXURY_TAX' | 'UMKM_SUBSIDY' | 'FREE_PARKING' | 'BANSOS_ORDAL' | 'PROGRESSIVE_TAX_DRASTIC' | 'ASSET_CONFISCATION_ACT';
  icon: string;
  fluff: string;
  isCoalitionOnly?: boolean;
}

export const LAW_PROPOSALS: LawProposal[] = [
  {
    id: 'uu_pajak_progresif_drastis',
    title: 'RUU Pajak Progresif Drastis (Koalisi Parlemen)',
    requiredInfluence: 65,
    durationTurns: 0,
    effectType: 'PROGRESSIVE_TAX_DRASTIC',
    isCoalitionOnly: true,
    icon: '⚖️',
    description: 'Pajak kekayaan drastis 25% dipungut serentak dari seluruh rival non-koalisi! Total hasil pajak dibagi rata 50:50 ke rekening kedua anggota koalisi, dan seluruh rival terkena stres +20%.',
    proposerImpact: 'Terima 50% total pajak rival',
    coalitionImpact: 'Mitra koalisi terima 50% total pajak',
    rivalImpact: 'Non-koalisi bayar 25% kas & stres +20%',
    fluff: '"Dua fraksi mayoritas bersekutu menekan para oligarki oposisi."'
  },
  {
    id: 'uu_penyitaan_aset',
    title: 'RUU Perampasan & Sita Aset Rival (Koalisi Parlemen)',
    requiredInfluence: 75,
    durationTurns: 0,
    effectType: 'ASSET_CONFISCATION_ACT',
    isCoalitionOnly: true,
    icon: '🏛️',
    description: 'Mencabut dan menyita 1 sertifikat tanah terbaik milik rival terkaya non-koalisi kembali ke negara, serta mendenda rival Rp 25.000.000 tunai yang dibagi ke kas koalisi! Stres korban melonjak +30%.',
    proposerImpact: 'Terima Rp 12,5 Jt dari denda rival',
    coalitionImpact: 'Mitra koalisi terima Rp 12,5 Jt',
    rivalImpact: 'Rival terkaya kehilangan 1 aset terbaik, -Rp 25 Jt, stres +30%',
    fluff: '"Bila koalisi mengetuk palu, tak ada benteng hukum yang tak bisa diruntuhkan."'
  },
  {
    id: 'uu_anti_kpk',
    title: 'RUU Pelemahan Wewenang Penyadapan KPK',
    requiredInfluence: 45,
    durationTurns: 4,
    effectType: 'ANTI_KPK',
    icon: '🛡️',
    description: 'Mengharuskan izin dewan pengawas sebelum OTT. Risiko tertangkap KPK turun 50% bagi Anda!',
    proposerImpact: 'Imunitas parsial OTT KPK selama 4 putaran',
    rivalImpact: 'Tidak mengubah radar KPK lawan',
    fluff: '"Demi menjaga hak asasi dan kepastian hukum para pengusaha dermawan."'
  },
  {
    id: 'uu_pajak_mewah',
    title: 'RUU Pajak Kekayaan Ekstra & Jet Pribadi',
    requiredInfluence: 50,
    durationTurns: 0,
    effectType: 'LUXURY_TAX',
    icon: '💰',
    description: 'Mewajibkan seluruh pemain lawan yang memiliki kas tunai ≥ Rp 50 Juta membayar pajak kekayaan 15% yang ditransfer langsung ke kas Anda!',
    proposerImpact: 'Terima seluruh pungutan 15% kas lawan',
    rivalImpact: 'Lawan dengan kas ≥ Rp 50 Jt dipotong 15%',
    fluff: '"Pemerataan ekonomi berkeadilan sosial bagi kawan satu fraksi."'
  },
  {
    id: 'uu_umkm_subsidi',
    title: 'RUU Insentif Usaha & Monopoli Pasar',
    requiredInfluence: 40,
    durationTurns: 3,
    effectType: 'UMKM_SUBSIDY',
    icon: '🏪',
    description: 'Memberikan subsidi negara yang melipatgandakan sewa seluruh properti milik Anda sebesar +35% selama 3 putaran.',
    proposerImpact: 'Sewa properti Anda +35% selama 3 putaran',
    rivalImpact: 'Lawan membayar tarif sewa lebih tinggi di aset Anda',
    fluff: '"Mendongkrak daya saing ekonomi mikro melalui proteksi regulasi."'
  },
  {
    id: 'uu_bebas_pungli',
    title: 'RUU Plat Khusus Kebal Razia & Parkir',
    requiredInfluence: 35,
    durationTurns: 4,
    effectType: 'FREE_PARKING',
    icon: '🚗',
    description: 'Dapatkan plat dinas RF / ZZ sakti. Anda kebal dari denda Razia, Uji Emisi, dan Tukang Parkir Liar!',
    proposerImpact: 'Kebal denda jalanan selama 4 putaran',
    rivalImpact: 'Tidak berdampak langsung ke lawan',
    fluff: '"Sirene strobo menyala, jalan raya milik bersama tapi kami yang diprioritaskan."'
  },
  {
    id: 'uu_bansos_ordal',
    title: 'RUU Alokasi Dana Aspirasi Dapil',
    requiredInfluence: 40,
    durationTurns: 0,
    effectType: 'BANSOS_ORDAL',
    icon: '📦',
    description: 'Kucurkan dana aspirasi APBN langsung ke rekening Anda sebesar Rp 45.000.000 secara tunai.',
    proposerImpact: '+Rp 45 Jt kas tunai instan',
    rivalImpact: 'Tidak berdampak langsung ke lawan',
    fluff: '"Penyerapan anggaran belanja daerah demi kemaslahatan konstituen terpilih."'
  }
];

export const BREAKING_NEWS_TEMPLATES = [
  {
    id: 'ppn_12',
    headline: 'BREAKING NEWS: Kenaikan PPN 12% Resmi Berlaku Hari Ini!',
    detail: 'Daya beli masyarakat tertekan. Inflasi melonjak +2.5% dan harga sewa properti naik serentak.',
    impactType: 'INFLATION' as const,
    impactSummary: 'Inflasi +2.5% · Biaya sewa seluruh properti meningkat.'
  },
  {
    id: 'reshuffle_kabinet',
    headline: 'BREAKING NEWS: Reshuffle Kabinet Kilat di Istana Negara!',
    detail: 'Menteri Koordinator diganti. Fluktuasi suku bunga acuan BI naik +0.75% menahan pelarian modal.',
    impactType: 'INFLATION' as const,
    impactSummary: 'BI Rate naik +0.75% · Tagihan pengeluaran bertambah.'
  },
  {
    id: 'ott_serentak',
    headline: 'BREAKING NEWS: KPK Gelar Operasi Tangkap Tangan Serentak!',
    detail: 'Penyidik menyegel sejumlah kantor dinas rekanan proyek. Seluruh pemain di Rute Korupsi dalam bahaya besar.',
    impactType: 'CORRUPTION_CRACKDOWN' as const,
    impactSummary: 'Pengawasan OTT diperketat · Radar KPK seluruh pemain +20%!'
  },
  {
    id: 'subsidi_bbm_dibatasi',
    headline: 'BREAKING NEWS: Kuota Pertalite Dibatasi Hanya Untuk Motor Tertentu!',
    detail: 'Antrean SPBU mengular 2 kilometer. Seluruh pemain terkena stres tambahan +15% akibat macet bensin.',
    impactType: 'SUBSIDY_CUT' as const,
    impactSummary: 'Stres seluruh pemain naik +15% · Biaya hidup meningkat.'
  },
  {
    id: 'server_pdn_down',
    headline: 'BREAKING NEWS: Server Pusat Data Nasional Eror Password Default!',
    detail: 'Layanan publik lumpuh total. Kantor Kelurahan dan Dukcapil macet parah.',
    impactType: 'TAX' as const,
    impactSummary: 'Birokrasi kacau · Biaya pengurusan dokumen naik 2x lipat.'
  },
  {
    id: 'rupiah_tembus_16800',
    headline: 'BREAKING NEWS: Kurs Rupiah Melemah Tembus Rp 16.800/USD!',
    detail: 'Harga barang impor dan bahan baku industri melonjak serentak di pasar domestik.',
    impactType: 'INFLATION' as const,
    impactSummary: 'Inflasi +2.0% · Biaya sewa dan kebutuhan pokok meningkat.'
  },
  {
    id: 'tapera_wajib',
    headline: 'BREAKING NEWS: Wacana Potongan Iuran Wajib Baru Gaji Pekerja!',
    detail: 'Serikat pekerja menggelar aksi protes nasional menolak pemotongan gaji tambahan.',
    impactType: 'SUBSIDY_CUT' as const,
    impactSummary: 'Stres seluruh pemain +15% akibat tekanan biaya hidup.'
  },
  {
    id: 'operasi_satgas_aset',
    headline: 'BREAKING NEWS: Satgas LHKPN & KPK Sisir Rekening Pejabat Daerah!',
    detail: 'Pelaporan kekayaan tidak wajar langsung ditandai sistem pemantau transaksi.',
    impactType: 'CORRUPTION_CRACKDOWN' as const,
    impactSummary: 'Pengawasan aset diperketat · Radar KPK seluruh pemain +20%!'
  }
];
