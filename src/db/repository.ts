import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import { auditLogs, employees, serviceRecords, users } from './schema.ts';
import type {
  AuditLog,
  Employee,
  PayrollStatus,
  RecordStatus,
  ServiceCategory,
  ServiceRecord,
} from '../types.ts';

function toEmployee(row: typeof employees.$inferSelect): Employee {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    specialty: row.specialty,
    avatarInitials: row.avatarInitials,
    color: row.color,
    baseSalary: row.baseSalary,
    commissionRate: row.commissionRate,
    monthlyTarget: row.monthlyTarget,
    bonusAmount: row.bonusAmount,
    deductions: row.deductions,
    payrollStatus: (row.payrollStatus === 'Paid' ? 'Paid' : 'Pending') as PayrollStatus,
  };
}

function toServiceRecord(row: typeof serviceRecords.$inferSelect): ServiceRecord {
  return {
    id: row.id,
    employeeId: row.employeeId,
    date: row.date,
    serviceName: row.serviceName,
    category: row.category as ServiceCategory,
    quantity: row.quantity,
    totalAmount: row.totalAmount,
    status: row.status as RecordStatus,
    notes: row.notes,
    submittedAt: row.submittedAt,
  };
}

function toAuditLog(row: typeof auditLogs.$inferSelect): AuditLog {
  return {
    id: row.id,
    timestamp: row.timestamp,
    actor: row.actor,
    recordId: row.recordId,
    employeeName: row.employeeName,
    action: row.action,
    details: row.details,
  };
}

export async function getOrCreateUser(uid: string, email: string, displayName: string | null) {
  try {
    const result = await db
      .insert(users)
      .values({
        uid,
        email,
        displayName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email,
          displayName,
        },
      })
      .returning();

    return result[0];
  } catch (error) {
    console.error('Failed to upsert user:', error);
    throw new Error('Unable to synchronize user profile.', { cause: error });
  }
}

export async function getWorkspaceData(ownerUid: string): Promise<{
  employees: Employee[];
  records: ServiceRecord[];
  auditLogs: AuditLog[];
}> {
  try {
    const [empRows, recRows, auditRows] = await Promise.all([
      db
        .select()
        .from(employees)
        .where(eq(employees.ownerUid, ownerUid))
        .orderBy(asc(employees.createdAt)),
      db
        .select()
        .from(serviceRecords)
        .where(eq(serviceRecords.ownerUid, ownerUid))
        .orderBy(desc(serviceRecords.createdAt)),
      db
        .select()
        .from(auditLogs)
        .where(eq(auditLogs.ownerUid, ownerUid))
        .orderBy(desc(auditLogs.createdAt)),
    ]);

    return {
      employees: empRows.map(toEmployee),
      records: recRows.map(toServiceRecord),
      auditLogs: auditRows.map(toAuditLog),
    };
  } catch (error) {
    console.error('Failed to load workspace data:', error);
    throw new Error('Unable to load workspace data. Please try again.', { cause: error });
  }
}

export async function createEmployee(ownerUid: string, employee: Employee): Promise<Employee> {
  try {
    const [inserted] = await db
      .insert(employees)
      .values({
        id: employee.id,
        ownerUid,
        name: employee.name,
        role: employee.role,
        specialty: employee.specialty,
        avatarInitials: employee.avatarInitials,
        color: employee.color,
        baseSalary: employee.baseSalary,
        commissionRate: employee.commissionRate,
        monthlyTarget: employee.monthlyTarget,
        bonusAmount: employee.bonusAmount,
        deductions: employee.deductions,
        payrollStatus: employee.payrollStatus,
      })
      .returning();

    return toEmployee(inserted);
  } catch (error) {
    console.error('Failed to create employee:', error);
    throw new Error('Unable to add staff member. Please try again.', { cause: error });
  }
}

export async function updateEmployee(
  ownerUid: string,
  employeeId: string,
  patch: Partial<{
    bonusAmount: number;
    deductions: number;
    commissionRate: number;
    payrollStatus: PayrollStatus;
  }>,
  auditEntry?: AuditLog
): Promise<{ employee: Employee | null; auditLog: AuditLog | null }> {
  try {
    const [updated] = await db
      .update(employees)
      .set(patch)
      .where(and(eq(employees.id, employeeId), eq(employees.ownerUid, ownerUid)))
      .returning();

    if (!updated) {
      return { employee: null, auditLog: null };
    }

    let createdAudit: AuditLog | null = null;
    if (auditEntry) {
      const [auditRow] = await db
        .insert(auditLogs)
        .values({
          id: auditEntry.id,
          ownerUid,
          timestamp: auditEntry.timestamp,
          actor: auditEntry.actor,
          recordId: auditEntry.recordId,
          employeeName: auditEntry.employeeName,
          action: auditEntry.action,
          details: auditEntry.details,
        })
        .returning();
      createdAudit = toAuditLog(auditRow);
    }

    return { employee: toEmployee(updated), auditLog: createdAudit };
  } catch (error) {
    console.error('Failed to update employee:', error);
    throw new Error('Unable to update staff payroll details.', { cause: error });
  }
}

export async function createServiceRecord(
  ownerUid: string,
  record: ServiceRecord
): Promise<ServiceRecord> {
  try {
    const [emp] = await db
      .select({ id: employees.id })
      .from(employees)
      .where(and(eq(employees.id, record.employeeId), eq(employees.ownerUid, ownerUid)));

    if (!emp) {
      throw new Error('Selected staff member was not found.');
    }

    const [inserted] = await db
      .insert(serviceRecords)
      .values({
        id: record.id,
        ownerUid,
        employeeId: record.employeeId,
        date: record.date,
        serviceName: record.serviceName,
        category: record.category,
        quantity: record.quantity,
        totalAmount: record.totalAmount,
        status: record.status,
        notes: record.notes,
        submittedAt: record.submittedAt,
      })
      .returning();

    return toServiceRecord(inserted);
  } catch (error) {
    if (error instanceof Error && error.message === 'Selected staff member was not found.') {
      throw error;
    }
    console.error('Failed to create service record:', error);
    throw new Error('Unable to save service record. Please try again.', { cause: error });
  }
}

export async function updateServiceRecord(
  ownerUid: string,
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
): Promise<{ record: ServiceRecord | null; auditLog: AuditLog | null }> {
  try {
    const [updated] = await db
      .update(serviceRecords)
      .set(patch)
      .where(and(eq(serviceRecords.id, recordId), eq(serviceRecords.ownerUid, ownerUid)))
      .returning();

    if (!updated) {
      return { record: null, auditLog: null };
    }

    let createdAudit: AuditLog | null = null;
    if (auditEntry) {
      const [auditRow] = await db
        .insert(auditLogs)
        .values({
          id: auditEntry.id,
          ownerUid,
          timestamp: auditEntry.timestamp,
          actor: auditEntry.actor,
          recordId: auditEntry.recordId,
          employeeName: auditEntry.employeeName,
          action: auditEntry.action,
          details: auditEntry.details,
        })
        .returning();
      createdAudit = toAuditLog(auditRow);
    }

    return { record: toServiceRecord(updated), auditLog: createdAudit };
  } catch (error) {
    console.error('Failed to update service record:', error);
    throw new Error('Unable to update service record. Please try again.', { cause: error });
  }
}

export async function bulkUpdateRecordStatus(
  ownerUid: string,
  recordIds: string[],
  status: RecordStatus,
  submittedAt?: string,
  auditEntry?: AuditLog
): Promise<{ records: ServiceRecord[]; auditLog: AuditLog | null }> {
  if (recordIds.length === 0) {
    return { records: [], auditLog: null };
  }

  try {
    const updatePayload: Partial<typeof serviceRecords.$inferInsert> = { status };
    if (submittedAt !== undefined) {
      updatePayload.submittedAt = submittedAt;
    }

    const updatedRows = await db
      .update(serviceRecords)
      .set(updatePayload)
      .where(and(eq(serviceRecords.ownerUid, ownerUid), inArray(serviceRecords.id, recordIds)))
      .returning();

    let createdAudit: AuditLog | null = null;
    if (auditEntry && updatedRows.length > 0) {
      const [auditRow] = await db
        .insert(auditLogs)
        .values({
          id: auditEntry.id,
          ownerUid,
          timestamp: auditEntry.timestamp,
          actor: auditEntry.actor,
          recordId: auditEntry.recordId,
          employeeName: auditEntry.employeeName,
          action: auditEntry.action,
          details: auditEntry.details,
        })
        .returning();
      createdAudit = toAuditLog(auditRow);
    }

    return { records: updatedRows.map(toServiceRecord), auditLog: createdAudit };
  } catch (error) {
    console.error('Failed to bulk update service records:', error);
    throw new Error('Unable to update selected service records.', { cause: error });
  }
}

export async function deleteServiceRecord(ownerUid: string, recordId: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(serviceRecords)
      .where(and(eq(serviceRecords.id, recordId), eq(serviceRecords.ownerUid, ownerUid)))
      .returning({ id: serviceRecords.id });

    return deleted.length > 0;
  } catch (error) {
    console.error('Failed to delete service record:', error);
    throw new Error('Unable to delete service record.', { cause: error });
  }
}

export async function clearWorkspaceData(ownerUid: string): Promise<void> {
  try {
    await db.delete(serviceRecords).where(eq(serviceRecords.ownerUid, ownerUid));
    await db.delete(auditLogs).where(eq(auditLogs.ownerUid, ownerUid));
    await db.delete(employees).where(eq(employees.ownerUid, ownerUid));
  } catch (error) {
    console.error('Failed to clear workspace data:', error);
    throw new Error('Unable to clear workspace data.', { cause: error });
  }
}
