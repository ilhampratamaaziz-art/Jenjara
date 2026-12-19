import {
  createSeedAuditLogs,
  createSeedNotifications,
  createSeedSubmissions,
  DEFAULT_PERSONA_ID,
  DEMO_PERSONAS,
} from './seedData';
import type { PersistedWorkspaceState } from './types';

export const STORAGE_KEY = 'jenjara_workspace_state_v3';
export const SCHEMA_VERSION = 3;

export interface PersistenceAdapter {
  load(): PersistedWorkspaceState;
  save(state: PersistedWorkspaceState): void;
  reset(): PersistedWorkspaceState;
}

export function buildSeedState(): PersistedWorkspaceState {
  return {
    schemaVersion: SCHEMA_VERSION,
    submissions: createSeedSubmissions(),
    auditLogs: createSeedAuditLogs(),
    notifications: createSeedNotifications(),
    activePersonaId: DEFAULT_PERSONA_ID,
    lastUpdatedAt: new Date().toISOString(),
  };
}

function deduplicateById<T extends { id: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  const result: T[] = [];
  for (const item of items) {
    if (!item || typeof item.id !== 'string' || seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

function isValidPersistedState(data: unknown): data is PersistedWorkspaceState {
  if (!data || typeof data !== 'object') return false;
  const candidate = data as Partial<PersistedWorkspaceState>;
  return (
    candidate.schemaVersion === SCHEMA_VERSION &&
    Array.isArray(candidate.submissions) &&
    Array.isArray(candidate.auditLogs) &&
    Array.isArray(candidate.notifications) &&
    typeof candidate.activePersonaId === 'string' &&
    candidate.submissions.every(
      (s) => s && typeof s.id === 'string' && typeof s.submissionNumber === 'string' && Array.isArray(s.approvalRoute),
    )
  );
}

function sanitizePersistedState(state: PersistedWorkspaceState): PersistedWorkspaceState {
  const validPersona = DEMO_PERSONAS.some((p) => p.id === state.activePersonaId)
    ? state.activePersonaId
    : DEFAULT_PERSONA_ID;

  const validRules =
    Array.isArray(state.rules) &&
    state.rules.length > 0 &&
    state.rules.every(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        typeof r.minAmount === 'number' &&
        Number.isFinite(r.minAmount) &&
        (r.maxAmount === null || (typeof r.maxAmount === 'number' && Number.isFinite(r.maxAmount))) &&
        Array.isArray(r.steps) &&
        r.steps.length > 0,
    )
      ? deduplicateById(state.rules)
      : undefined;

  const validDelegations =
    Array.isArray(state.delegations) &&
    state.delegations.every(
      (d) =>
        d &&
        typeof d.id === 'string' &&
        typeof d.delegatorId === 'string' &&
        typeof d.delegateId === 'string' &&
        typeof d.validFrom === 'string' &&
        typeof d.validUntil === 'string',
    )
      ? deduplicateById(state.delegations)
      : undefined;

  const validRuleChanges =
    Array.isArray(state.ruleChangeRequests) &&
    state.ruleChangeRequests.every(
      (r) =>
        r &&
        typeof r.id === 'string' &&
        typeof r.ruleId === 'string' &&
        typeof r.makerId === 'string' &&
        typeof r.status === 'string',
    )
      ? deduplicateById(state.ruleChangeRequests)
      : undefined;

  return {
    ...state,
    schemaVersion: SCHEMA_VERSION,
    submissions: deduplicateById(state.submissions),
    auditLogs: deduplicateById(state.auditLogs).sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime(),
    ),
    notifications: deduplicateById(state.notifications).slice(0, 25),
    activePersonaId: validPersona,
    rules: validRules,
    delegations: validDelegations,
    ruleChangeRequests: validRuleChanges,
  };
}

/**
 * Centralized LocalStorage persistence layer for prototype/demo mode.
 * Catatan arsitektur: LocalStorage hanya untuk demonstrasi sisi klien dan bukan penyimpanan
 * multi-user produksi. Interface PersistenceAdapter memungkinkan substitusi langsung ke REST/API backend.
 */
export const localStoragePersistence: PersistenceAdapter = {
  load(): PersistedWorkspaceState {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        const seed = buildSeedState();
        this.save(seed);
        return seed;
      }
      const parsed: unknown = JSON.parse(raw);
      if (!isValidPersistedState(parsed)) {
        const seed = buildSeedState();
        this.save(seed);
        return seed;
      }
      return sanitizePersistedState(parsed);
    } catch {
      return buildSeedState();
    }
  },

  save(state: PersistedWorkspaceState): void {
    try {
      const sanitized = sanitizePersistedState(state);
      window.localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          ...sanitized,
          schemaVersion: SCHEMA_VERSION,
          lastUpdatedAt: new Date().toISOString(),
        }),
      );
    } catch {
      // Ignore quota / private mode storage errors gracefully in demo mode
    }
  },

  reset(): PersistedWorkspaceState {
    const fresh = buildSeedState();
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      this.save(fresh);
    } catch {
      // Fallback safely in restricted browser environments
    }
    return fresh;
  },
};
