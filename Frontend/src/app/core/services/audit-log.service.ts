import { Injectable } from '@angular/core';
import { ApiService } from './api.service';
import { Observable } from 'rxjs';
import { PagedResponse } from '../models/common.model';

/** One parsed field change of an audit entry (old → new value). */
export interface AuditFieldChange {
  fieldName: string;
  oldValue: string | null;
  newValue: string | null;
}

/** Detailed audit log entry — item shape of GET /api/AuditLogs/user/{userId}. */
export interface AuditLogDetail {
  auditLogId: string;
  entityType: string;
  entityId: string | null;
  operation: string;
  operationDisplayName: string;
  userId: string | null;
  userName: string;
  ipAddress: string;
  timestamp: string;
  fieldChanges: string;
  additionalContext: string;
  correlationId: string | null;
  userAgent: string;
  parsedFieldChanges: AuditFieldChange[] | null;
  parsedContext: Record<string, unknown> | null;
  timestampFormatted: string;
}

/**
 * Consumes AuditLogsController (UC-17.7 – UC-17.9): the audit trail of a user
 * with per-entry change details, and single-entry lookup.
 */
@Injectable({
  providedIn: 'root'
})
export class AuditLogService {
  private readonly endpoint = '/api/AuditLogs';

  constructor(private api: ApiService) {}

  /** Signed-in user's own audit trail, newest first, paged, with parsed field changes per entry. */
  getMyAuditLogs(pageNumber: number = 1, pageSize: number = 10): Observable<PagedResponse<AuditLogDetail>> {
    return this.api.get(`${this.endpoint}/me`, { pageNumber, pageSize });
  }

  /** One user's audit trail, newest first, paged, with parsed field changes per entry. */
  getUserAuditLogs(userId: string, pageNumber: number = 1, pageSize: number = 10): Observable<PagedResponse<AuditLogDetail>> {
    return this.api.get(`${this.endpoint}/user/${userId}`, { pageNumber, pageSize });
  }

  /** Single audit log entry with full details. */
  getAuditLogById(id: string): Observable<AuditLogDetail> {
    return this.api.get(`${this.endpoint}/${id}`);
  }
}
