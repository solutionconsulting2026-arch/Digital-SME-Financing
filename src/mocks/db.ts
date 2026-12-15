import type {
  DraftApplication,
  TrackedApplication,
} from '../types/api';
import { SEEDED_APPLICATION } from './fixtures';

const DB_STORAGE_KEY = 'rhb-sme-mock-db-v1';

export interface MockDatabaseState {
  otpRequests: Record<string, { mobile: string; attempts: number; lockedUntil?: number }>;
  drafts: Record<string, DraftApplication & { savedAt: string }>;
  applications: Record<string, TrackedApplication>;
  nextAppSeq: number;
  simulatePrescreenError: boolean;
}

function getInitialDb(): MockDatabaseState {
  const base: MockDatabaseState = {
    otpRequests: {},
    drafts: {},
    applications: {
      [SEEDED_APPLICATION.ref]: structuredClone(SEEDED_APPLICATION),
    },
    nextAppSeq: 1801,
    simulatePrescreenError: false,
  };

  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const raw = window.localStorage.getItem(DB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as MockDatabaseState;
        return {
          ...base,
          ...parsed,
          simulatePrescreenError: false,
          applications: {
            [SEEDED_APPLICATION.ref]: structuredClone(SEEDED_APPLICATION),
            ...(parsed.applications || {}),
          },
        };
      }
    } catch {
      // ignore storage errors
    }
  }
  return base;
}

let dbState: MockDatabaseState = getInitialDb();

/**
 * The consent and document link apps (separate repos, same domain) write to the same
 * storage key, so every request re-reads it to pick up their changes.
 */
export function getDb(): MockDatabaseState {
  dbState = getInitialDb();
  return dbState;
}

export function persistDb(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(dbState));
    } catch {
      // ignore storage quota errors
    }
  }
}

export function resetDb(): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.removeItem(DB_STORAGE_KEY);
  }
  dbState = getInitialDb();
}
