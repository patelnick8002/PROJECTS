import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  BarChart3,
  Calculator,
  FileSpreadsheet,
  History,
  LogOut,
  Menu,
  RefreshCw,
  Scissors,
  ShieldCheck,
  Trash2,
  TrendingUp,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AccountantPortal } from './components/AccountantPortal';
import { AddStaffModal } from './components/AddStaffModal';
import { AuthGate } from './components/AuthGate';
import { EmployeePortal } from './components/EmployeePortal';
import { OwnerPortal } from './components/OwnerPortal';
import { ToastNotification } from './components/ToastNotification';
import { TODAY_STR } from './data/seedData';
import {
  apiBulkUpdateRecordStatus,
  apiClearWorkspace,
  apiCreateEmployee,
  apiCreateRecord,
  apiDeleteRecord,
  apiUpdateEmployee,
  apiUpdateRecord,
  fetchWorkspace,
} from './lib/api';
import { auth } from './lib/firebase';
import type {
  AccountantTab,
  AuditLog,
  Employee,
  OwnerTab,
  PayrollSummaryItem,
  ReportPeriod,
  Role,
  ServiceCategory,
  ServiceRecord,
  ToastMessage,
} from './types';
import {
  formatCurrency,
  formatShortDate,
  getCurrentTimestamp,
  isWithinLastNDays,
} from './utils/formatters';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [dataLoading, setDataLoading] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string>('');

  const [activeRole, setActiveRole] = useState<Role>('employee');
  const [currentEmployeeId, setCurrentEmployeeId] = useState<string>('');
  const [accountantTab, setAccountantTab] = useState<AccountantTab>('verification');
  const [ownerTab, setOwnerTab] = useState<OwnerTab>('overview');
  const [reportPeriod, setReportPeriod] = useState<ReportPeriod>('month');
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [addStaffOpen, setAddStaffOpen] = useState<boolean>(false);

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [records, setRecords] = useState<ServiceRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);

  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const payrollSaveTimersRef = useRef<Map<string, number>>(new Map());

  const showToast = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    setToast({ message, type });
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 4000);
  }, []);

  const loadWorkspace = useCallback(async (signedInUser: User) => {
    setDataLoading(true);
    setLoadError('');
    try {
      const data = await fetchWorkspace(signedInUser);
      setEmployees(data.employees);
      setRecords(data.records);
      setAuditLogs(data.auditLogs);
      setCurrentEmployeeId((prev) =>
        data.employees.some((e) => e.id === prev) ? prev : data.employees[0]?.id || ''
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to load workspace data. Please try again.';
      setLoadError(message);
    } finally {
      setDataLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setAuthLoading(false);
      if (firebaseUser) {
        void loadWorkspace(firebaseUser);
      } else {
        setEmployees([]);
        setRecords([]);
        setAuditLogs([]);
        setCurrentEmployeeId('');
        setLoadError('');
      }
    });

    return () => unsubscribe();
  }, [loadWorkspace]);

  useEffect(() => {
    const timers = payrollSaveTimersRef.current;
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  const currentEmployee: Employee | null = useMemo(() => {
    if (employees.length === 0) return null;
    return employees.find((e) => e.id === currentEmployeeId) || employees[0];
  }, [employees, currentEmployeeId]);

  // ============================================================================
  // COMPUTED METRICS & PAYROLL SUMMARY
  // ============================================================================
  const payrollSummary: PayrollSummaryItem[] = useMemo(() => {
    return employees.map((emp) => {
      const empApprovedRecords = records.filter(
        (r) => r.employeeId === emp.id && r.status === 'Approved'
      );
      const empPendingRecords = records.filter(
        (r) => r.employeeId === emp.id && r.status === 'Pending Review'
      );

      const approvedRevenue = empApprovedRecords.reduce((sum, r) => sum + r.totalAmount, 0);
      const pendingRevenue = empPendingRecords.reduce((sum, r) => sum + r.totalAmount, 0);
      const servicesCount = empApprovedRecords.reduce((sum, r) => sum + r.quantity, 0);
      const commissionEarned = Math.round((approvedRevenue * emp.commissionRate) / 100);
      const netPayable = Math.max(
        0,
        emp.baseSalary + commissionEarned + emp.bonusAmount - emp.deductions
      );
      const targetProgress =
        emp.monthlyTarget > 0
          ? Math.min(100, Math.round((approvedRevenue / emp.monthlyTarget) * 100))
          : 0;

      return {
        ...emp,
        approvedRevenue,
        pendingRevenue,
        servicesCount,
        commissionEarned,
        netPayable,
        targetProgress,
      };
    });
  }, [employees, records]);

  const employeeMetrics = useMemo(() => {
    if (!currentEmployee) {
      return {
        empRecords: [],
        dailyRevenue: 0,
        weeklyRevenue: 0,
        monthlyRevenue: 0,
        approvedMonthlyRevenue: 0,
        commissionEarned: 0,
        draftRecords: [],
      };
    }

    const empRecords = records.filter((r) => r.employeeId === currentEmployee.id);
    const validRecords = empRecords.filter((r) => r.status !== 'Rejected');

    const dailyRevenue = validRecords
      .filter((r) => r.date === TODAY_STR)
      .reduce((sum, r) => sum + r.totalAmount, 0);

    const weeklyRevenue = validRecords
      .filter((r) => isWithinLastNDays(r.date, 7))
      .reduce((sum, r) => sum + r.totalAmount, 0);

    const monthlyRevenue = validRecords.reduce((sum, r) => sum + r.totalAmount, 0);

    const approvedMonthlyRevenue = empRecords
      .filter((r) => r.status === 'Approved')
      .reduce((sum, r) => sum + r.totalAmount, 0);

    const commissionEarned = Math.round(
      (approvedMonthlyRevenue * currentEmployee.commissionRate) / 100
    );

    const draftRecords = empRecords.filter((r) => r.status === 'Draft');

    return {
      empRecords,
      dailyRevenue,
      weeklyRevenue,
      monthlyRevenue,
      approvedMonthlyRevenue,
      commissionEarned,
      draftRecords,
    };
  }, [records, currentEmployee]);

  const salonMetrics = useMemo(() => {
    const approvedRecords = records.filter((r) => r.status === 'Approved');
    const pendingRecords = records.filter((r) => r.status === 'Pending Review');

    const totalMonthlyRevenue = approvedRecords.reduce((sum, r) => sum + r.totalAmount, 0);
    const pendingRevenue = pendingRecords.reduce((sum, r) => sum + r.totalAmount, 0);
    const totalServicesCompleted = approvedRecords.reduce((sum, r) => sum + r.quantity, 0);
    const totalEstimatedPayroll = payrollSummary.reduce((sum, p) => sum + p.netPayable, 0);

    const submittedTodayIds = new Set(
      records
        .filter((r) => r.date === TODAY_STR && r.status !== 'Draft')
        .map((r) => r.employeeId)
    );
    const missingTodayEmployees = employees.filter((e) => !submittedTodayIds.has(e.id));

    return {
      totalMonthlyRevenue,
      pendingRevenue,
      pendingCount: pendingRecords.length,
      totalServicesCompleted,
      totalEstimatedPayroll,
      missingTodayEmployees,
    };
  }, [records, employees, payrollSummary]);

  const buildAuditEntry = (
    recordId: string,
    employeeName: string,
    action: string,
    details: string,
    actor = 'Accountant'
  ): AuditLog => ({
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: getCurrentTimestamp(),
    actor,
    recordId,
    employeeName,
    action,
    details,
  });

  // ============================================================================
  // STAFF MANAGEMENT
  // ============================================================================
  const handleAddEmployee = async (newEmp: Employee) => {
    if (!user) return;
    try {
      const { employee } = await apiCreateEmployee(user, newEmp);
      setEmployees((prev) => [...prev, employee]);
      setCurrentEmployeeId(employee.id);
      showToast(`Added staff member "${employee.name}".`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to add staff member.',
        'error'
      );
    }
  };

  // ============================================================================
  // EMPLOYEE ACTIONS
  // ============================================================================
  const handleAddServiceEntry = async (payload: {
    date: string;
    serviceName: string;
    category: ServiceCategory;
    quantity: number;
    totalAmount: number;
    notes: string;
    submitImmediately: boolean;
  }) => {
    if (!user || !currentEmployee) return;

    const draftRecord: ServiceRecord = {
      id: `rec-${Date.now()}`,
      employeeId: currentEmployee.id,
      date: payload.date,
      serviceName: payload.serviceName,
      category: payload.category,
      quantity: payload.quantity,
      totalAmount: payload.totalAmount,
      status: payload.submitImmediately ? 'Pending Review' : 'Draft',
      notes: payload.notes,
      submittedAt: payload.submitImmediately ? getCurrentTimestamp() : null,
    };

    try {
      const { record } = await apiCreateRecord(user, draftRecord);
      setRecords((prev) => [record, ...prev]);
      showToast(
        payload.submitImmediately
          ? `Submitted "${record.serviceName}" to Accountant for review.`
          : `Saved "${record.serviceName}" to your Daily Drafts Queue.`
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to save service record.',
        'error'
      );
    }
  };

  const handleSubmitAllDrafts = async () => {
    if (!user) return;
    const draftIds = employeeMetrics.draftRecords.map((d) => d.id);
    if (draftIds.length === 0) return;

    const nowTime = getCurrentTimestamp();
    try {
      await apiBulkUpdateRecordStatus(user, draftIds, 'Pending Review', nowTime);
      setRecords((prev) =>
        prev.map((rec) =>
          draftIds.includes(rec.id)
            ? { ...rec, status: 'Pending Review', submittedAt: nowTime }
            : rec
        )
      );
      showToast(`Submitted ${draftIds.length} daily service record(s) to the Accountant.`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to submit drafts.',
        'error'
      );
    }
  };

  const handleSubmitSingleDraft = async (recordId: string) => {
    if (!user) return;
    const nowTime = getCurrentTimestamp();
    try {
      const { record } = await apiUpdateRecord(user, recordId, {
        status: 'Pending Review',
        submittedAt: nowTime,
      });
      setRecords((prev) => prev.map((rec) => (rec.id === record.id ? record : rec)));
      showToast('Draft submitted to the Accountant for verification.');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to submit draft.',
        'error'
      );
    }
  };

  const handleDeleteDraft = async (recordId: string) => {
    if (!user) return;
    try {
      await apiDeleteRecord(user, recordId);
      setRecords((prev) => prev.filter((r) => r.id !== recordId));
      showToast('Draft entry removed.', 'info');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to delete draft.',
        'error'
      );
    }
  };

  const handleResubmitRejected = async (
    recordId: string,
    updates: { serviceName: string; quantity: number; totalAmount: number; notes: string }
  ) => {
    if (!user || !currentEmployee) return;
    const nowTime = getCurrentTimestamp();
    const auditEntry = buildAuditEntry(
      recordId,
      currentEmployee.name,
      'Resubmitted Entry',
      `Staff revised to ${updates.quantity}x ${updates.serviceName} (${formatCurrency(
        updates.totalAmount
      )}): ${updates.notes}`,
      `Staff (${currentEmployee.name})`
    );

    try {
      const { record, auditLog } = await apiUpdateRecord(
        user,
        recordId,
        {
          serviceName: updates.serviceName,
          quantity: updates.quantity,
          totalAmount: updates.totalAmount,
          notes: updates.notes,
          status: 'Pending Review',
          submittedAt: nowTime,
        },
        auditEntry
      );
      setRecords((prev) => prev.map((r) => (r.id === record.id ? record : r)));
      if (auditLog) {
        setAuditLogs((prev) => [auditLog, ...prev]);
      }
      showToast('Corrected service resubmitted to Accountant for verification.');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to resubmit service record.',
        'error'
      );
    }
  };

  // ============================================================================
  // ACCOUNTANT ACTIONS
  // ============================================================================
  const handleApproveRecord = async (record: ServiceRecord) => {
    if (!user) return;
    const emp = employees.find((e) => e.id === record.employeeId);
    const auditEntry = buildAuditEntry(
      record.id,
      emp ? emp.name : 'Unknown',
      'Approved Submission',
      `Verified ${formatCurrency(record.totalAmount)} for ${record.quantity}x ${record.serviceName}.`
    );

    try {
      const { record: updated, auditLog } = await apiUpdateRecord(
        user,
        record.id,
        { status: 'Approved' },
        auditEntry
      );
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (auditLog) {
        setAuditLogs((prev) => [auditLog, ...prev]);
      }
      showToast(`Approved ${emp?.name || 'staff'}'s entry (${formatCurrency(record.totalAmount)}).`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to approve service record.',
        'error'
      );
    }
  };

  const handleApproveMultiple = async (recordIds: string[]) => {
    if (!user || recordIds.length === 0) return;
    const idSet = new Set(recordIds);
    const affected = records.filter((r) => idSet.has(r.id));
    const totalAmt = affected.reduce((s, r) => s + r.totalAmount, 0);

    const auditEntry = buildAuditEntry(
      recordIds.join(', '),
      `${affected.length} submissions`,
      'Approved Submission',
      `Batch approved ${affected.length} pending entries totaling ${formatCurrency(totalAmt)}.`
    );

    try {
      const { auditLog } = await apiBulkUpdateRecordStatus(
        user,
        recordIds,
        'Approved',
        undefined,
        auditEntry
      );
      setRecords((prev) =>
        prev.map((r) => (idSet.has(r.id) ? { ...r, status: 'Approved' } : r))
      );
      if (auditLog) {
        setAuditLogs((prev) => [auditLog, ...prev]);
      }
      showToast(`Approved ${affected.length} pending service records (${formatCurrency(totalAmt)}).`);
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to approve pending records.',
        'error'
      );
    }
  };

  const handleRejectRecord = async (record: ServiceRecord, reason: string) => {
    if (!user) return;
    const emp = employees.find((e) => e.id === record.employeeId);
    const auditEntry = buildAuditEntry(
      record.id,
      emp ? emp.name : 'Unknown',
      'Rejected Submission',
      `Rejected ${record.quantity}x ${record.serviceName} (${formatCurrency(
        record.totalAmount
      )}). Reason: ${reason}`
    );

    try {
      const { record: updated, auditLog } = await apiUpdateRecord(
        user,
        record.id,
        { status: 'Rejected', notes: reason },
        auditEntry
      );
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (auditLog) {
        setAuditLogs((prev) => [auditLog, ...prev]);
      }
      showToast(`Rejected entry and notified ${emp?.name || 'staff member'}.`, 'info');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to reject service record.',
        'error'
      );
    }
  };

  const handleEditRecord = async (
    record: ServiceRecord,
    updates: { serviceName: string; quantity: number; totalAmount: number; notes: string },
    reason: string,
    approveImmediately: boolean
  ) => {
    if (!user) return;
    const emp = employees.find((e) => e.id === record.employeeId);
    const changeDetail = `Adjusted ${record.quantity}x (${formatCurrency(
      record.totalAmount
    )}) to ${updates.quantity}x (${formatCurrency(updates.totalAmount)}). Reason: ${reason}`;

    const auditEntry = buildAuditEntry(
      record.id,
      emp ? emp.name : 'Unknown',
      approveImmediately ? 'Adjusted & Approved' : 'Adjusted Record',
      changeDetail
    );

    try {
      const { record: updated, auditLog } = await apiUpdateRecord(
        user,
        record.id,
        {
          serviceName: updates.serviceName,
          quantity: updates.quantity,
          totalAmount: updates.totalAmount,
          notes: updates.notes,
          status: approveImmediately ? 'Approved' : record.status,
        },
        auditEntry
      );
      setRecords((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
      if (auditLog) {
        setAuditLogs((prev) => [auditLog, ...prev]);
      }
      showToast(
        approveImmediately
          ? 'Record adjusted, approved, and logged to Audit Trail.'
          : 'Record adjusted and logged to Audit Trail.'
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to adjust service record.',
        'error'
      );
    }
  };

  const handleUpdatePayrollField = (
    empId: string,
    field: 'bonusAmount' | 'deductions' | 'commissionRate',
    value: number
  ) => {
    setEmployees((prev) =>
      prev.map((emp) => (emp.id === empId ? { ...emp, [field]: value } : emp))
    );

    if (!user) return;
    const timerKey = `${empId}:${field}`;
    const existingTimer = payrollSaveTimersRef.current.get(timerKey);
    if (existingTimer !== undefined) {
      window.clearTimeout(existingTimer);
    }

    const nextTimer = window.setTimeout(() => {
      payrollSaveTimersRef.current.delete(timerKey);
      void apiUpdateEmployee(user, empId, { [field]: value }).catch((error) => {
        showToast(
          error instanceof Error ? error.message : 'Unable to save payroll update.',
          'error'
        );
      });
    }, 400);

    payrollSaveTimersRef.current.set(timerKey, nextTimer);
  };

  const handleTogglePayrollStatus = async (empId: string) => {
    if (!user) return;
    const target = payrollSummary.find((p) => p.id === empId);
    if (!target) return;
    const nextStatus = target.payrollStatus === 'Paid' ? 'Pending' : 'Paid';

    const auditEntry = buildAuditEntry(
      `pay-${empId}`,
      target.name,
      nextStatus === 'Paid' ? 'Payroll Disbursed' : 'Payroll Reverted',
      nextStatus === 'Paid'
        ? `Marked net salary of ${formatCurrency(target.netPayable)} as Paid.`
        : `Reverted monthly payroll status for ${target.name} to Pending.`
    );

    try {
      const { employee: updated, auditLog } = await apiUpdateEmployee(
        user,
        empId,
        { payrollStatus: nextStatus },
        auditEntry
      );
      setEmployees((prev) => prev.map((emp) => (emp.id === updated.id ? updated : emp)));
      if (auditLog) {
        setAuditLogs((prev) => [auditLog, ...prev]);
      }
      showToast(
        nextStatus === 'Paid'
          ? `Marked ${target.name}'s salary (${formatCurrency(target.netPayable)}) as Paid.`
          : `Reverted ${target.name}'s payroll status to Pending.`,
        nextStatus === 'Paid' ? 'success' : 'info'
      );
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to update payroll status.',
        'error'
      );
    }
  };

  const handleClearAllData = async () => {
    if (!user) return;
    try {
      await apiClearWorkspace(user);
      setEmployees([]);
      setRecords([]);
      setAuditLogs([]);
      setCurrentEmployeeId('');
      showToast('All stored staff, records, and audit logs cleared.', 'info');
    } catch (error) {
      showToast(
        error instanceof Error ? error.message : 'Unable to clear workspace data.',
        'error'
      );
    }
  };

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch {
      showToast('Unable to sign out. Please try again.', 'error');
    }
  };

  const breadcrumb = useMemo(() => {
    if (activeRole === 'employee') {
      return {
        section: 'Staff Portal',
        page: currentEmployee ? currentEmployee.name : 'No Staff Selected',
      };
    }
    if (activeRole === 'accountant') {
      const tabNames: Record<AccountantTab, string> = {
        verification: 'Verification Queue',
        payroll: 'Payroll Worksheet',
        reports: 'Revenue Reports',
        audit: 'Audit Trail',
      };
      return { section: 'Accountant', page: tabNames[accountantTab] };
    }
    return {
      section: 'Owner',
      page: ownerTab === 'overview' ? 'Executive Overview' : 'Revenue Reports',
    };
  }, [activeRole, accountantTab, ownerTab, currentEmployee]);

  const roleSwitch = (role: Role) => {
    setActiveRole(role);
    setMobileMenuOpen(false);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="flex items-center gap-3 text-sm text-slate-600">
          <div className="w-4 h-4 border-2 border-slate-300 border-t-slate-900 rounded-full animate-spin" />
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  if (!user) {
    return <AuthGate />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex">
      {/* Mobile Sidebar Backdrop */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-950/40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 bg-white border-r border-slate-200 flex flex-col justify-between transform transition-transform duration-200 lg:static lg:translate-x-0 print:hidden ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="p-4 space-y-6 overflow-y-auto">
          {/* Brand Wordmark */}
          <div className="flex items-center justify-between px-2 pt-1">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-md bg-slate-900 text-white flex items-center justify-center shrink-0">
                <Scissors className="w-4 h-4" />
              </div>
              <span className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
                Atelier Ledger
              </span>
            </div>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              aria-label="Close navigation"
              className="lg:hidden text-slate-400 hover:text-slate-700 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Role Switcher */}
          <div>
            <p className="px-2 text-xs font-medium text-slate-500 mb-2">Workspace Role</p>
            <div className="space-y-1">
              {(
                [
                  { id: 'employee', label: 'Staff Portal', icon: UserCheck },
                  { id: 'accountant', label: 'Accountant', icon: Calculator },
                  { id: 'owner', label: 'Salon Owner', icon: TrendingUp },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = activeRole === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => roleSwitch(item.id)}
                    className={`w-full flex items-center justify-between px-3 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                      active
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 whitespace-nowrap">
                      <Icon className="w-4 h-4 shrink-0" />
                      {item.label}
                    </span>
                    {item.id === 'accountant' && salonMetrics.pendingCount > 0 && (
                      <span
                        className={`font-mono tabular-nums text-xs ${
                          active ? 'text-amber-300' : 'text-amber-700'
                        }`}
                      >
                        {salonMetrics.pendingCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Contextual Navigation per Role */}
          <div className="pt-4 border-t border-slate-100">
            {activeRole === 'employee' && (
              <div>
                <div className="flex items-center justify-between px-2 mb-2">
                  <p className="text-xs font-medium text-slate-500">Staff Members</p>
                  <button
                    type="button"
                    onClick={() => {
                      setAddStaffOpen(true);
                      setMobileMenuOpen(false);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    Add
                  </button>
                </div>

                {employees.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-slate-400">No staff added yet.</p>
                ) : (
                  <div className="space-y-1">
                    {employees.map((emp) => {
                      const selected = currentEmployee?.id === emp.id;
                      return (
                        <button
                          key={emp.id}
                          type="button"
                          onClick={() => {
                            setCurrentEmployeeId(emp.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-md text-left transition-colors cursor-pointer ${
                            selected
                              ? 'bg-slate-100 text-slate-900 font-medium'
                              : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                          }`}
                        >
                          <span
                            className={`w-7 h-7 rounded ${emp.color} text-white text-[11px] font-semibold flex items-center justify-center shrink-0`}
                          >
                            {emp.avatarInitials}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="block text-sm truncate">{emp.name}</span>
                            <span className="block text-[11px] text-slate-500 truncate">
                              {emp.specialty}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeRole === 'accountant' && (
              <div>
                <p className="px-2 text-xs font-medium text-slate-500 mb-2">Accountant Views</p>
                <nav className="space-y-1">
                  {(
                    [
                      {
                        id: 'verification',
                        label: 'Verification Queue',
                        icon: ShieldCheck,
                        count: salonMetrics.pendingCount,
                      },
                      { id: 'payroll', label: 'Payroll Worksheet', icon: FileSpreadsheet },
                      { id: 'reports', label: 'Revenue Reports', icon: BarChart3 },
                      { id: 'audit', label: 'Audit Trail', icon: History, count: auditLogs.length },
                    ] as Array<{
                      id: AccountantTab;
                      label: string;
                      icon: React.ComponentType<{ className?: string }>;
                      count?: number;
                    }>
                  ).map((nav) => {
                    const Icon = nav.icon;
                    const active = accountantTab === nav.id;
                    return (
                      <button
                        key={nav.id}
                        type="button"
                        onClick={() => {
                          setAccountantTab(nav.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center justify-between px-3 py-2 text-sm rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-100 text-slate-900 font-medium'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 whitespace-nowrap">
                          <Icon className="w-4 h-4 shrink-0" />
                          {nav.label}
                        </span>
                        {typeof nav.count === 'number' && nav.count > 0 && (
                          <span className="font-mono tabular-nums text-xs text-slate-500">
                            {nav.count}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </nav>
              </div>
            )}

            {activeRole === 'owner' && (
              <div>
                <p className="px-2 text-xs font-medium text-slate-500 mb-2">Owner Views</p>
                <nav className="space-y-1">
                  {(
                    [
                      { id: 'overview', label: 'Executive Overview', icon: TrendingUp },
                      { id: 'reports', label: 'Revenue Reports', icon: BarChart3 },
                    ] as const
                  ).map((nav) => {
                    const Icon = nav.icon;
                    const active = ownerTab === nav.id;
                    return (
                      <button
                        key={nav.id}
                        type="button"
                        onClick={() => {
                          setOwnerTab(nav.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-md transition-colors cursor-pointer ${
                          active
                            ? 'bg-slate-100 text-slate-900 font-medium'
                            : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        {nav.label}
                      </button>
                    );
                  })}
                </nav>
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Footer */}
        <div className="p-4 border-t border-slate-100 space-y-2">
          <div className="px-2 pb-2 border-b border-slate-100">
            <p className="text-xs font-medium text-slate-900 truncate">
              {user.displayName || user.email}
            </p>
            {user.displayName && user.email && (
              <p className="text-[11px] text-slate-500 truncate">{user.email}</p>
            )}
          </div>

          <p className="text-xs text-slate-500 px-2 pt-1">
            Salon Date:{' '}
            <span className="font-mono tabular-nums text-slate-700">
              {formatShortDate(TODAY_STR)}
            </span>
          </p>

          <button
            type="button"
            onClick={() => {
              setAddStaffOpen(true);
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-700 hover:text-slate-900 rounded transition-colors cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Add Staff Member
          </button>

          {(employees.length > 0 || records.length > 0 || auditLogs.length > 0) && (
            <button
              type="button"
              onClick={() => void handleClearAllData()}
              className="w-full flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-rose-700 rounded transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All Data
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="w-full flex items-center gap-2 px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 rounded transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Context Bar */}
        <header className="h-14 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-500 whitespace-nowrap hidden sm:inline">
                {breadcrumb.section}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-semibold text-slate-900 truncate">{breadcrumb.page}</h1>
            </nav>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {activeRole === 'employee' && employeeMetrics.draftRecords.length > 0 && (
              <button
                type="button"
                onClick={() => void handleSubmitAllDrafts()}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-indigo-700 rounded-md hover:bg-indigo-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Submit Drafts ({employeeMetrics.draftRecords.length})
              </button>
            )}

            {activeRole === 'employee' && employeeMetrics.draftRecords.length === 0 && (
              <button
                type="button"
                onClick={() => setAddStaffOpen(true)}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Add Staff
              </button>
            )}

            {activeRole === 'accountant' && accountantTab !== 'payroll' && (
              <button
                type="button"
                onClick={() => setAccountantTab('payroll')}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Open Payroll
              </button>
            )}

            {activeRole === 'owner' && (
              <button
                type="button"
                onClick={() => setOwnerTab(ownerTab === 'overview' ? 'reports' : 'overview')}
                className="px-3.5 py-1.5 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {ownerTab === 'overview' ? 'Revenue Reports' : 'Executive Overview'}
              </button>
            )}
          </div>
        </header>

        {/* Workspace Viewport */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {loadError && (
            <div className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-2.5 text-sm text-rose-900">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <span>{loadError}</span>
              </div>
              <button
                type="button"
                onClick={() => void loadWorkspace(user)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-rose-800 bg-white border border-rose-300 rounded hover:bg-rose-100 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Retry
              </button>
            </div>
          )}

          {dataLoading && employees.length === 0 && records.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
              <div className="h-5 w-48 bg-slate-100 rounded animate-pulse" />
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
                <div className="h-16 bg-slate-100 rounded animate-pulse" />
                <div className="h-16 bg-slate-100 rounded animate-pulse" />
                <div className="h-16 bg-slate-100 rounded animate-pulse" />
                <div className="h-16 bg-slate-100 rounded animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeRole === 'employee' && (
                <EmployeePortal
                  currentEmployee={currentEmployee}
                  metrics={employeeMetrics}
                  onOpenAddStaff={() => setAddStaffOpen(true)}
                  onAddServiceEntry={(payload) => void handleAddServiceEntry(payload)}
                  onSubmitAllDrafts={() => void handleSubmitAllDrafts()}
                  onSubmitSingleDraft={(id) => void handleSubmitSingleDraft(id)}
                  onDeleteDraft={(id) => void handleDeleteDraft(id)}
                  onResubmitRejected={(id, updates) => void handleResubmitRejected(id, updates)}
                />
              )}

              {activeRole === 'accountant' && (
                <AccountantPortal
                  activeTab={accountantTab}
                  employees={employees}
                  records={records}
                  auditLogs={auditLogs}
                  payrollSummary={payrollSummary}
                  salonMetrics={salonMetrics}
                  reportPeriod={reportPeriod}
                  onReportPeriodChange={setReportPeriod}
                  onApproveRecord={(rec) => void handleApproveRecord(rec)}
                  onApproveMultiple={(ids) => void handleApproveMultiple(ids)}
                  onRejectRecord={(rec, reason) => void handleRejectRecord(rec, reason)}
                  onEditRecord={(rec, updates, reason, approve) =>
                    void handleEditRecord(rec, updates, reason, approve)
                  }
                  onUpdatePayrollField={handleUpdatePayrollField}
                  onTogglePayrollStatus={(id) => void handleTogglePayrollStatus(id)}
                  onOpenAddStaff={() => setAddStaffOpen(true)}
                  onNotify={showToast}
                />
              )}

              {activeRole === 'owner' && (
                <OwnerPortal
                  activeTab={ownerTab}
                  employees={employees}
                  records={records}
                  auditLogs={auditLogs}
                  payrollSummary={payrollSummary}
                  salonMetrics={salonMetrics}
                  reportPeriod={reportPeriod}
                  onReportPeriodChange={setReportPeriod}
                  onJumpToAccountant={(tab) => {
                    setActiveRole('accountant');
                    setAccountantTab(tab);
                  }}
                  onNotify={showToast}
                />
              )}
            </>
          )}
        </main>
      </div>

      <AddStaffModal
        open={addStaffOpen}
        existingCount={employees.length}
        onClose={() => setAddStaffOpen(false)}
        onAdd={(emp) => void handleAddEmployee(emp)}
      />

      <ToastNotification toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
