/**
 * In-memory data store for Feature Flags
 */

import { v4 as uuidv4 } from 'uuid';
import {
  FeatureFlag,
  FeatureFlagCreateInput,
  FeatureFlagUpdateInput,
  Segment,
  AuditLogEntry,
  AuditLogQuery,
  Environment,
  EnvironmentConfig,
  PaginatedResult,
  PaginationParams,
} from '../types';

type StoreData = {
  flags: Map<string, FeatureFlag>;
  segments: Map<string, Segment>;
  auditLog: AuditLogEntry[];
};

const ENVIRONMENTS: Environment[] = ['development', 'staging', 'production'];

let store: StoreData | null = null;

export function getStore(): StoreData {
  if (!store) {
    store = { flags: new Map(), segments: new Map(), auditLog: [] };
  }
  return store;
}

export function resetStore(): void {
  store = { flags: new Map(), segments: new Map(), auditLog: [] };
}

export function initializeDefaultData(): void {
  const currentStore = getStore();

  const defaultSegments: Omit<Segment, 'id' | 'createdAt' | 'updatedAt'>[] = [
    {
      name: 'Beta Testers',
      description: 'Users who opted into beta testing',
      conditions: [{ field: 'userAttributes.betaTester', operator: 'eq', value: true }],
    },
    {
      name: 'Premium Users',
      description: 'Users with premium subscription',
      conditions: [{ field: 'userAttributes.plan', operator: 'eq', value: 'premium' }],
    },
    {
      name: 'Internal Staff',
      description: 'Internal employees and contractors',
      conditions: [{ field: 'userEmail', operator: 'contains', value: '@company.com' }],
    },
  ];

  defaultSegments.forEach(segmentData => {
    const segment = createSegment(segmentData);
    currentStore.segments.set(segment.id, segment);
  });
}

function createDefaultEnvironmentConfig(createdBy: string): Record<Environment, EnvironmentConfig> {
  const now = new Date();
  const baseConfig = {
    enabled: false,
    rolloutRule: { strategy: 'none' as const },
    lastModified: now,
    modifiedBy: createdBy,
  };

  return {
    development: { ...baseConfig },
    staging: { ...baseConfig },
    production: { ...baseConfig },
  };
}

function mergeEnvironmentConfigs(
  baseConfig: Record<Environment, EnvironmentConfig>,
  inputConfigs: Partial<Record<Environment, Partial<EnvironmentConfig>>> | undefined,
  defaultModifier: string
): Record<Environment, EnvironmentConfig> {
  if (!inputConfigs) return baseConfig;

  const merged = { ...baseConfig };
  const now = new Date();

  ENVIRONMENTS.forEach(env => {
    const input = inputConfigs[env];
    if (input) {
      merged[env] = {
        ...baseConfig[env],
        ...input,
        lastModified: input.lastModified || now,
        modifiedBy: input.modifiedBy || defaultModifier,
      };
    }
  });

  return merged;
}

export function createFlag(input: FeatureFlagCreateInput): FeatureFlag {
  const currentStore = getStore();
  const id = uuidv4();
  const now = new Date();

  const baseEnvConfig = createDefaultEnvironmentConfig(input.createdBy);
  const environments = mergeEnvironmentConfigs(baseEnvConfig, input.environments, input.createdBy);

  const flag: FeatureFlag = {
    id,
    key: input.key,
    name: input.name,
    description: input.description,
    tags: input.tags || [],
    environments,
    createdAt: now,
    updatedAt: now,
    createdBy: input.createdBy,
    archived: false,
  };

  currentStore.flags.set(id, flag);
  return flag;
}

export function getFlagById(id: string): FeatureFlag | undefined {
  return getStore().flags.get(id);
}

export function getFlagByKey(key: string): FeatureFlag | undefined {
  for (const flag of getStore().flags.values()) {
    if (flag.key === key) return flag;
  }
  return undefined;
}

export function updateFlag(id: string, input: FeatureFlagUpdateInput): FeatureFlag | undefined {
  const currentStore = getStore();
  const flag = currentStore.flags.get(id);
  if (!flag) return undefined;

  const now = new Date();
  const environments = input.environments
    ? mergeEnvironmentConfigs(flag.environments, input.environments, input.updatedBy)
    : flag.environments;

  const updated: FeatureFlag = {
    ...flag,
    name: input.name ?? flag.name,
    description: input.description ?? flag.description,
    tags: input.tags ?? flag.tags,
    environments,
    updatedAt: now,
  };

  currentStore.flags.set(id, updated);
  return updated;
}

export function deleteFlag(id: string): boolean {
  return getStore().flags.delete(id);
}

export function archiveFlag(id: string): FeatureFlag | undefined {
  return updateFlagStatus(id, true);
}

export function restoreFlag(id: string): FeatureFlag | undefined {
  return updateFlagStatus(id, false);
}

function updateFlagStatus(id: string, archived: boolean): FeatureFlag | undefined {
  const currentStore = getStore();
  const flag = currentStore.flags.get(id);
  if (!flag) return undefined;

  const updated = { ...flag, archived, updatedAt: new Date() };
  currentStore.flags.set(id, updated);
  return updated;
}

export function listFlags(params: PaginationParams & { includeArchived?: boolean }): PaginatedResult<FeatureFlag> {
  const currentStore = getStore();
  let flags = Array.from(currentStore.flags.values());

  if (!params.includeArchived) {
    flags = flags.filter(f => !f.archived);
  }

  flags.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  return paginate(flags, params);
}

// Segment Operations

export function createSegment(input: Omit<Segment, 'id' | 'createdAt' | 'updatedAt'>): Segment {
  const currentStore = getStore();
  const now = new Date();

  const segment: Segment = {
    ...input,
    id: uuidv4(),
    createdAt: now,
    updatedAt: now,
  };

  currentStore.segments.set(segment.id, segment);
  return segment;
}

export function getSegmentById(id: string): Segment | undefined {
  return getStore().segments.get(id);
}

export function updateSegment(id: string, input: Partial<Omit<Segment, 'id' | 'createdAt' | 'updatedAt'>>): Segment | undefined {
  const currentStore = getStore();
  const segment = currentStore.segments.get(id);
  if (!segment) return undefined;

  const updated: Segment = {
    ...segment,
    ...input,
    updatedAt: new Date(),
  };

  currentStore.segments.set(id, updated);
  return updated;
}

export function deleteSegment(id: string): boolean {
  return getStore().segments.delete(id);
}

export function listSegments(): Segment[] {
  return Array.from(getStore().segments.values()).sort((a, b) => a.name.localeCompare(b.name));
}

// Audit Log Operations

export function addAuditLog(entry: Omit<AuditLogEntry, 'id' | 'timestamp'>): AuditLogEntry {
  const log: AuditLogEntry = {
    ...entry,
    id: uuidv4(),
    timestamp: new Date(),
  };
  getStore().auditLog.push(log);
  return log;
}

export function queryAuditLog(query: AuditLogQuery): PaginatedResult<AuditLogEntry> {
  let logs = [...getStore().auditLog];

  const filters: Array<(log: AuditLogEntry) => boolean> = [];

  if (query.action) filters.push(log => log.action === query.action);
  if (query.actor) filters.push(log => log.actor === query.actor);
  if (query.resourceType) filters.push(log => log.resourceType === query.resourceType);
  if (query.resourceId) filters.push(log => log.resourceId === query.resourceId);
  if (query.startDate) filters.push(log => log.timestamp >= query.startDate!);
  if (query.endDate) filters.push(log => log.timestamp <= query.endDate!);

  logs = logs.filter(log => filters.every(filter => filter(log)));
  logs.sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());

  return paginate(logs, query);
}

// Utility

function paginate<T>(items: T[], params: PaginationParams): PaginatedResult<T> {
  const offset = params.offset || 0;
  const limit = params.limit || 50;
  const total = items.length;

  return {
    data: items.slice(offset, offset + limit),
    total,
    limit,
    offset,
    hasMore: offset + limit < total,
  };
}
