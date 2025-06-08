/**
 * Tests for Feature Flag Evaluation Service
 */

import { evaluateFlag, evaluateFlags, isEnabled } from '../services/evaluation';
import { resetStore, initializeDefaultData, createFlag, createSegment } from '../models/store';
import { EvaluationContext } from '../types';

describe('Feature Flag Evaluation Service', () => {
  beforeEach(() => {
    resetStore();
    initializeDefaultData();
  });

  describe('evaluateFlag', () => {
    it('should return false for non-existent flag', () => {
      const context: EvaluationContext = { environment: 'development' };
      const result = evaluateFlag('non-existent-flag', context);

      expect(result.enabled).toBe(false);
      expect(result.reason).toBe('Flag not found');
    });

    it('should return false for archived flag', () => {
      const flag = createFlag({
        key: 'archived-feature',
        name: 'Archived Feature',
        createdBy: 'test',
      });

      // Archive the flag manually
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      const store = require('../models/store').getStore();
      store.flags.get(flag.id)!.archived = true;

      const context: EvaluationContext = { environment: 'development' };
      const result = evaluateFlag('archived-feature', context);

      expect(result.enabled).toBe(false);
      expect(result.reason).toBe('Flag is archived');
    });

    it('should return false when environment is disabled', () => {
      createFlag({
        key: 'disabled-feature',
        name: 'Disabled Feature',
        createdBy: 'test',
      });

      const context: EvaluationContext = { environment: 'production' };
      const result = evaluateFlag('disabled-feature', context);

      expect(result.enabled).toBe(false);
      expect(result.reason).toContain('disabled');
    });

    it('should return true when environment is enabled with "all" strategy', () => {
      createFlag({
        key: 'enabled-feature',
        name: 'Enabled Feature',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'all' },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production' };
      const result = evaluateFlag('enabled-feature', context);

      expect(result.enabled).toBe(true);
      expect(result.reason).toContain('All users enabled');
    });

    it('should return false when strategy is "none"', () => {
      createFlag({
        key: 'none-feature',
        name: 'None Feature',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'none' },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production' };
      const result = evaluateFlag('none-feature', context);

      expect(result.enabled).toBe(false);
      expect(result.reason).toContain('disabled for all');
    });
  });

  describe('Percentage Rollout', () => {
    it('should return false when percentage is 0', () => {
      createFlag({
        key: 'zero-percent',
        name: 'Zero Percent',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'percentage', percentage: 0 },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production', userId: 'user-1' };
      const result = evaluateFlag('zero-percent', context);

      expect(result.enabled).toBe(false);
    });

    it('should return true when percentage is 100', () => {
      createFlag({
        key: 'hundred-percent',
        name: 'Hundred Percent',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'percentage', percentage: 100 },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production', userId: 'user-1' };
      const result = evaluateFlag('hundred-percent', context);

      expect(result.enabled).toBe(true);
    });

    it('should consistently evaluate the same user', () => {
      createFlag({
        key: 'fifty-percent',
        name: 'Fifty Percent',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'percentage', percentage: 50 },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production', userId: 'consistent-user' };

      // Evaluate multiple times - should always get the same result
      const results: boolean[] = [];
      for (let i = 0; i < 10; i++) {
        results.push(evaluateFlag('fifty-percent', context).enabled);
      }

      const allSame = results.every(r => r === results[0]);
      expect(allSame).toBe(true);
    });

    it('should return false when no userId is provided', () => {
      createFlag({
        key: 'needs-user',
        name: 'Needs User',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'percentage', percentage: 50 },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production' };
      const result = evaluateFlag('needs-user', context);

      expect(result.enabled).toBe(false);
      expect(result.reason).toContain('No userId');
    });
  });

  describe('Whitelist and Blacklist', () => {
    it('should return true for whitelisted users', () => {
      createFlag({
        key: 'whitelist-flag',
        name: 'Whitelist Flag',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: {
              strategy: 'none',
              whitelist: ['vip-user', 'admin-user'],
            },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production', userId: 'vip-user' };
      const result = evaluateFlag('whitelist-flag', context);

      expect(result.enabled).toBe(true);
      expect(result.reason).toContain('whitelist');
    });

    it('should return false for blacklisted users even if in percentage', () => {
      createFlag({
        key: 'blacklist-flag',
        name: 'Blacklist Flag',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: {
              strategy: 'all',
              blacklist: ['blocked-user'],
            },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production', userId: 'blocked-user' };
      const result = evaluateFlag('blacklist-flag', context);

      expect(result.enabled).toBe(false);
      expect(result.reason).toContain('blacklist');
    });

    it('should prioritize blacklist over whitelist', () => {
      createFlag({
        key: 'priority-flag',
        name: 'Priority Flag',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: {
              strategy: 'all',
              whitelist: ['special-user'],
              blacklist: ['special-user'],
            },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production', userId: 'special-user' };
      const result = evaluateFlag('priority-flag', context);

      expect(result.enabled).toBe(false);
      expect(result.reason).toContain('blacklist');
    });
  });

  describe('Segment-based Rollout', () => {
    it('should return true when user matches segment', () => {
      const segment = createSegment({
        name: 'Beta Testers',
        conditions: [{ field: 'userAttributes.betaTester', operator: 'eq', value: true }],
      });

      createFlag({
        key: 'beta-feature',
        name: 'Beta Feature',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'segment', segmentIds: [segment.id] },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = {
        environment: 'production',
        userId: 'user-1',
        userAttributes: { betaTester: true },
      };
      const result = evaluateFlag('beta-feature', context);

      expect(result.enabled).toBe(true);
      expect(result.reason).toContain('Beta Testers');
    });

    it('should return false when user does not match segment', () => {
      const segment = createSegment({
        name: 'Premium Users',
        conditions: [{ field: 'userAttributes.plan', operator: 'eq', value: 'premium' }],
      });

      createFlag({
        key: 'premium-feature',
        name: 'Premium Feature',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'segment', segmentIds: [segment.id] },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = {
        environment: 'production',
        userId: 'user-1',
        userAttributes: { plan: 'free' },
      };
      const result = evaluateFlag('premium-feature', context);

      expect(result.enabled).toBe(false);
    });

    it('should match any segment (OR logic)', () => {
      const segment1 = createSegment({
        name: 'Segment 1',
        conditions: [{ field: 'userAttributes.tier', operator: 'eq', value: 'gold' }],
      });

      const segment2 = createSegment({
        name: 'Segment 2',
        conditions: [{ field: 'userAttributes.tier', operator: 'eq', value: 'platinum' }],
      });

      createFlag({
        key: 'multi-segment',
        name: 'Multi Segment',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'segment', segmentIds: [segment1.id, segment2.id] },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = {
        environment: 'production',
        userId: 'user-1',
        userAttributes: { tier: 'platinum' },
      };
      const result = evaluateFlag('multi-segment', context);

      expect(result.enabled).toBe(true);
    });
  });

  describe('Segment Conditions', () => {
    it('should evaluate "contains" operator', () => {
      const segment = createSegment({
        name: 'Company Users',
        conditions: [{ field: 'userEmail', operator: 'contains', value: '@company.com' }],
      });

      createFlag({
        key: 'company-feature',
        name: 'Company Feature',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'segment', segmentIds: [segment.id] },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = {
        environment: 'production',
        userEmail: 'employee@company.com',
      };
      const result = evaluateFlag('company-feature', context);

      expect(result.enabled).toBe(true);
    });

    it('should evaluate "gt" operator', () => {
      const segment = createSegment({
        name: 'High Value',
        conditions: [{ field: 'userAttributes.spend', operator: 'gt', value: 1000 }],
      });

      createFlag({
        key: 'high-value-feature',
        name: 'High Value Feature',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'segment', segmentIds: [segment.id] },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = {
        environment: 'production',
        userId: 'user-1',
        userAttributes: { spend: 1500 },
      };
      const result = evaluateFlag('high-value-feature', context);

      expect(result.enabled).toBe(true);
    });

    it('should evaluate "in" operator', () => {
      const segment = createSegment({
        name: 'Allowed Regions',
        conditions: [{ field: 'userAttributes.region', operator: 'in', value: ['US', 'CA', 'UK'] }],
      });

      createFlag({
        key: 'region-feature',
        name: 'Region Feature',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'segment', segmentIds: [segment.id] },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = {
        environment: 'production',
        userId: 'user-1',
        userAttributes: { region: 'CA' },
      };
      const result = evaluateFlag('region-feature', context);

      expect(result.enabled).toBe(true);
    });
  });

  describe('evaluateFlags (batch)', () => {
    it('should evaluate multiple flags at once', () => {
      createFlag({
        key: 'flag-1',
        name: 'Flag 1',
        createdBy: 'test',
        environments: {
          production: {
            enabled: true,
            rolloutRule: { strategy: 'all' },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      createFlag({
        key: 'flag-2',
        name: 'Flag 2',
        createdBy: 'test',
        environments: {
          production: {
            enabled: false,
            rolloutRule: { strategy: 'none' },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'production' };
      const results = evaluateFlags(['flag-1', 'flag-2'], context);

      expect(results['flag-1'].enabled).toBe(true);
      expect(results['flag-2'].enabled).toBe(false);
    });
  });

  describe('isEnabled convenience method', () => {
    it('should return boolean directly', () => {
      createFlag({
        key: 'simple-flag',
        name: 'Simple Flag',
        createdBy: 'test',
        environments: {
          development: {
            enabled: true,
            rolloutRule: { strategy: 'all' },
            lastModified: new Date(),
            modifiedBy: 'test',
          },
        },
      });

      const context: EvaluationContext = { environment: 'development' };
      expect(isEnabled('simple-flag', context)).toBe(true);
      expect(isEnabled('non-existent', context)).toBe(false);
    });
  });
});
