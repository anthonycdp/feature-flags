/**
 * Tests for Flag Service
 */

import { flagService } from '../services';
import { resetStore, initializeDefaultData, getStore } from '../models/store';

describe('FlagService', () => {
  beforeEach(() => {
    resetStore();
    initializeDefaultData();
  });

  describe('create', () => {
    it('should create a new flag with all environments', () => {
      const flag = flagService.create({
        key: 'test-flag',
        name: 'Test Flag',
        description: 'A test flag',
        tags: ['test'],
        createdBy: 'test-user',
      });

      expect(flag.id).toBeDefined();
      expect(flag.key).toBe('test-flag');
      expect(flag.name).toBe('Test Flag');
      expect(flag.environments.development).toBeDefined();
      expect(flag.environments.staging).toBeDefined();
      expect(flag.environments.production).toBeDefined();
      expect(flag.archived).toBe(false);
    });

    it('should throw error for duplicate key', () => {
      flagService.create({
        key: 'duplicate',
        name: 'First',
        createdBy: 'test',
      });

      expect(() => {
        flagService.create({
          key: 'duplicate',
          name: 'Second',
          createdBy: 'test',
        });
      }).toThrow('already exists');
    });
  });

  describe('getById', () => {
    it('should return flag by id', () => {
      const created = flagService.create({
        key: 'get-by-id',
        name: 'Get By ID',
        createdBy: 'test',
      });

      const found = flagService.getById(created.id);
      expect(found).toBeDefined();
      expect(found?.key).toBe('get-by-id');
    });

    it('should return undefined for non-existent id', () => {
      const found = flagService.getById('non-existent');
      expect(found).toBeUndefined();
    });
  });

  describe('getByKey', () => {
    it('should return flag by key', () => {
      flagService.create({
        key: 'get-by-key',
        name: 'Get By Key',
        createdBy: 'test',
      });

      const found = flagService.getByKey('get-by-key');
      expect(found).toBeDefined();
      expect(found?.name).toBe('Get By Key');
    });
  });

  describe('update', () => {
    it('should update flag properties', () => {
      const created = flagService.create({
        key: 'update-test',
        name: 'Original',
        createdBy: 'test',
      });

      const updated = flagService.update(created.id, {
        name: 'Updated',
        description: 'New description',
        updatedBy: 'test',
      });

      expect(updated.name).toBe('Updated');
      expect(updated.description).toBe('New description');
    });

    it('should throw error for non-existent flag', () => {
      expect(() => {
        flagService.update('non-existent', { updatedBy: 'test' });
      }).toThrow('not found');
    });
  });

  describe('archive and restore', () => {
    it('should archive a flag', () => {
      const created = flagService.create({
        key: 'archive-test',
        name: 'Archive Test',
        createdBy: 'test',
      });

      const archived = flagService.archive(created.id, 'test');
      expect(archived.archived).toBe(true);
    });

    it('should restore a flag', () => {
      const created = flagService.create({
        key: 'restore-test',
        name: 'Restore Test',
        createdBy: 'test',
      });

      flagService.archive(created.id, 'test');
      const restored = flagService.restore(created.id, 'test');
      expect(restored.archived).toBe(false);
    });
  });

  describe('delete', () => {
    it('should delete a flag', () => {
      const created = flagService.create({
        key: 'delete-test',
        name: 'Delete Test',
        createdBy: 'test',
      });

      flagService.delete(created.id, 'test');
      expect(flagService.getById(created.id)).toBeUndefined();
    });
  });

  describe('enableEnvironment / disableEnvironment', () => {
    it('should enable environment', () => {
      const created = flagService.create({
        key: 'env-test',
        name: 'Env Test',
        createdBy: 'test',
      });

      const updated = flagService.enableEnvironment(created.id, 'production', 'test');
      expect(updated.environments.production.enabled).toBe(true);
    });

    it('should disable environment', () => {
      const created = flagService.create({
        key: 'env-test-2',
        name: 'Env Test 2',
        createdBy: 'test',
      });

      flagService.enableEnvironment(created.id, 'production', 'test');
      const updated = flagService.disableEnvironment(created.id, 'production', 'test');
      expect(updated.environments.production.enabled).toBe(false);
    });
  });

  describe('updateRolloutRule', () => {
    it('should update rollout rule', () => {
      const created = flagService.create({
        key: 'rollout-test',
        name: 'Rollout Test',
        createdBy: 'test',
      });

      const updated = flagService.updateRolloutRule(
        created.id,
        'production',
        { strategy: 'percentage', percentage: 50 },
        'test'
      );

      expect(updated.environments.production.rolloutRule.strategy).toBe('percentage');
      expect(updated.environments.production.rolloutRule.percentage).toBe(50);
    });
  });

  describe('list', () => {
    it('should list flags with pagination', () => {
      for (let i = 0; i < 10; i++) {
        flagService.create({
          key: `list-test-${i}`,
          name: `List Test ${i}`,
          createdBy: 'test',
        });
      }

      const result = flagService.list({ limit: 5, offset: 0 });
      expect(result.data.length).toBe(5);
      expect(result.total).toBe(10);
      expect(result.hasMore).toBe(true);
    });

    it('should exclude archived flags by default', () => {
      const flag = flagService.create({
        key: 'archived-flag',
        name: 'Archived Flag',
        createdBy: 'test',
      });

      flagService.archive(flag.id, 'test');

      const result = flagService.list({});
      expect(result.data.find(f => f.id === flag.id)).toBeUndefined();
    });

    it('should include archived flags when requested', () => {
      const flag = flagService.create({
        key: 'archived-flag-2',
        name: 'Archived Flag 2',
        createdBy: 'test',
      });

      flagService.archive(flag.id, 'test');

      const result = flagService.list({ includeArchived: true });
      expect(result.data.find(f => f.id === flag.id)).toBeDefined();
    });
  });
});

describe('Audit Logging', () => {
  beforeEach(() => {
    resetStore();
    initializeDefaultData();
  });

  it('should log flag creation', () => {
    flagService.create({
      key: 'audit-test',
      name: 'Audit Test',
      createdBy: 'creator-user',
    });

    const store = getStore();
    const log = store.auditLog.find(l => l.action === 'flag.created');
    expect(log).toBeDefined();
    expect(log?.actor).toBe('creator-user');
    expect(log?.resourceKey).toBe('audit-test');
  });

  it('should log environment changes', () => {
    const flag = flagService.create({
      key: 'env-audit',
      name: 'Env Audit',
      createdBy: 'test',
    });

    flagService.enableEnvironment(flag.id, 'production', 'admin-user');

    const store = getStore();
    const log = store.auditLog.find(l => l.action === 'environment.enabled');
    expect(log).toBeDefined();
    expect(log?.actor).toBe('admin-user');
  });

  it('should log rollout changes', () => {
    const flag = flagService.create({
      key: 'rollout-audit',
      name: 'Rollout Audit',
      createdBy: 'test',
    });

    flagService.updateRolloutRule(flag.id, 'production', { strategy: 'percentage', percentage: 25 }, 'admin');

    const store = getStore();
    const log = store.auditLog.find(l => l.action === 'rollout.updated');
    expect(log).toBeDefined();
    expect(log?.changes.after).toEqual({ environment: 'production', rolloutRule: { strategy: 'percentage', percentage: 25 } });
  });
});
