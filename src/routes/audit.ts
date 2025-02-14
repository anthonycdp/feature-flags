/**
 * Audit Routes
 */

import { Router, Request, Response } from 'express';
import { auditService } from '../services';
import { AuditLogQuery } from '../types';

const router = Router();

/**
 * GET /api/audit
 * Query audit logs
 */
router.get('/', (req: Request, res: Response): void => {
  const query: AuditLogQuery = {
    action: req.query.action as AuditLogQuery['action'],
    actor: req.query.actor as string,
    resourceType: req.query.resourceType as AuditLogQuery['resourceType'],
    resourceId: req.query.resourceId as string,
    limit: parseInt(req.query.limit as string) || 50,
    offset: parseInt(req.query.offset as string) || 0,
  };

  if (req.query.startDate) {
    query.startDate = new Date(req.query.startDate as string);
  }
  if (req.query.endDate) {
    query.endDate = new Date(req.query.endDate as string);
  }

  const result = auditService.query(query);
  res.json(result);
});

/**
 * GET /api/audit/flag/:id
 * Get audit history for a specific flag
 */
router.get('/flag/:id', (req: Request, res: Response): void => {
  const limit = parseInt(req.query.limit as string) || 50;
  const result = auditService.getFlagHistory(req.params.id, limit);
  res.json(result);
});

/**
 * GET /api/audit/recent
 * Get recent activity
 */
router.get('/recent', (_req: Request, res: Response): void => {
  const limit = parseInt(_req.query.limit as string) || 20;
  const logs = auditService.getRecentActivity(limit);
  res.json(logs);
});

export default router;
