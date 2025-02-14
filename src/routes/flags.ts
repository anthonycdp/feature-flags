/**
 * Feature Flag Routes
 */

import { Router, Request, Response } from 'express';
import { flagService } from '../services';
import { AppError } from '../middleware';
import { Environment, RolloutRule, EvaluationContext } from '../types';
import { evaluateFlag, evaluateFlags } from '../services/evaluation';

const router = Router();

// Constants
const VALID_ENVIRONMENTS: Environment[] = ['development', 'staging', 'production'];
const FLAG_KEY_PATTERN = /^[a-zA-Z0-9_-]+$/;

// Helper functions
const getActor = (req: Request): string => req.headers['x-actor'] as string || 'system';

const requireValidEnvironment = (env: string): Environment => {
  if (!VALID_ENVIRONMENTS.includes(env as Environment)) {
    throw new AppError(
      `Invalid environment. Must be one of: ${VALID_ENVIRONMENTS.join(', ')}`,
      400,
      'VALIDATION_ERROR'
    );
  }
  return env as Environment;
};

const handleServiceError = (error: unknown, errorCode: string, statusCode = 400): never => {
  if (error instanceof Error) {
    throw new AppError(error.message, statusCode, errorCode);
  }
  throw error;
};

// Routes

router.get('/', (req: Request, res: Response): void => {
  const limit = parseInt(req.query.limit as string) || 50;
  const offset = parseInt(req.query.offset as string) || 0;
  const includeArchived = req.query.includeArchived === 'true';

  const result = flagService.list({ limit, offset, includeArchived });
  res.json(result);
});

router.get('/:id', (req: Request, res: Response): void => {
  const flag = flagService.getById(req.params.id);
  if (!flag) {
    throw new AppError('Flag not found', 404, 'FLAG_NOT_FOUND');
  }
  res.json(flag);
});

router.get('/key/:key', (req: Request, res: Response): void => {
  const flag = flagService.getByKey(req.params.key);
  if (!flag) {
    throw new AppError('Flag not found', 404, 'FLAG_NOT_FOUND');
  }
  res.json(flag);
});

router.post('/', (req: Request, res: Response): void => {
  const { key, name, description, tags, environments } = req.body;

  if (!key || !name) {
    throw new AppError('Missing required fields: key and name', 400, 'VALIDATION_ERROR');
  }

  if (!FLAG_KEY_PATTERN.test(key)) {
    throw new AppError(
      'Invalid key format. Use only alphanumeric characters, underscores, and hyphens.',
      400,
      'VALIDATION_ERROR'
    );
  }

  try {
    const flag = flagService.create({
      key,
      name,
      description,
      tags,
      environments,
      createdBy: getActor(req),
    });
    res.status(201).json(flag);
  } catch (error) {
    handleServiceError(error, 'CREATE_ERROR');
  }
});

router.put('/:id', (req: Request, res: Response): void => {
  const { name, description, tags } = req.body;

  try {
    const flag = flagService.update(req.params.id, {
      name,
      description,
      tags,
      updatedBy: getActor(req),
    });
    res.json(flag);
  } catch (error) {
    handleServiceError(error, 'UPDATE_ERROR', 404);
  }
});

router.delete('/:id', (req: Request, res: Response): void => {
  try {
    flagService.delete(req.params.id, getActor(req));
    res.status(204).send();
  } catch (error) {
    handleServiceError(error, 'DELETE_ERROR', 404);
  }
});

router.post('/:id/archive', (req: Request, res: Response): void => {
  try {
    const flag = flagService.archive(req.params.id, getActor(req));
    res.json(flag);
  } catch (error) {
    handleServiceError(error, 'ARCHIVE_ERROR', 404);
  }
});

router.post('/:id/restore', (req: Request, res: Response): void => {
  try {
    const flag = flagService.restore(req.params.id, getActor(req));
    res.json(flag);
  } catch (error) {
    handleServiceError(error, 'RESTORE_ERROR', 404);
  }
});

router.post('/:id/environments/:env/enable', (req: Request, res: Response): void => {
  const { id, env } = req.params;
  const environment = requireValidEnvironment(env);

  try {
    const flag = flagService.enableEnvironment(id, environment, getActor(req));
    res.json(flag);
  } catch (error) {
    handleServiceError(error, 'ENABLE_ERROR', 404);
  }
});

router.post('/:id/environments/:env/disable', (req: Request, res: Response): void => {
  const { id, env } = req.params;
  const environment = requireValidEnvironment(env);

  try {
    const flag = flagService.disableEnvironment(id, environment, getActor(req));
    res.json(flag);
  } catch (error) {
    handleServiceError(error, 'DISABLE_ERROR', 404);
  }
});

router.put('/:id/environments/:env/rollout', (req: Request, res: Response): void => {
  const { id, env } = req.params;
  const rolloutRule = req.body as RolloutRule;
  const environment = requireValidEnvironment(env);

  if (!rolloutRule?.strategy) {
    throw new AppError('Missing required field: strategy', 400, 'VALIDATION_ERROR');
  }

  validateRolloutRule(rolloutRule);

  try {
    const flag = flagService.updateRolloutRule(id, environment, rolloutRule, getActor(req));
    res.json(flag);
  } catch (error) {
    handleServiceError(error, 'ROLLOUT_ERROR', 404);
  }
});

router.post('/evaluate', (req: Request, res: Response): void => {
  const { flagKey, context } = req.body as { flagKey: string; context: EvaluationContext };

  if (!flagKey) {
    throw new AppError('Missing required field: flagKey', 400, 'VALIDATION_ERROR');
  }

  if (!context?.environment) {
    throw new AppError('Missing required field: context.environment', 400, 'VALIDATION_ERROR');
  }

  res.json(evaluateFlag(flagKey, context));
});

router.post('/evaluate/batch', (req: Request, res: Response): void => {
  const { flagKeys, context } = req.body as { flagKeys: string[]; context: EvaluationContext };

  if (!Array.isArray(flagKeys)) {
    throw new AppError('Missing required field: flagKeys (array)', 400, 'VALIDATION_ERROR');
  }

  if (!context?.environment) {
    throw new AppError('Missing required field: context.environment', 400, 'VALIDATION_ERROR');
  }

  res.json(evaluateFlags(flagKeys, context));
});

function validateRolloutRule(rule: RolloutRule): void {
  if (rule.strategy === 'percentage') {
    const { percentage } = rule;
    if (typeof percentage !== 'number' || percentage < 0 || percentage > 100) {
      throw new AppError('Percentage must be a number between 0 and 100', 400, 'VALIDATION_ERROR');
    }
  }

  if (rule.strategy === 'segment' && (!rule.segmentIds || rule.segmentIds.length === 0)) {
    throw new AppError('Segment strategy requires at least one segment ID', 400, 'VALIDATION_ERROR');
  }
}

export default router;
