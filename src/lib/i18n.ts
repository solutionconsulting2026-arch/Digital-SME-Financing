import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      common: {
        bankName: 'RHB Bank',
        portalName: 'SME Financing',
        continue: 'Continue',
        back: 'Back',
        edit: 'Edit',
        save: 'Save',
        cancel: 'Cancel',
        submit: 'Submit application',
        close: 'Close',
        retry: 'Try again',
        needHelp: 'Need help?',
        contactRm: 'Contact my RM',
        demoMode: 'Demo mode',
        loading: 'Loading...',
      },
      landing: {
        heroTitle: 'Financing for your business, decided in days',
        heroSubtitle: 'Apply digitally in 4 simple steps with SSM & CTOS pre-fill. Takes about 5 minutes.',
        startCta: 'Start application',
        resumeCta: 'Resume application',
        trackCta: 'Track an application',
        compareProducts: 'Not sure? Compare products',
        interestRate: 'Interest rate',
        profitRate: 'Profit rate',
      },
      steps: {
        business: 'Business verification',
        details: 'Details & financing',
        documents: 'Documents & submit',
        consent: 'Business owner consent',
        compactLabel: 'Step {{current}} of {{total}}',
      },
      tracker: {
        title: 'Application tracker',
        emptyTitle: 'Nothing needed from you right now',
        emptyBody: "We'll notify you here and by SMS as soon as your Relationship Manager sends an update or task.",
      },
    },
  },
  ms: {
    translation: {
      common: {
        bankName: 'RHB Bank',
        portalName: 'Pembiayaan PKS',
        continue: 'Teruskan',
        back: 'Kembali',
        edit: 'Sunting',
        save: 'Simpan',
        cancel: 'Batal',
        submit: 'Hantar permohonan',
        close: 'Tutup',
        retry: 'Cuba lagi',
        needHelp: 'Perlukan bantuan?',
        contactRm: 'Hubungi RM saya',
        demoMode: 'Mod demo',
        loading: 'Memuatkan...',
      },
      landing: {
        heroTitle: 'Pembiayaan untuk perniagaan anda, keputusan dalam beberapa hari',
        heroSubtitle: 'Mohon secara digital dalam 4 langkah mudah dengan pra-isian SSM & CTOS. Mengambil masa kira-kira 5 minit.',
        startCta: 'Mula permohonan',
        resumeCta: 'Sambung permohonan',
        trackCta: 'Jejak permohonan',
        compareProducts: 'Tidak pasti? Bandingkan produk',
        interestRate: 'Kadar faedah',
        profitRate: 'Kadar keuntungan',
      },
      steps: {
        business: 'Pengesahan perniagaan',
        details: 'Butiran & pembiayaan',
        documents: 'Dokumen & hantar',
        consent: 'Persetujuan pemilik perniagaan',
        compactLabel: 'Langkah {{current}} daripada {{total}}',
      },
      tracker: {
        title: 'Penjejak permohonan',
        emptyTitle: 'Tiada tindakan diperlukan daripada anda buat masa ini',
        emptyBody: 'Kami akan maklumkan anda di sini dan melalui SMS sebaik sahaja RM anda menghantar tugasan.',
      },
    },
  },
  zh: {
    translation: {
      common: {
        bankName: 'RHB Bank',
        portalName: '中小企业融资',
        continue: '继续',
        back: '返回',
        edit: '编辑',
        save: '保存',
        cancel: '取消',
        submit: '提交申请',
        close: '关闭',
        retry: '重试',
        needHelp: '需要帮助？',
        contactRm: '联系客户经理',
        demoMode: '演示模式',
        loading: '加载中...',
      },
      landing: {
        heroTitle: '为您的企业提供融资，数日内即可获批',
        heroSubtitle: '通过 SSM 和 CTOS 自动预填，仅需 4 个简单步骤即可完成申请，全程约 5 分钟。',
        startCta: '开始申请',
        resumeCta: '继续未完成的申请',
        trackCta: '查询申请进度',
        compareProducts: '不确定？对比融资产品',
        interestRate: '利率',
        profitRate: '利润率',
      },
      steps: {
        business: '企业验证',
        details: '企业详情与融资金额',
        documents: '上传文件并提交',
        consent: '企业主授权',
        compactLabel: '第 {{current}} 步，共 {{total}} 步',
      },
      tracker: {
        title: '申请进度追踪',
        emptyTitle: '目前无需您进行任何操作',
        emptyBody: '当您的客户经理发送新任务或更新状态时，我们将在此页面及通过短信通知您。',
      },
    },
  },
};

i18n.use(initReactI18next).init({
  resources,
  lng: 'en',
  fallbackLng: 'en',
  interpolation: {
    escapeValue: false,
  },
});

i18n.on('languageChanged', (lng) => {
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lng;
  }
});

export default i18n;
