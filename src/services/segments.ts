/**
 * Segment Service
 * Service for managing user segments
 */

import { Segment, SegmentCondition } from '../types';
import {
  createSegment,
  getSegmentById,
  updateSegment,
  deleteSegment,
  listSegments,
  addAuditLog,
} from '../models/store';

export interface SegmentCreateInput {
  name: string;
  description?: string;
  conditions: SegmentCondition[];
}

export interface SegmentUpdateInput {
  name?: string;
  description?: string;
  conditions?: SegmentCondition[];
}

export class SegmentService {
  /**
   * Create a new segment
   */
  create(input: SegmentCreateInput, actor: string): Segment {
    // Check for duplicate name
    const existing = listSegments().find(s => s.name === input.name);
    if (existing) {
      throw new Error(`Segment with name "${input.name}" already exists`);
    }

    const segment = createSegment({
      name: input.name,
      description: input.description,
      conditions: input.conditions,
    });

    addAuditLog({
      action: 'segment.created',
      actor,
      resourceType: 'segment',
      resourceId: segment.id,
      resourceKey: segment.name,
      changes: {
        after: segment,
      },
    });

    return segment;
  }

  /**
   * Get a segment by ID
   */
  getById(id: string): Segment | undefined {
    return getSegmentById(id);
  }

  /**
   * Update a segment
   */
  update(id: string, input: SegmentUpdateInput, actor: string): Segment {
    const before = getSegmentById(id);
    if (!before) {
      throw new Error(`Segment with id "${id}" not found`);
    }

    // Check for duplicate name if name is being changed
    if (input.name && input.name !== before.name) {
      const existing = listSegments().find(s => s.name === input.name && s.id !== id);
      if (existing) {
        throw new Error(`Segment with name "${input.name}" already exists`);
      }
    }

    const after = updateSegment(id, input);
    if (!after) {
      throw new Error(`Failed to update segment`);
    }

    addAuditLog({
      action: 'segment.updated',
      actor,
      resourceType: 'segment',
      resourceId: id,
      resourceKey: after.name,
      changes: {
        before: {
          name: before.name,
          description: before.description,
          conditions: before.conditions,
        },
        after: {
          name: after.name,
          description: after.description,
          conditions: after.conditions,
        },
      },
    });

    return after;
  }

  /**
   * Delete a segment
   */
  delete(id: string, actor: string): boolean {
    const segment = getSegmentById(id);
    if (!segment) {
      throw new Error(`Segment with id "${id}" not found`);
    }

    const result = deleteSegment(id);

    if (result) {
      addAuditLog({
        action: 'segment.deleted',
        actor,
        resourceType: 'segment',
        resourceId: id,
        resourceKey: segment.name,
        changes: {
          before: segment,
        },
      });
    }

    return result;
  }

  /**
   * List all segments
   */
  list(): Segment[] {
    return listSegments();
  }
}

// Export singleton instance
export const segmentService = new SegmentService();
