/**
 * Feature Flag Evaluation Service
 */

import {
  EvaluationContext,
  EvaluationResult,
  RolloutRule,
  Segment,
  SegmentCondition,
  FeatureFlag,
} from '../types';
import { getFlagByKey, getSegmentById } from '../models/store';

// Constants for FNV-1a hash algorithm
const FNV_OFFSET_BASIS = 2166136261;
const FNV_PRIME = 16777619;

function hashString(str: string): number {
  let hash = FNV_OFFSET_BASIS;
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, FNV_PRIME);
  }
  return hash >>> 0;
}

function getFieldValue(field: string, context: EvaluationContext): unknown {
  if (field === 'userId') return context.userId;
  if (field === 'userEmail') return context.userEmail;

  const attrKey = field.startsWith('userAttributes.')
    ? field.substring('userAttributes.'.length)
    : field;

  return context.userAttributes?.[attrKey];
}

function evaluateCondition(condition: SegmentCondition, context: EvaluationContext): boolean {
  const { field, operator, value } = condition;
  const fieldValue = getFieldValue(field, context);

  const operators: Record<string, () => boolean> = {
    eq: () => fieldValue === value,
    neq: () => fieldValue !== value,
    contains: () => typeof fieldValue === 'string' && typeof value === 'string' && fieldValue.includes(value),
    gt: () => typeof fieldValue === 'number' && typeof value === 'number' && fieldValue > value,
    lt: () => typeof fieldValue === 'number' && typeof value === 'number' && fieldValue < value,
    gte: () => typeof fieldValue === 'number' && typeof value === 'number' && fieldValue >= value,
    lte: () => typeof fieldValue === 'number' && typeof value === 'number' && fieldValue <= value,
    in: () => Array.isArray(value) && (value as (string | number)[]).includes(fieldValue as string | number),
    regex: () => {
      if (typeof fieldValue !== 'string' || typeof value !== 'string') return false;
      try {
        return new RegExp(value).test(fieldValue);
      } catch {
        return false;
      }
    },
  };

  return operators[operator]?.() ?? false;
}

function evaluateSegment(segment: Segment, context: EvaluationContext): boolean {
  return segment.conditions.every(condition => evaluateCondition(condition, context));
}

function evaluateRolloutRule(rule: RolloutRule, context: EvaluationContext): { enabled: boolean; reason: string } {
  if (isUserBlacklisted(rule, context)) {
    return { enabled: false, reason: 'User is in blacklist' };
  }

  if (isUserWhitelisted(rule, context)) {
    return { enabled: true, reason: 'User is in whitelist' };
  }

  const strategyEvaluators: Record<string, () => { enabled: boolean; reason: string }> = {
    all: () => ({ enabled: true, reason: 'All users enabled' }),
    none: () => ({ enabled: false, reason: 'Feature disabled for all users' }),
    percentage: () => evaluatePercentageRollout(rule, context),
    segment: () => evaluateSegmentRollout(rule, context),
  };

  return strategyEvaluators[rule.strategy]?.() ?? { enabled: false, reason: 'Unknown rollout strategy' };
}

function isUserBlacklisted(rule: RolloutRule, context: EvaluationContext): boolean {
  return !!(rule.blacklist && context.userId && rule.blacklist.includes(context.userId));
}

function isUserWhitelisted(rule: RolloutRule, context: EvaluationContext): boolean {
  return !!(rule.whitelist && context.userId && rule.whitelist.includes(context.userId));
}

function evaluatePercentageRollout(rule: RolloutRule, context: EvaluationContext): { enabled: boolean; reason: string } {
  const { percentage } = rule;

  if (percentage === undefined || percentage === 0) {
    return { enabled: false, reason: 'Percentage rollout at 0%' };
  }

  if (percentage === 100) {
    return { enabled: true, reason: 'Percentage rollout at 100%' };
  }

  if (!context.userId) {
    return { enabled: false, reason: 'No userId for percentage rollout' };
  }

  const bucket = (hashString(context.userId) % 100) + 1;

  return bucket <= percentage
    ? { enabled: true, reason: `User in percentage bucket (${bucket} <= ${percentage}%)` }
    : { enabled: false, reason: `User not in percentage bucket (${bucket} > ${percentage}%)` };
}

function evaluateSegmentRollout(rule: RolloutRule, context: EvaluationContext): { enabled: boolean; reason: string } {
  if (!rule.segmentIds?.length) {
    return { enabled: false, reason: 'No segments configured' };
  }

  for (const segmentId of rule.segmentIds) {
    const segment = getSegmentById(segmentId);
    if (segment && evaluateSegment(segment, context)) {
      return { enabled: true, reason: `User matches segment: ${segment.name}` };
    }
  }

  return { enabled: false, reason: 'User does not match any configured segments' };
}

function createDisabledResult(flagKey: string, reason: string, environment: string): EvaluationResult {
  return {
    flagKey,
    enabled: false,
    reason,
    environment: environment as EvaluationContext['environment'],
    evaluatedAt: new Date(),
  };
}

export function evaluateFlag(flagKey: string, context: EvaluationContext): EvaluationResult {
  const flag = getFlagByKey(flagKey);

  if (!flag) {
    return createDisabledResult(flagKey, 'Flag not found', context.environment);
  }

  if (flag.archived) {
    return createDisabledResult(flagKey, 'Flag is archived', context.environment);
  }

  const envConfig = flag.environments[context.environment];

  if (!envConfig) {
    return createDisabledResult(flagKey, `Environment ${context.environment} not configured`, context.environment);
  }

  if (!envConfig.enabled) {
    return createDisabledResult(flagKey, `Flag disabled in ${context.environment}`, context.environment);
  }

  const result = evaluateRolloutRule(envConfig.rolloutRule, context);

  return {
    flagKey,
    enabled: result.enabled,
    reason: result.reason,
    environment: context.environment,
    evaluatedAt: new Date(),
  };
}

export function evaluateFlags(flagKeys: string[], context: EvaluationContext): Record<string, EvaluationResult> {
  return Object.fromEntries(flagKeys.map(key => [key, evaluateFlag(key, context)]));
}

export function isEnabled(flagKey: string, context: EvaluationContext): boolean {
  return evaluateFlag(flagKey, context).enabled;
}

export function getFlagForEvaluation(flagKey: string): FeatureFlag | undefined {
  return getFlagByKey(flagKey);
}
