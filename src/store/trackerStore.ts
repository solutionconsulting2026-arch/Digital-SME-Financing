import { create } from 'zustand';
import type { TrackedApplication } from '../types/api';

export interface AppNotification {
  id: string;
  text: string;
  at: string;
  read: boolean;
}

export interface ToastItem {
  id: string;
  title: string;
  message?: string;
  tone?: 'info' | 'success' | 'warning';
}

interface TrackerStoreState {
  application: TrackedApplication | null;
  loading: boolean;
  error: string | null;
  notifications: AppNotification[];
  toasts: ToastItem[];
  setApplication: (app: TrackedApplication, detectChanges?: boolean) => void;
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
  markAllRead: () => void;
  clearTracker: () => void;
}

const STAGE_LABEL: Record<string, string> = {
  LEAD_RECEIVED: 'Application submitted',
  PENDING_CONSENT: 'Verification and documents',
  PENDING_DOCUMENTS: 'Verification and documents',
  APPLICATION_RECEIVED: 'Assessment',
  PENDING_AIP_ACCEPTANCE: 'Offer in principle',
  PENDING_SITE_VISIT: 'Site visit',
  RMTL_CONCURRENCE: 'Final approval',
  PENDING_CREDIT_ASSESSMENT: 'Final approval',
  APPROVED: 'Approved',
  DECLINED: 'Not approved',
};

const TASK_LABEL: Record<string, string> = {
  DIRECTOR_EKYC: 'Director identity verification requested',
  UPLOAD_BANK_STATEMENTS: 'Bank statements requested',
  UPLOAD_SUPPORTING_DOC: 'Supporting document requested',
  AIP_OFFER: 'Your offer in principle is ready',
  SITE_VISIT_SCHEDULE: 'Site visit slot proposed',
};

export const useTrackerStore = create<TrackerStoreState>((set, get) => ({
  application: null,
  loading: false,
  error: null,
  notifications: [],
  toasts: [],

  setApplication: (nextApp, detectChanges = true) => {
    const prev = get().application;
    const newNotifications: AppNotification[] = [];
    const newToasts: ToastItem[] = [];

    if (detectChanges && prev && prev.ref === nextApp.ref) {
      if (prev.stage !== nextApp.stage) {
        const label = STAGE_LABEL[nextApp.stage] || nextApp.stage;
        const text = `Status updated: ${label}`;
        newNotifications.push({
          id: `notif-stage-${Date.now()}`,
          text,
          at: new Date().toISOString(),
          read: false,
        });
        newToasts.push({
          id: `toast-stage-${Date.now()}`,
          title: 'Application status updated',
          message: label,
          tone: nextApp.stage === 'APPROVED' ? 'success' : 'info',
        });
      }

      const prevTaskIds = new Set(prev.tasks.map((t) => t.id));
      for (const task of nextApp.tasks) {
        if (!prevTaskIds.has(task.id)) {
          const label = TASK_LABEL[task.type] || 'New task from your RM';
          newNotifications.push({
            id: `notif-task-${task.id}`,
            text: label,
            at: new Date().toISOString(),
            read: false,
          });
          newToasts.push({
            id: `toast-task-${task.id}`,
            title: 'New action required',
            message: label,
            tone: 'info',
          });
        }
      }

      if (!prev.takenOverBy && nextApp.takenOverBy) {
        const text = `Your RM ${nextApp.takenOverBy} is completing this application with you.`;
        newNotifications.push({
          id: `notif-takeover-${Date.now()}`,
          text,
          at: new Date().toISOString(),
          read: false,
        });
        newToasts.push({
          id: `toast-takeover-${Date.now()}`,
          title: 'RM session active',
          message: text,
          tone: 'warning',
        });
      }
    }

    set((state) => ({
      application: nextApp,
      error: null,
      notifications: [...newNotifications, ...state.notifications].slice(0, 20),
      toasts: [...state.toasts, ...newToasts],
    }));
  },

  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  addToast: (toast) =>
    set((state) => ({
      toasts: [
        ...state.toasts,
        { ...toast, id: `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}` },
      ],
    })),

  dismissToast: (id) =>
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    })),

  markAllRead: () =>
    set((state) => ({
      notifications: state.notifications.map((n) => ({ ...n, read: true })),
    })),

  clearTracker: () =>
    set({
      application: null,
      error: null,
      notifications: [],
      toasts: [],
    }),
}));
