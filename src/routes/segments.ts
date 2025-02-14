/**
 * Segment Routes
 */

import { Router, Request, Response } from 'express';
import { segmentService, SegmentCreateInput, SegmentUpdateInput } from '../services';
import { AppError } from '../middleware';

const router = Router();

/**
 * GET /api/segments
 * List all segments
 */
router.get('/', (_req: Request, res: Response): void => {
  const segments = segmentService.list();
  res.json(segments);
});

/**
 * GET /api/segments/:id
 * Get a specific segment
 */
router.get('/:id', (req: Request, res: Response): void => {
  const segment = segmentService.getById(req.params.id);

  if (!segment) {
    throw new AppError('Segment not found', 404, 'SEGMENT_NOT_FOUND');
  }

  res.json(segment);
});

/**
 * POST /api/segments
 * Create a new segment
 */
router.post('/', (req: Request, res: Response): void => {
  const { name, description, conditions } = req.body as SegmentCreateInput;

  if (!name) {
    throw new AppError('Missing required field: name', 400, 'VALIDATION_ERROR');
  }

  if (!conditions || !Array.isArray(conditions) || conditions.length === 0) {
    throw new AppError('Missing required field: conditions (non-empty array)', 400, 'VALIDATION_ERROR');
  }

  // Validate conditions
  for (const condition of conditions) {
    if (!condition.field || !condition.operator) {
      throw new AppError('Each condition must have field and operator', 400, 'VALIDATION_ERROR');
    }
  }

  const actor = req.headers['x-actor'] as string || 'system';

  try {
    const segment = segmentService.create({ name, description, conditions }, actor);
    res.status(201).json(segment);
  } catch (error) {
    if (error instanceof Error) {
      throw new AppError(error.message, 400, 'CREATE_ERROR');
    }
    throw error;
  }
});

/**
 * PUT /api/segments/:id
 * Update a segment
 */
router.put('/:id', (req: Request, res: Response): void => {
  const { name, description, conditions } = req.body as SegmentUpdateInput;
  const actor = req.headers['x-actor'] as string || 'system';

  // Validate conditions if provided
  if (conditions) {
    if (!Array.isArray(conditions) || conditions.length === 0) {
      throw new AppError('Conditions must be a non-empty array', 400, 'VALIDATION_ERROR');
    }

    for (const condition of conditions) {
      if (!condition.field || !condition.operator) {
        throw new AppError('Each condition must have field and operator', 400, 'VALIDATION_ERROR');
      }
    }
  }

  try {
    const segment = segmentService.update(req.params.id, { name, description, conditions }, actor);
    res.json(segment);
  } catch (error) {
    if (error instanceof Error) {
      throw new AppError(error.message, 404, 'UPDATE_ERROR');
    }
    throw error;
  }
});

/**
 * DELETE /api/segments/:id
 * Delete a segment
 */
router.delete('/:id', (req: Request, res: Response): void => {
  const actor = req.headers['x-actor'] as string || 'system';

  try {
    segmentService.delete(req.params.id, actor);
    res.status(204).send();
  } catch (error) {
    if (error instanceof Error) {
      throw new AppError(error.message, 404, 'DELETE_ERROR');
    }
    throw error;
  }
});

export default router;
