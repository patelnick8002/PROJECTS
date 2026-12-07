import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  bulkUpdateRecordStatus,
  clearWorkspaceData,
  createEmployee,
  createServiceRecord,
  deleteServiceRecord,
  getOrCreateUser,
  getWorkspaceData,
  updateEmployee,
  updateServiceRecord,
} from './src/db/repository.ts';
import { requireAuth } from './src/middleware/auth.ts';
import type { AuthRequest } from './src/middleware/auth.ts';
import type {
  AuditLog,
  Employee,
  PayrollStatus,
  RecordStatus,
  ServiceCategory,
  ServiceRecord,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_STATUSES = new Set<RecordStatus>(['Draft', 'Pending Review', 'Approved', 'Rejected']);
const VALID_CATEGORIES = new Set<ServiceCategory>([
  'General',
  'Hair',
  'Skin',
  'Spa',
  'Nails',
  'Makeup',
]);
const VALID_PAYROLL_STATUSES = new Set<PayrollStatus>(['Pending', 'Paid']);

function parseAuditBody(raw: unknown): AuditLog | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.id !== 'string' ||
    typeof candidate.timestamp !== 'string' ||
    typeof candidate.actor !== 'string' ||
    typeof candidate.recordId !== 'string' ||
    typeof candidate.employeeName !== 'string' ||
    typeof candidate.action !== 'string' ||
    typeof candidate.details !== 'string'
  ) {
    return undefined;
  }
  return {
    id: candidate.id,
    timestamp: candidate.timestamp,
    actor: candidate.actor,
    recordId: candidate.recordId,
    employeeName: candidate.employeeName,
    action: candidate.action,
    details: candidate.details,
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Ensure authenticated user exists in PostgreSQL before data access
  const ensureUser = async (req: AuthRequest) => {
    const uid = req.user?.uid;
    if (!uid) {
      throw new Error('Unauthorized');
    }
    const email = req.user?.email || `${uid}@users.local`;
    const displayName = typeof req.user?.name === 'string' ? req.user.name : null;
    await getOrCreateUser(uid, email, displayName);
    return uid;
  };

  app.get('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      const data = await getWorkspaceData(uid);
      res.json(data);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to load workspace data.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/employees', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      const body = req.body as Partial<Employee>;
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name) {
        res.status(400).json({ error: 'Employee name is required.' });
        return;
      }

      const employee: Employee = {
        id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `emp-${Date.now()}`,
        name,
        role: typeof body.role === 'string' && body.role.trim() ? body.role.trim() : 'Salon Staff',
        specialty:
          typeof body.specialty === 'string' && body.specialty.trim()
            ? body.specialty.trim()
            : 'General Services',
        avatarInitials:
          typeof body.avatarInitials === 'string' && body.avatarInitials.trim()
            ? body.avatarInitials.trim().slice(0, 3)
            : name.slice(0, 2).toUpperCase(),
        color: typeof body.color === 'string' && body.color.trim() ? body.color : 'bg-slate-800',
        baseSalary: Math.max(0, Math.round(Number(body.baseSalary) || 0)),
        commissionRate: Math.max(0, Math.min(100, Math.round(Number(body.commissionRate) || 0))),
        monthlyTarget: Math.max(0, Math.round(Number(body.monthlyTarget) || 0)),
        bonusAmount: Math.max(0, Math.round(Number(body.bonusAmount) || 0)),
        deductions: Math.max(0, Math.round(Number(body.deductions) || 0)),
        payrollStatus:
          body.payrollStatus && VALID_PAYROLL_STATUSES.has(body.payrollStatus)
            ? body.payrollStatus
            : 'Pending',
      };

      const created = await createEmployee(uid, employee);
      res.status(201).json({ employee: created });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to create staff member.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/employees/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      const employeeId = String(req.params.id || '');
      const body = req.body as Record<string, unknown>;
      const patch: Partial<{
        bonusAmount: number;
        deductions: number;
        commissionRate: number;
        payrollStatus: PayrollStatus;
      }> = {};

      if (body.bonusAmount !== undefined) {
        patch.bonusAmount = Math.max(0, Math.round(Number(body.bonusAmount) || 0));
      }
      if (body.deductions !== undefined) {
        patch.deductions = Math.max(0, Math.round(Number(body.deductions) || 0));
      }
      if (body.commissionRate !== undefined) {
        patch.commissionRate = Math.max(0, Math.min(100, Math.round(Number(body.commissionRate) || 0)));
      }
      if (
        typeof body.payrollStatus === 'string' &&
        VALID_PAYROLL_STATUSES.has(body.payrollStatus as PayrollStatus)
      ) {
        patch.payrollStatus = body.payrollStatus as PayrollStatus;
      }

      if (Object.keys(patch).length === 0) {
        res.status(400).json({ error: 'No valid payroll fields provided.' });
        return;
      }

      const auditEntry = parseAuditBody(body.auditEntry);
      const result = await updateEmployee(uid, employeeId, patch, auditEntry);
      if (!result.employee) {
        res.status(404).json({ error: 'Staff member not found.' });
        return;
      }

      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update staff member.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/records', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      const body = req.body as Partial<ServiceRecord>;
      const serviceName = typeof body.serviceName === 'string' ? body.serviceName.trim() : '';
      const employeeId = typeof body.employeeId === 'string' ? body.employeeId.trim() : '';
      const totalAmount = Math.round(Number(body.totalAmount) || 0);

      if (!employeeId || !serviceName || totalAmount <= 0) {
        res.status(400).json({ error: 'Valid staff member, service name, and price are required.' });
        return;
      }

      const category: ServiceCategory =
        body.category && VALID_CATEGORIES.has(body.category) ? body.category : 'General';
      const status: RecordStatus =
        body.status && VALID_STATUSES.has(body.status) ? body.status : 'Draft';

      const record: ServiceRecord = {
        id: typeof body.id === 'string' && body.id.trim() ? body.id.trim() : `rec-${Date.now()}`,
        employeeId,
        date: typeof body.date === 'string' && body.date.trim() ? body.date.trim() : new Date().toISOString().split('T')[0],
        serviceName,
        category,
        quantity: Math.max(1, Math.round(Number(body.quantity) || 1)),
        totalAmount,
        status,
        notes: typeof body.notes === 'string' ? body.notes.trim() : '',
        submittedAt: typeof body.submittedAt === 'string' ? body.submittedAt : null,
      };

      const created = await createServiceRecord(uid, record);
      res.status(201).json({ record: created });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to save service record.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/records/bulk-status', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      const body = req.body as Record<string, unknown>;
      const recordIds = Array.isArray(body.recordIds)
        ? body.recordIds.filter((id): id is string => typeof id === 'string' && id.trim().length > 0)
        : [];
      const status = body.status as RecordStatus;

      if (recordIds.length === 0 || !VALID_STATUSES.has(status)) {
        res.status(400).json({ error: 'Provide at least one record ID and a valid status.' });
        return;
      }

      const submittedAt = typeof body.submittedAt === 'string' ? body.submittedAt : undefined;
      const auditEntry = parseAuditBody(body.auditEntry);

      const result = await bulkUpdateRecordStatus(uid, recordIds, status, submittedAt, auditEntry);
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update service records.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/records/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      const recordId = String(req.params.id || '');
      const body = req.body as Record<string, unknown>;
      const patch: Partial<{
        serviceName: string;
        quantity: number;
        totalAmount: number;
        status: RecordStatus;
        notes: string;
        submittedAt: string | null;
      }> = {};

      if (typeof body.serviceName === 'string' && body.serviceName.trim()) {
        patch.serviceName = body.serviceName.trim();
      }
      if (body.quantity !== undefined) {
        patch.quantity = Math.max(1, Math.round(Number(body.quantity) || 1));
      }
      if (body.totalAmount !== undefined) {
        const amt = Math.round(Number(body.totalAmount) || 0);
        if (amt <= 0) {
          res.status(400).json({ error: 'Amount must be greater than zero.' });
          return;
        }
        patch.totalAmount = amt;
      }
      if (typeof body.status === 'string' && VALID_STATUSES.has(body.status as RecordStatus)) {
        patch.status = body.status as RecordStatus;
      }
      if (typeof body.notes === 'string') {
        patch.notes = body.notes.trim();
      }
      if (body.submittedAt === null || typeof body.submittedAt === 'string') {
        patch.submittedAt = body.submittedAt;
      }

      const auditEntry = parseAuditBody(body.auditEntry);
      const result = await updateServiceRecord(uid, recordId, patch, auditEntry);
      if (!result.record) {
        res.status(404).json({ error: 'Service record not found.' });
        return;
      }

      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to update service record.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/records/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      const recordId = String(req.params.id || '');
      const deleted = await deleteServiceRecord(uid, recordId);
      if (!deleted) {
        res.status(404).json({ error: 'Service record not found.' });
        return;
      }
      res.json({ deleted: true, id: recordId });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to delete service record.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/workspace', requireAuth, async (req: AuthRequest, res) => {
    try {
      const uid = await ensureUser(req);
      await clearWorkspaceData(uid);
      res.json({ cleared: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Failed to clear workspace data.';
      res.status(500).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get(/^(?!\/api).*/, (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Atelier Ledger server listening on port ${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
