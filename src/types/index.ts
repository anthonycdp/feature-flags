/**
 * Core types for the Feature Flag Platform
 */

export type Environment = 'development' | 'staging' | 'production';

export type RolloutStrategy =
  | 'all'           // 100% rollout to everyone
  | 'none'          // 0% rollout (disabled)
  | 'percentage'    // Percentage-based rollout
  | 'segment';      // User segment-based rollout

export interface Segment {
  id: string;
  name: string;
  description?: string;
  conditions: SegmentCondition[];
  createdAt: Date;
  updatedAt: Date;
}

export interface SegmentCondition {
  field: string;
  operator: 'eq' | 'neq' | 'contains' | 'gt' | 'lt' | 'gte' | 'lte' | 'in' | 'regex';
  value: string | number | boolean | string[] | number[];
}

export interface RolloutRule {
  strategy: RolloutStrategy;
  percentage?: number;           // 0-100
  segmentIds?: string[];         // Segment IDs for segment-based rollout
  whitelist?: string[];          // User IDs that always see the feature
  blacklist?: string[];          // User IDs that never see the feature
}

export interface EnvironmentConfig {
  enabled: boolean;
  rolloutRule: RolloutRule;
  lastModified: Date;
  modifiedBy: string;
}

export interface FeatureFlag {
  id: string;
  key: string;
  name: string;
  description?: string;
  tags: string[];
  environments: Record<Environment, EnvironmentConfig>;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string;
  archived: boolean;
}

export interface FeatureFlagCreateInput {
  key: string;
  name: string;
  description?: string;
  tags?: string[];
  environments?: Partial<Record<Environment, Partial<EnvironmentConfig>>>;
  createdBy: string;
}

export interface FeatureFlagUpdateInput {
  name?: string;
  description?: string;
  tags?: string[];
  environments?: Partial<Record<Environment, Partial<EnvironmentConfig>>>;
  updatedBy: string;
}

export interface EvaluationContext {
  userId?: string;
  userEmail?: string;
  userAttributes?: Record<string, string | number | boolean | string[]>;
  environment: Environment;
}

export interface EvaluationResult {
  flagKey: string;
  enabled: boolean;
  reason: string;
  environment: Environment;
  evaluatedAt: Date;
}

export type AuditAction =
  | 'flag.created'
  | 'flag.updated'
  | 'flag.deleted'
  | 'flag.archived'
  | 'flag.restored'
  | 'environment.enabled'
  | 'environment.disabled'
  | 'rollout.updated'
  | 'segment.created'
  | 'segment.updated'
  | 'segment.deleted';

export interface AuditLogEntry {
  id: string;
  action: AuditAction;
  actor: string;
  resourceType: 'flag' | 'segment' | 'environment';
  resourceId: string;
  resourceKey?: string;
  changes: {
    before?: unknown;
    after?: unknown;
  };
  timestamp: Date;
  metadata?: Record<string, unknown>;
}

export interface AuditLogQuery {
  action?: AuditAction;
  actor?: string;
  resourceType?: 'flag' | 'segment' | 'environment';
  resourceId?: string;
  startDate?: Date;
  endDate?: Date;
  limit?: number;
  offset?: number;
}

export interface PaginationParams {
  limit?: number;
  offset?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
  statusCode: number;
}
