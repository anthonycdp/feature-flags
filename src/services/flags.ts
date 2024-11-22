/**
 * Feature Flag Service
 * High-level service for managing feature flags with audit logging
 */

import {
  FeatureFlag,
  FeatureFlagCreateInput,
  FeatureFlagUpdateInput,
  Environment,
  RolloutRule,
  PaginatedResult,
  PaginationParams,
} from '../types';
import {
  createFlag,
  getFlagById,
  getFlagByKey,
  updateFlag,
  deleteFlag,
  archiveFlag,
  restoreFlag,
  listFlags,
  addAuditLog,
} from '../models/store';

export class FlagService {
  /**
   * Create a new feature flag
   */
  create(input: FeatureFlagCreateInput): FeatureFlag {
    // Check if key already exists
    const existing = getFlagByKey(input.key);
    if (existing) {
      throw new Error(`Flag with key "${input.key}" already exists`);
    }

    const flag = createFlag(input);

    // Log the creation
    addAuditLog({
      action: 'flag.created',
      actor: input.createdBy,
      resourceType: 'flag',
      resourceId: flag.id,
      resourceKey: flag.key,
      changes: {
        after: flag,
      },
    });

    return flag;
  }

  /**
   * Get a flag by ID
   */
  getById(id: string): FeatureFlag | undefined {
    return getFlagById(id);
  }

  /**
   * Get a flag by key
   */
  getByKey(key: string): FeatureFlag | undefined {
    return getFlagByKey(key);
  }

  /**
   * Update a feature flag
   */
  update(id: string, input: FeatureFlagUpdateInput): FeatureFlag {
    const before = getFlagById(id);
    if (!before) {
      throw new Error(`Flag with id "${id}" not found`);
    }

    const after = updateFlag(id, input);
    if (!after) {
      throw new Error(`Failed to update flag`);
    }

    // Log the update
    addAuditLog({
      action: 'flag.updated',
      actor: input.updatedBy,
      resourceType: 'flag',
      resourceId: id,
      resourceKey: before.key,
      changes: {
        before: {
          name: before.name,
          description: before.description,
          tags: before.tags,
        },
        after: {
          name: after.name,
          description: after.description,
          tags: after.tags,
        },
      },
    });

    return after;
  }

  /**
   * Delete a feature flag permanently
   */
  delete(id: string, actor: string): boolean {
    const flag = getFlagById(id);
    if (!flag) {
      throw new Error(`Flag with id "${id}" not found`);
    }

    const result = deleteFlag(id);

    if (result) {
      addAuditLog({
        action: 'flag.deleted',
        actor,
        resourceType: 'flag',
        resourceId: id,
        resourceKey: flag.key,
        changes: {
          before: flag,
        },
      });
    }

    return result;
  }

  /**
   * Archive a feature flag
   */
  archive(id: string, actor: string): FeatureFlag {
    const before = getFlagById(id);
    if (!before) {
      throw new Error(`Flag with id "${id}" not found`);
    }

    const after = archiveFlag(id);
    if (!after) {
      throw new Error(`Failed to archive flag`);
    }

    addAuditLog({
      action: 'flag.archived',
      actor,
      resourceType: 'flag',
      resourceId: id,
      resourceKey: before.key,
      changes: {
        before: { archived: false },
        after: { archived: true },
      },
    });

    return after;
  }

  /**
   * Restore an archived feature flag
   */
  restore(id: string, actor: string): FeatureFlag {
    const before = getFlagById(id);
    if (!before) {
      throw new Error(`Flag with id "${id}" not found`);
    }

    const after = restoreFlag(id);
    if (!after) {
      throw new Error(`Failed to restore flag`);
    }

    addAuditLog({
      action: 'flag.restored',
      actor,
      resourceType: 'flag',
      resourceId: id,
      resourceKey: before.key,
      changes: {
        before: { archived: true },
        after: { archived: false },
      },
    });

    return after;
  }

  /**
   * List all feature flags
   */
  list(params: PaginationParams & { includeArchived?: boolean }): PaginatedResult<FeatureFlag> {
    return listFlags(params);
  }

  /**
   * Enable a flag for an environment
   */
  enableEnvironment(id: string, environment: Environment, actor: string): FeatureFlag {
    const before = getFlagById(id);
    if (!before) {
      throw new Error(`Flag with id "${id}" not found`);
    }

    const envConfig = before.environments[environment];
    const after = updateFlag(id, {
      updatedBy: actor,
      environments: {
        [environment]: {
          ...envConfig,
          enabled: true,
        },
      },
    });

    if (!after) {
      throw new Error(`Failed to enable flag for environment`);
    }

    addAuditLog({
      action: 'environment.enabled',
      actor,
      resourceType: 'environment',
      resourceId: id,
      resourceKey: before.key,
      changes: {
        before: { environment, enabled: false },
        after: { environment, enabled: true },
      },
    });

    return after;
  }

  /**
   * Disable a flag for an environment
   */
  disableEnvironment(id: string, environment: Environment, actor: string): FeatureFlag {
    const before = getFlagById(id);
    if (!before) {
      throw new Error(`Flag with id "${id}" not found`);
    }

    const envConfig = before.environments[environment];
    const after = updateFlag(id, {
      updatedBy: actor,
      environments: {
        [environment]: {
          ...envConfig,
          enabled: false,
        },
      },
    });

    if (!after) {
      throw new Error(`Failed to disable flag for environment`);
    }

    addAuditLog({
      action: 'environment.disabled',
      actor,
      resourceType: 'environment',
      resourceId: id,
      resourceKey: before.key,
      changes: {
        before: { environment, enabled: true },
        after: { environment, enabled: false },
      },
    });

    return after;
  }

  /**
   * Update rollout rule for an environment
   */
  updateRolloutRule(
    id: string,
    environment: Environment,
    rolloutRule: RolloutRule,
    actor: string
  ): FeatureFlag {
    const before = getFlagById(id);
    if (!before) {
      throw new Error(`Flag with id "${id}" not found`);
    }

    const envConfig = before.environments[environment];
    const after = updateFlag(id, {
      updatedBy: actor,
      environments: {
        [environment]: {
          ...envConfig,
          rolloutRule,
        },
      },
    });

    if (!after) {
      throw new Error(`Failed to update rollout rule`);
    }

    addAuditLog({
      action: 'rollout.updated',
      actor,
      resourceType: 'environment',
      resourceId: id,
      resourceKey: before.key,
      changes: {
        before: { environment, rolloutRule: envConfig.rolloutRule },
        after: { environment, rolloutRule },
      },
      metadata: { environment },
    });

    return after;
  }
}

// Export singleton instance
export const flagService = new FlagService();
