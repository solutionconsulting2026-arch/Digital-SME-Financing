import type { PrescreenResponse, TrackedApplication } from '../types/api';

export interface BranchOption {
  id: string;
  state: string;
  city: string;
  name: string;
}

export const MALAYSIAN_BANKS = [
  'RHB Bank',
  'Maybank',
  'CIMB Bank',
  'Public Bank',
  'Hong Leong Bank',
  'AmBank',
  'Alliance Bank',
  'Affin Bank',
  'Bank Islam',
  'Bank Muamalat',
  'OCBC Bank',
  'UOB Malaysia',
  'Standard Chartered',
  'HSBC Bank',
];

export const RHB_BRANCHES: BranchOption[] = [
  { id: 'BR-KL-01', state: 'Kuala Lumpur', city: 'Kuala Lumpur', name: 'RHB Centre Jalan Tun Razak' },
  { id: 'BR-KL-02', state: 'Kuala Lumpur', city: 'Kuala Lumpur', name: 'RHB Bangsar' },
  { id: 'BR-KL-03', state: 'Kuala Lumpur', city: 'Kuala Lumpur', name: 'RHB Mid Valley' },
  { id: 'BR-KL-04', state: 'Kuala Lumpur', city: 'Kepong', name: 'RHB Kepong' },
  { id: 'BR-SEL-01', state: 'Selangor', city: 'Petaling Jaya', name: 'RHB Damansara Utama' },
  { id: 'BR-SEL-02', state: 'Selangor', city: 'Petaling Jaya', name: 'RHB SS2 Petaling Jaya' },
  { id: 'BR-SEL-03', state: 'Selangor', city: 'Subang Jaya', name: 'RHB Subang Jaya (USJ)' },
  { id: 'BR-SEL-04', state: 'Selangor', city: 'Shah Alam', name: 'RHB Shah Alam Seksyen 14' },
  { id: 'BR-SEL-05', state: 'Selangor', city: 'Klang', name: 'RHB Klang Bukit Tinggi' },
  { id: 'BR-SEL-06', state: 'Selangor', city: 'Puchong', name: 'RHB Puchong Jaya' },
  { id: 'BR-PNG-01', state: 'Penang', city: 'George Town', name: 'RHB Lebuh Pantai' },
  { id: 'BR-PNG-02', state: 'Penang', city: 'Butterworth', name: 'RHB Raja Uda Butterworth' },
  { id: 'BR-PNG-03', state: 'Penang', city: 'Bayan Lepas', name: 'RHB Bayan Baru' },
  { id: 'BR-JHR-01', state: 'Johor', city: 'Johor Bahru', name: 'RHB Johor Bahru City Square' },
  { id: 'BR-JHR-02', state: 'Johor', city: 'Johor Bahru', name: 'RHB Taman Molek' },
  { id: 'BR-JHR-03', state: 'Johor', city: 'Batu Pahat', name: 'RHB Batu Pahat' },
  { id: 'BR-PRK-01', state: 'Perak', city: 'Ipoh', name: 'RHB Ipoh Greentown' },
  { id: 'BR-MLK-01', state: 'Melaka', city: 'Melaka', name: 'RHB Melaka Raya' },
  { id: 'BR-SBH-01', state: 'Sabah', city: 'Kota Kinabalu', name: 'RHB Kota Kinabalu Gaya Street' },
  { id: 'BR-SWK-01', state: 'Sarawak', city: 'Kuching', name: 'RHB Kuching Jalan Tun Jugah' },
];

export const ASSIGNED_RMS = [
  { name: 'Imran Hakim', phone: '+60 12-678 4410', email: 'imran.hakim@rhbgroup.com' },
  { name: 'Nurul Huda Aziz', phone: '+60 19-334 8921', email: 'nurul.huda@rhbgroup.com' },
  { name: 'Kelvin Tan', phone: '+60 16-215 7740', email: 'kelvin.tan@rhbgroup.com' },
];

export const PRESCREEN_FIXTURES: Record<string, PrescreenResponse> = {
  '201901031904': {
    customerType: 'ETB',
    ongoingApplication: false,
    company: {
      name: 'Nusantara Organic Foods Sdn Bhd',
      entityType: 'Private Limited (Sdn Bhd)',
      incorporationDate: '2019-03-14',
      msic: {
        code: '46310',
        description: 'Wholesale of food, beverages and agricultural goods',
      },
      registeredAddress:
        'No. 45, Jalan SS 21/37, Damansara Utama, 47400 Petaling Jaya, Selangor',
      paidUpCapital: 500000,
    },
    directors: [
      {
        id: 'dir-1',
        name: 'Siti Binti Kassim',
        nric: '850312-10-5482',
        role: 'Managing Director',
        sharePct: 60,
        direct: true,
      },
      {
        id: 'dir-2',
        name: 'Lim Wei Jian',
        nric: '820918-14-5103',
        role: 'Director',
        sharePct: 30,
        direct: true,
      },
      {
        id: 'dir-3',
        name: 'Muthu Kumar',
        nric: '791104-08-5319',
        role: 'Director',
        sharePct: 10,
        direct: true,
      },
    ],
  },
  '202001045512': {
    customerType: 'NTB',
    ongoingApplication: false,
    company: {
      name: 'Vortex Logistics Sdn Bhd',
      entityType: 'Private Limited (Sdn Bhd)',
      incorporationDate: '2020-07-02',
      msic: {
        code: '49230',
        description: 'Freight transport by road',
      },
      registeredAddress:
        'Lot 18, Jalan Teknologi 3/5, Taman Sains Selangor, 47810 Petaling Jaya, Selangor',
      paidUpCapital: 350000,
    },
    directors: [
      {
        id: 'dir-1',
        name: 'Ahmad Faris bin Zulkifli',
        nric: '840522-10-5291',
        role: 'Managing Director',
        sharePct: 70,
        direct: true,
      },
      {
        id: 'dir-2',
        name: 'Tan Mei Ling',
        nric: '880115-14-5824',
        role: 'Director',
        sharePct: 30,
        direct: true,
      },
    ],
  },
  '201801004421': {
    customerType: 'ETB',
    ongoingApplication: true,
    ongoingRef: 'APP-2026-01781',
    ongoingStatus: 'Verification and documents',
    ongoingRm: 'Imran Hakim',
    ongoingRmPhone: '+60 12-678 4410',
    ongoingRmEmail: 'imran.hakim@rhbgroup.com',
    company: {
      name: 'Wawasan Precision Engineering Sdn Bhd',
      entityType: 'Private Limited (Sdn Bhd)',
      incorporationDate: '2018-02-11',
      msic: {
        code: '25920',
        description: 'Treatment and coating of metals; machining',
      },
      registeredAddress: 'No. 12, Jalan Perindustrian 4, 40000 Shah Alam, Selangor',
      paidUpCapital: 750000,
    },
    directors: [
      {
        id: 'dir-1',
        name: 'Hafizuddin bin Razak',
        nric: '800419-10-5511',
        role: 'Director',
        sharePct: 100,
        direct: true,
      },
    ],
  },
  '202201000001': {
    customerType: 'NTB',
    ongoingApplication: false,
    ssmUnavailable: true,
    company: {
      name: '',
      entityType: 'Private Limited (Sdn Bhd)',
      incorporationDate: '2022-01-15',
      msic: { code: '', description: '' },
      registeredAddress: '',
      paidUpCapital: 0,
    },
    directors: [
      {
        id: 'dir-1',
        name: '',
        nric: '',
        role: 'Director',
        sharePct: 100,
        direct: true,
      },
    ],
  },
  '202301000002': {
    customerType: 'NTB',
    ongoingApplication: false,
    ctosNoRecord: true,
    company: {
      name: 'Meridian Digital Services Sdn Bhd',
      entityType: 'Private Limited (Sdn Bhd)',
      incorporationDate: '2023-05-19',
      msic: {
        code: '62010',
        description: 'Computer programming activities',
      },
      registeredAddress: 'Unit 8-3, Menara Bangsar, 59000 Kuala Lumpur',
      paidUpCapital: 100000,
    },
    directors: [],
  },
};

export const SEEDED_APPLICATION: TrackedApplication = {
  ref: 'APP-2026-01781',
  companyName: 'Wawasan Precision Engineering Sdn Bhd',
  brn: '201801004421',
  product: 'TL_ONLINE',
  amount: 350000,
  tenureMonths: 48,
  concept: 'CONVENTIONAL',
  scorecard: 'IPINTAS',
  stage: 'PENDING_DOCUMENTS',
  assignedRm: {
    name: 'Imran Hakim',
    phone: '+60 12-678 4410',
    email: 'imran.hakim@rhbgroup.com',
  },
  tasks: [
    {
      id: 'task-seed-1',
      type: 'UPLOAD_BANK_STATEMENTS',
      status: 'OPEN',
      dueDate: '2026-12-15',
      payload: {
        requiredMonths: 6,
        note: 'Please upload the latest 6 months of your primary operating account statements.',
      },
    },
  ],
  directors: [
    {
      id: 'dir-1',
      name: 'Hafizuddin bin Razak',
      nric: '800419-10-5511',
      kycStatus: 'LINK_SENT',
      kycToken: 'demo-kyc-token-1',
    },
  ],
  documents: [],
  activity: [
    {
      at: '2026-12-07T09:15:00Z',
      text: 'Application APP-2026-01781 submitted and assigned to Imran Hakim.',
    },
    {
      at: '2026-12-07T14:30:00Z',
      text: 'Your RM requested 6 months of bank statements.',
    },
  ],
};
