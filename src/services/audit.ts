/**
 * Audit Service
 * Service for querying audit logs
 */

import { AuditLogEntry, AuditLogQuery, PaginatedResult } from '../types';
import { queryAuditLog } from '../models/store';

export class AuditService {
  /**
   * Query audit logs with filters
   */
  query(query: AuditLogQuery): PaginatedResult<AuditLogEntry> {
    return queryAuditLog(query);
  }

  /**
   * Get audit logs for a specific flag
   */
  getFlagHistory(flagId: string, limit = 50): PaginatedResult<AuditLogEntry> {
    return queryAuditLog({
      resourceId: flagId,
      limit,
    });
  }

  /**
   * Get recent activity
   */
  getRecentActivity(limit = 20): AuditLogEntry[] {
    const result = queryAuditLog({ limit });
    return result.data;
  }
}

// Export singleton instance
export const auditService = new AuditService();
