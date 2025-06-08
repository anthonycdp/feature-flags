/**
 * Tests for API Routes
 */

import request from 'supertest';
import app from '../server';
import { resetStore, initializeDefaultData } from '../models/store';

// Mock the server to not listen during tests
jest.mock('../server', () => {
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const express = require('express');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const cors = require('cors');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const path = require('path');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { resetStore, initializeDefaultData } = require('../models/store');
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const apiRoutes = require('../routes').default;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const { errorHandler, notFoundHandler } = require('../middleware');

  const app = express();
  resetStore();
  initializeDefaultData();

  app.use(cors());
  app.use(express.json());
  app.use(express.static(path.join(__dirname, 'public')));
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  app.get('/health', (_req: any, res: any) => res.json({ status: 'healthy' }));
  app.use('/api', apiRoutes);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
});

describe('Feature Flags API', () => {
  beforeEach(() => {
    resetStore();
    initializeDefaultData();
  });

  describe('GET /api/flags', () => {
    it('should return empty list when no flags exist', async () => {
      const res = await request(app).get('/api/flags');
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
      expect(res.body.total).toBe(0);
    });

    it('should return all flags', async () => {
      // Create a flag first
      await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'test-flag', name: 'Test Flag' });

      const res = await request(app).get('/api/flags');
      expect(res.status).toBe(200);
      expect(res.body.data).toHaveLength(1);
      expect(res.body.data[0].key).toBe('test-flag');
    });
  });

  describe('POST /api/flags', () => {
    it('should create a new flag', async () => {
      const res = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({
          key: 'new-feature',
          name: 'New Feature',
          description: 'A new feature flag',
          tags: ['frontend', 'experiment'],
        });

      expect(res.status).toBe(201);
      expect(res.body.key).toBe('new-feature');
      expect(res.body.name).toBe('New Feature');
      expect(res.body.tags).toContain('frontend');
      expect(res.body.environments).toBeDefined();
    });

    it('should reject flag without key', async () => {
      const res = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ name: 'No Key Flag' });

      expect(res.status).toBe(400);
    });

    it('should reject flag without name', async () => {
      const res = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'no-name-flag' });

      expect(res.status).toBe(400);
    });

    it('should reject invalid key format', async () => {
      const res = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'invalid key!', name: 'Invalid Key' });

      expect(res.status).toBe(400);
    });

    it('should reject duplicate key', async () => {
      await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'duplicate', name: 'First' });

      const res = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'duplicate', name: 'Second' });

      expect(res.status).toBe(400);
    });
  });

  describe('GET /api/flags/:id', () => {
    it('should return a specific flag', async () => {
      const createRes = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'get-flag', name: 'Get Flag' });

      const res = await request(app).get(`/api/flags/${createRes.body.id}`);
      expect(res.status).toBe(200);
      expect(res.body.key).toBe('get-flag');
    });

    it('should return 404 for non-existent flag', async () => {
      const res = await request(app).get('/api/flags/non-existent-id');
      expect(res.status).toBe(404);
    });
  });

  describe('PUT /api/flags/:id', () => {
    it('should update a flag', async () => {
      const createRes = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'update-flag', name: 'Original Name' });

      const res = await request(app)
        .put(`/api/flags/${createRes.body.id}`)
        .set('x-actor', 'test-user')
        .send({ name: 'Updated Name' });

      expect(res.status).toBe(200);
      expect(res.body.name).toBe('Updated Name');
    });
  });

  describe('DELETE /api/flags/:id', () => {
    it('should delete a flag', async () => {
      const createRes = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'delete-flag', name: 'Delete Flag' });

      const res = await request(app)
        .delete(`/api/flags/${createRes.body.id}`)
        .set('x-actor', 'test-user');

      expect(res.status).toBe(204);

      // Verify it's deleted
      const getRes = await request(app).get(`/api/flags/${createRes.body.id}`);
      expect(getRes.status).toBe(404);
    });
  });

  describe('POST /api/flags/:id/archive', () => {
    it('should archive a flag', async () => {
      const createRes = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'archive-flag', name: 'Archive Flag' });

      const res = await request(app)
        .post(`/api/flags/${createRes.body.id}/archive`)
        .set('x-actor', 'test-user');

      expect(res.status).toBe(200);
      expect(res.body.archived).toBe(true);
    });
  });

  describe('POST /api/flags/:id/restore', () => {
    it('should restore an archived flag', async () => {
      const createRes = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'restore-flag', name: 'Restore Flag' });

      await request(app)
        .post(`/api/flags/${createRes.body.id}/archive`)
        .set('x-actor', 'test-user');

      const res = await request(app)
        .post(`/api/flags/${createRes.body.id}/restore`)
        .set('x-actor', 'test-user');

      expect(res.status).toBe(200);
      expect(res.body.archived).toBe(false);
    });
  });

  describe('Environment Controls', () => {
    let flagId: string;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'env-flag', name: 'Env Flag' });
      flagId = res.body.id;
    });

    it('should enable environment', async () => {
      const res = await request(app)
        .post(`/api/flags/${flagId}/environments/production/enable`)
        .set('x-actor', 'test-user');

      expect(res.status).toBe(200);
      expect(res.body.environments.production.enabled).toBe(true);
    });

    it('should disable environment', async () => {
      await request(app)
        .post(`/api/flags/${flagId}/environments/production/enable`)
        .set('x-actor', 'test-user');

      const res = await request(app)
        .post(`/api/flags/${flagId}/environments/production/disable`)
        .set('x-actor', 'test-user');

      expect(res.status).toBe(200);
      expect(res.body.environments.production.enabled).toBe(false);
    });

    it('should reject invalid environment', async () => {
      const res = await request(app)
        .post(`/api/flags/${flagId}/environments/invalid/enable`)
        .set('x-actor', 'test-user');

      expect(res.status).toBe(400);
    });
  });

  describe('Rollout Rules', () => {
    let flagId: string;

    beforeEach(async () => {
      const res = await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'rollout-flag', name: 'Rollout Flag' });
      flagId = res.body.id;

      await request(app)
        .post(`/api/flags/${flagId}/environments/production/enable`)
        .set('x-actor', 'test-user');
    });

    it('should update rollout rule to percentage', async () => {
      const res = await request(app)
        .put(`/api/flags/${flagId}/environments/production/rollout`)
        .set('x-actor', 'test-user')
        .send({ strategy: 'percentage', percentage: 50 });

      expect(res.status).toBe(200);
      expect(res.body.environments.production.rolloutRule.strategy).toBe('percentage');
      expect(res.body.environments.production.rolloutRule.percentage).toBe(50);
    });

    it('should reject invalid percentage', async () => {
      const res = await request(app)
        .put(`/api/flags/${flagId}/environments/production/rollout`)
        .set('x-actor', 'test-user')
        .send({ strategy: 'percentage', percentage: 150 });

      expect(res.status).toBe(400);
    });

    it('should update rollout rule to segment', async () => {
      // Get a segment ID
      const segmentsRes = await request(app).get('/api/segments');
      const segmentId = segmentsRes.body[0]?.id;

      const res = await request(app)
        .put(`/api/flags/${flagId}/environments/production/rollout`)
        .set('x-actor', 'test-user')
        .send({ strategy: 'segment', segmentIds: [segmentId] });

      expect(res.status).toBe(200);
      expect(res.body.environments.production.rolloutRule.strategy).toBe('segment');
    });

    it('should reject segment strategy without segmentIds', async () => {
      const res = await request(app)
        .put(`/api/flags/${flagId}/environments/production/rollout`)
        .set('x-actor', 'test-user')
        .send({ strategy: 'segment', segmentIds: [] });

      expect(res.status).toBe(400);
    });
  });

  describe('Flag Evaluation', () => {
    beforeEach(async () => {
      await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({
          key: 'eval-flag',
          name: 'Eval Flag',
          environments: {
            production: {
              enabled: true,
              rolloutRule: { strategy: 'all' },
            },
          },
        });
    });

    it('should evaluate a single flag', async () => {
      const res = await request(app)
        .post('/api/flags/evaluate')
        .send({
          flagKey: 'eval-flag',
          context: { environment: 'production', userId: 'user-1' },
        });

      expect(res.status).toBe(200);
      expect(res.body.enabled).toBe(true);
      expect(res.body.flagKey).toBe('eval-flag');
    });

    it('should evaluate multiple flags', async () => {
      await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({
          key: 'eval-flag-2',
          name: 'Eval Flag 2',
          environments: {
            production: {
              enabled: false,
              rolloutRule: { strategy: 'none' },
            },
          },
        });

      const res = await request(app)
        .post('/api/flags/evaluate/batch')
        .send({
          flagKeys: ['eval-flag', 'eval-flag-2'],
          context: { environment: 'production', userId: 'user-1' },
        });

      expect(res.status).toBe(200);
      expect(res.body['eval-flag'].enabled).toBe(true);
      expect(res.body['eval-flag-2'].enabled).toBe(false);
    });

    it('should reject evaluation without environment', async () => {
      const res = await request(app)
        .post('/api/flags/evaluate')
        .send({
          flagKey: 'eval-flag',
          context: { userId: 'user-1' },
        });

      expect(res.status).toBe(400);
    });
  });
});

describe('Segments API', () => {
  beforeEach(() => {
    resetStore();
    initializeDefaultData();
  });

  describe('GET /api/segments', () => {
    it('should return all segments', async () => {
      const res = await request(app).get('/api/segments');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
      expect(res.body.length).toBeGreaterThan(0); // Default segments
    });
  });

  describe('POST /api/segments', () => {
    it('should create a new segment', async () => {
      const res = await request(app)
        .post('/api/segments')
        .set('x-actor', 'test-user')
        .send({
          name: 'Test Segment',
          description: 'A test segment',
          conditions: [{ field: 'userAttributes.plan', operator: 'eq', value: 'premium' }],
        });

      expect(res.status).toBe(201);
      expect(res.body.name).toBe('Test Segment');
    });

    it('should reject segment without name', async () => {
      const res = await request(app)
        .post('/api/segments')
        .set('x-actor', 'test-user')
        .send({
          conditions: [{ field: 'plan', operator: 'eq', value: 'premium' }],
        });

      expect(res.status).toBe(400);
    });

    it('should reject segment without conditions', async () => {
      const res = await request(app)
        .post('/api/segments')
        .set('x-actor', 'test-user')
        .send({ name: 'No Conditions' });

      expect(res.status).toBe(400);
    });
  });

  describe('DELETE /api/segments/:id', () => {
    it('should delete a segment', async () => {
      const createRes = await request(app)
        .post('/api/segments')
        .set('x-actor', 'test-user')
        .send({
          name: 'Delete Segment',
          conditions: [{ field: 'test', operator: 'eq', value: true }],
        });

      const res = await request(app)
        .delete(`/api/segments/${createRes.body.id}`)
        .set('x-actor', 'test-user');

      expect(res.status).toBe(204);
    });
  });
});

describe('Audit API', () => {
  beforeEach(() => {
    resetStore();
    initializeDefaultData();
  });

  describe('GET /api/audit', () => {
    it('should return audit logs', async () => {
      // Create an action to log
      await request(app)
        .post('/api/flags')
        .set('x-actor', 'test-user')
        .send({ key: 'audit-flag', name: 'Audit Flag' });

      const res = await request(app).get('/api/audit');
      expect(res.status).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.length).toBeGreaterThan(0);
    });
  });

  describe('GET /api/audit/recent', () => {
    it('should return recent activity', async () => {
      const res = await request(app).get('/api/audit/recent');
      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});

describe('Health Check', () => {
  it('should return healthy status', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('healthy');
  });
});
