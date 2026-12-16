import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { FinancingConcept, ProductId } from '../theme';
import type {
  CompanyProfile,
  CrmLeadSync,
  Director,
  DirectorConsent,
  DirectorMyKadUpload,
  DraftApplication,
  PrescreenResponse,
  Step,
  UploadedDraftDocument,
} from '../types/api';

/** localStorage that never throws: a full quota must not break the journey. */
const safeLocalStorage: Storage = {
  get length() {
    return localStorage.length;
  },
  clear: () => localStorage.clear(),
  key: (i) => localStorage.key(i),
  getItem: (k) => localStorage.getItem(k),
  removeItem: (k) => localStorage.removeItem(k),
  setItem: (k, v) => {
    try {
      localStorage.setItem(k, v);
    } catch (err) {
      console.warn('[draft] could not persist draft:', err);
    }
  },
};

function stripMyKadImages(
  uploads: DraftApplication['mykadUploads']
): DraftApplication['mykadUploads'] {
  if (!uploads) return uploads;
  return Object.fromEntries(
    Object.entries(uploads).map(([id, u]) => [
      id,
      { ...u, frontDataUrl: undefined, backDataUrl: undefined, selfieDataUrl: undefined },
    ])
  );
}

function createEmptyDraft(): DraftApplication {
  return {
    draftId: `draft-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    step: 'product',
    productId: 'TL_ONLINE',
    concept: 'CONVENTIONAL',
    business: {
      brn: '',
      incorporationDate: '',
      mobile: '+60 ',
      email: '',
      otpVerified: false,
    },
    company: {
      name: '',
      entityType: 'Private Limited (Sdn Bhd)',
      incorporationDate: '',
      msic: { code: '', description: '' },
      registeredAddress: '',
      paidUpCapital: 0,
      operatingAddress: '',
      sameAsRegistered: true,
      employees: '10-25',
      annualTurnover: '1000000',
      financialYear: String(new Date().getFullYear() - 1),
      totalAssets: '',
      website: '',
      source: 'SSM',
    },
    directors: [],
    contactDirectorId: undefined,
    financing: {
      amount: 500000,
      tenureMonths: 60,
      purpose: 'Working capital',
      purposeOther: '',
    },
    consents: {
      credit: false,
      pdpa: false,
      declaration: false,
      marketing: false,
    },
    documents: [],
    deferDocuments: false,
    mykadUploads: {},
    preferredBranchId: undefined,
    detailsConfirmed: false,
  };
}

interface DraftStoreState {
  draft: DraftApplication;
  authToken?: string;
  lastSubmittedRef?: string;
  lastAssignedRm?: { name: string; phone: string; email: string };
  demoBannerDismissed: boolean;
  setProductAndConcept: (productId: ProductId, concept: FinancingConcept) => void;
  setStep: (step: Step) => void;
  updateBusiness: (partial: Partial<DraftApplication['business']>) => void;
  setAuthToken: (token: string) => void;
  applyPrescreen: (prescreen: PrescreenResponse) => void;
  updateCompany: (partial: Partial<CompanyProfile>) => void;
  setDirectors: (directors: Director[]) => void;
  addDirector: (director: Director) => void;
  updateDirector: (id: string, partial: Partial<Director>) => void;
  removeDirector: (id: string) => void;
  setContactDirectorId: (id: string) => void;
  setDetailsConfirmed: (confirmed: boolean) => void;
  updateFinancing: (partial: Partial<DraftApplication['financing']>) => void;
  updateConsents: (partial: Partial<DraftApplication['consents']>) => void;
  addDraftDocument: (doc: UploadedDraftDocument) => void;
  removeDraftDocument: (id: string) => void;
  setDeferDocuments: (defer: boolean) => void;
  setDirectorMyKad: (directorId: string, partial: Partial<DirectorMyKadUpload>) => void;
  setPreferredBranchId: (branchId?: string) => void;
  setDirectorConsent: (directorId: string, partial: Partial<DirectorConsent>) => void;
  setEinvoice: (partial: NonNullable<DraftApplication['einvoice']>) => void;
  markSubmitted: (ref: string, rm: { name: string; phone: string; email: string }) => void;
  loadDraft: (loaded: DraftApplication) => void;
  setCrm: (crm: CrmLeadSync | undefined) => void;
  dismissDemoBanner: () => void;
  resetDraft: () => void;
}

export const useDraftStore = create<DraftStoreState>()(
  persist(
    (set) => ({
      draft: createEmptyDraft(),
      demoBannerDismissed: false,

      setProductAndConcept: (productId, concept) =>
        set((state) => ({
          draft: { ...state.draft, productId, concept },
        })),

      setStep: (step) =>
        set((state) => ({
          draft: { ...state.draft, step },
        })),

      updateBusiness: (partial) =>
        set((state) => ({
          draft: {
            ...state.draft,
            business: { ...state.draft.business, ...partial },
          },
        })),

      setAuthToken: (authToken) => set({ authToken }),

      applyPrescreen: (prescreen) =>
        set((state) => {
          const directors: Director[] = prescreen.directors.map((d) => ({
            ...d,
            source: prescreen.ctosNoRecord || prescreen.ssmUnavailable ? 'MANUAL' : 'CTOS',
          }));
          return {
            draft: {
              ...state.draft,
              prescreen,
              company: {
                ...state.draft.company,
                name: prescreen.company.name,
                entityType: prescreen.company.entityType,
                incorporationDate:
                  prescreen.company.incorporationDate || state.draft.business.incorporationDate,
                msic: prescreen.company.msic,
                registeredAddress: prescreen.company.registeredAddress,
                paidUpCapital: prescreen.company.paidUpCapital,
                operatingAddress: state.draft.company.sameAsRegistered
                  ? prescreen.company.registeredAddress
                  : state.draft.company.operatingAddress,
                source: prescreen.ssmUnavailable ? 'MANUAL' : 'SSM',
              },
              directors,
              contactDirectorId: directors[0]?.id,
            },
          };
        }),

      updateCompany: (partial) =>
        set((state) => ({
          draft: {
            ...state.draft,
            company: { ...state.draft.company, ...partial },
          },
        })),

      setDirectors: (directors) =>
        set((state) => ({
          draft: { ...state.draft, directors },
        })),

      addDirector: (director) =>
        set((state) => {
          const next = [...state.draft.directors, director];
          return {
            draft: {
              ...state.draft,
              directors: next,
              contactDirectorId: state.draft.contactDirectorId || director.id,
            },
          };
        }),

      updateDirector: (id, partial) =>
        set((state) => ({
          draft: {
            ...state.draft,
            directors: state.draft.directors.map((d) =>
              d.id === id ? { ...d, ...partial } : d
            ),
          },
        })),

      removeDirector: (id) =>
        set((state) => {
          const next = state.draft.directors.filter((d) => d.id !== id);
          return {
            draft: {
              ...state.draft,
              directors: next,
              contactDirectorId:
                state.draft.contactDirectorId === id
                  ? next[0]?.id
                  : state.draft.contactDirectorId,
            },
          };
        }),

      setContactDirectorId: (contactDirectorId) =>
        set((state) => ({
          draft: { ...state.draft, contactDirectorId },
        })),

      setDetailsConfirmed: (detailsConfirmed) =>
        set((state) => ({
          draft: { ...state.draft, detailsConfirmed },
        })),

      updateFinancing: (partial) =>
        set((state) => ({
          draft: {
            ...state.draft,
            financing: { ...state.draft.financing, ...partial },
          },
        })),

      updateConsents: (partial) =>
        set((state) => ({
          draft: {
            ...state.draft,
            consents: { ...state.draft.consents, ...partial },
          },
        })),

      addDraftDocument: (doc) =>
        set((state) => ({
          draft: {
            ...state.draft,
            documents: [...(state.draft.documents || []), doc],
          },
        })),

      removeDraftDocument: (id) =>
        set((state) => ({
          draft: {
            ...state.draft,
            documents: (state.draft.documents || []).filter((d) => d.id !== id),
          },
        })),

      setDeferDocuments: (deferDocuments) =>
        set((state) => ({
          draft: { ...state.draft, deferDocuments },
        })),

      setDirectorMyKad: (directorId, partial) =>
        set((state) => {
          const prev = state.draft.mykadUploads?.[directorId] || { directorId };
          return {
            draft: {
              ...state.draft,
              mykadUploads: {
                ...(state.draft.mykadUploads || {}),
                [directorId]: { ...prev, ...partial, directorId },
              },
            },
          };
        }),

      setDirectorConsent: (directorId, partial) =>
        set((state) => {
          const prev = state.draft.directorConsents?.[directorId] || {
            directorId,
            status: 'PENDING' as const,
          };
          return {
            draft: {
              ...state.draft,
              directorConsents: {
                ...(state.draft.directorConsents || {}),
                [directorId]: { ...prev, ...partial, directorId },
              },
            },
          };
        }),

      setEinvoice: (partial) =>
        set((state) => ({
          draft: { ...state.draft, einvoice: { ...(state.draft.einvoice || {}), ...partial } },
        })),

      setPreferredBranchId: (preferredBranchId) =>
        set((state) => ({
          draft: { ...state.draft, preferredBranchId },
        })),

      markSubmitted: (ref, rm) =>
        set((state) => ({
          lastSubmittedRef: ref,
          lastAssignedRm: rm,
          draft: { ...state.draft, step: 'submitted' },
        })),

      loadDraft: (loaded) => set({ draft: loaded }),

      setCrm: (crm) =>
        set((state) => ({
          draft: { ...state.draft, crm },
        })),

      dismissDemoBanner: () => set({ demoBannerDismissed: true }),

      resetDraft: () =>
        set({
          draft: createEmptyDraft(),
          authToken: undefined,
        }),
    }),
    {
      name: 'sme-digital-v1',
      storage: createJSONStorage(() => safeLocalStorage),
      // MyKad photos are large base64 data URLs; persisting them overflows the
      // ~5 MB localStorage quota. Keep them in memory only (file names persist).
      partialize: (state) => ({
        ...state,
        draft: { ...state.draft, mykadUploads: stripMyKadImages(state.draft.mykadUploads) },
      }),
    }
  )
);
