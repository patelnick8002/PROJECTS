import type { User } from 'firebase/auth';
import type {
  AuditLog,
  Employee,
  PayrollStatus,
  RecordStatus,
  ServiceRecord,
} from '../types';

async function authedFetch<T>(
  user: User,
  url: string,
  options: RequestInit = {}
): Promise<T> {
  const idToken = await user.getIdToken();
  const headers = new Headers(options.headers);
  headers.set('Authorization', `Bearer ${idToken}`);
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(url, {
    ...options,
    headers,
  });

  if (!response.ok) {
    let message = 'Request failed. Please try again.';
    try {
      const errBody = (await response.json()) as { error?: string };
      if (errBody?.error) {
        message = errBody.error;
      }
    } catch {
      // Fall back to default message
    }
    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function fetchWorkspace(user: User) {
  return authedFetch<{
    employees: Employee[];
    records: ServiceRecord[];
    auditLogs: AuditLog[];
  }>(user, '/api/workspace');
}

export function apiCreateEmployee(user: User, employee: Employee) {
  return authedFetch<{ employee: Employee }>(user, '/api/employees', {
    method: 'POST',
    body: JSON.stringify(employee),
  });
}

export function apiUpdateEmployee(
  user: User,
  employeeId: string,
  patch: Partial<{
    bonusAmount: number;
    deductions: number;
    commissionRate: number;
    payrollStatus: PayrollStatus;
  }>,
  auditEntry?: AuditLog
) {
  return authedFetch<{ employee: Employee; auditLog: AuditLog | null }>(
    user,
    `/api/employees/${encodeURIComponent(employeeId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ ...patch, auditEntry }),
    }
  );
}

export function apiCreateRecord(user: User, record: ServiceRecord) {
  return authedFetch<{ record: ServiceRecord }>(user, '/api/records', {
    method: 'POST',
    body: JSON.stringify(record),
  });
}

export function apiUpdateRecord(
  user: User,
  recordId: string,
  patch: Partial<{
    serviceName: string;
    quantity: number;
    totalAmount: number;
    status: RecordStatus;
    notes: string;
    submittedAt: string | null;
  }>,
  auditEntry?: AuditLog
) {
  return authedFetch<{ record: ServiceRecord; auditLog: AuditLog | null }>(
    user,
    `/api/records/${encodeURIComponent(recordId)}`,
    {
      method: 'PATCH',
      body: JSON.stringify({ ...patch, auditEntry }),
    }
  );
}

export function apiBulkUpdateRecordStatus(
  user: User,
  recordIds: string[],
  status: RecordStatus,
  submittedAt?: string,
  auditEntry?: AuditLog
) {
  return authedFetch<{ records: ServiceRecord[]; auditLog: AuditLog | null }>(
    user,
    '/api/records/bulk-status',
    {
      method: 'POST',
      body: JSON.stringify({ recordIds, status, submittedAt, auditEntry }),
    }
  );
}

export function apiDeleteRecord(user: User, recordId: string) {
  return authedFetch<{ deleted: boolean; id: string }>(
    user,
    `/api/records/${encodeURIComponent(recordId)}`,
    {
      method: 'DELETE',
    }
  );
}

export function apiClearWorkspace(user: User) {
  return authedFetch<{ cleared: boolean }>(user, '/api/workspace', {
    method: 'DELETE',
  });
}
