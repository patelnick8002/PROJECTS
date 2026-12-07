import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCheck,
  Download,
  Edit3,
  FileText,
  Search,
  UserPlus,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AccountantTab,
  AuditLog,
  Employee,
  PayrollSummaryItem,
  RecordStatus,
  ReportPeriod,
  ServiceRecord,
} from '../types';
import { downloadCsv, formatCurrency, formatShortDate } from '../utils/formatters';
import { PayslipModal } from './PayslipModal';
import { ReportsSection } from './ReportsSection';
import { StatusIndicator } from './StatusIndicator';

interface SalonMetrics {
  totalMonthlyRevenue: number;
  pendingRevenue: number;
  pendingCount: number;
  totalServicesCompleted: number;
  totalEstimatedPayroll: number;
  missingTodayEmployees: Employee[];
}

interface AccountantPortalProps {
  activeTab: AccountantTab;
  employees: Employee[];
  records: ServiceRecord[];
  auditLogs: AuditLog[];
  payrollSummary: PayrollSummaryItem[];
  salonMetrics: SalonMetrics;
  reportPeriod: ReportPeriod;
  onReportPeriodChange: (p: ReportPeriod) => void;
  onApproveRecord: (record: ServiceRecord) => void;
  onApproveMultiple: (recordIds: string[]) => void;
  onRejectRecord: (record: ServiceRecord, reason: string) => void;
  onEditRecord: (
    record: ServiceRecord,
    updates: { serviceName: string; quantity: number; totalAmount: number; notes: string },
    reason: string,
    approveImmediately: boolean
  ) => void;
  onUpdatePayrollField: (
    empId: string,
    field: 'bonusAmount' | 'deductions' | 'commissionRate',
    value: number
  ) => void;
  onTogglePayrollStatus: (empId: string) => void;
  onOpenAddStaff: () => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const AccountantPortal: React.FC<AccountantPortalProps> = ({
  activeTab,
  employees,
  records,
  auditLogs,
  payrollSummary,
  salonMetrics,
  reportPeriod,
  onReportPeriodChange,
  onApproveRecord,
  onApproveMultiple,
  onRejectRecord,
  onEditRecord,
  onUpdatePayrollField,
  onTogglePayrollStatus,
  onOpenAddStaff,
  onNotify,
}) => {
  // Verification filters
  const [filterEmployee, setFilterEmployee] = useState<string>('ALL');
  const [filterStatus, setFilterStatus] = useState<'ALL' | RecordStatus>('ALL');
  const [filterDate, setFilterDate] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Edit modal state
  const [editingRecord, setEditingRecord] = useState<ServiceRecord | null>(null);
  const [editServiceName, setEditServiceName] = useState<string>('');
  const [editQty, setEditQty] = useState<number>(1);
  const [editAmount, setEditAmount] = useState<string>('');
  const [editNotes, setEditNotes] = useState<string>('');
  const [editReason, setEditReason] = useState<string>('');
  const [approveAfterEdit, setApproveAfterEdit] = useState<boolean>(true);

  // Reject modal state
  const [rejectingRecord, setRejectingRecord] = useState<ServiceRecord | null>(null);
  const [rejectReason, setRejectReason] = useState<string>('');

  // Payslip modal state
  const [selectedPayslipEmpId, setSelectedPayslipEmpId] = useState<string | null>(null);

  // Audit filter state
  const [auditSearch, setAuditSearch] = useState<string>('');
  const [auditActionFilter, setAuditActionFilter] = useState<string>('ALL');

  const employeeMap = useMemo(() => {
    const map = new Map<string, Employee>();
    employees.forEach((e) => map.set(e.id, e));
    return map;
  }, [employees]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((r) => (filterEmployee === 'ALL' ? true : r.employeeId === filterEmployee))
      .filter((r) => (filterStatus === 'ALL' ? true : r.status === filterStatus))
      .filter((r) => (!filterDate ? true : r.date === filterDate))
      .filter((r) => {
        if (!q) return true;
        const empName = employeeMap.get(r.employeeId)?.name.toLowerCase() || '';
        return (
          r.serviceName.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          empName.includes(q)
        );
      })
      .sort((a, b) => {
        if (a.status === 'Pending Review' && b.status !== 'Pending Review') return -1;
        if (b.status === 'Pending Review' && a.status !== 'Pending Review') return 1;
        return b.date.localeCompare(a.date);
      });
  }, [records, filterEmployee, filterStatus, filterDate, searchQuery, employeeMap]);

  const pendingInFilter = useMemo(
    () => filteredRecords.filter((r) => r.status === 'Pending Review'),
    [filteredRecords]
  );

  const selectedPayslipEmp = useMemo(
    () => payrollSummary.find((p) => p.id === selectedPayslipEmpId) || null,
    [payrollSummary, selectedPayslipEmpId]
  );

  const payrollTotals = useMemo(() => {
    const baseTotal = payrollSummary.reduce((s, p) => s + p.baseSalary, 0);
    const commTotal = payrollSummary.reduce((s, p) => s + p.commissionEarned, 0);
    const bonusTotal = payrollSummary.reduce((s, p) => s + p.bonusAmount, 0);
    const deductTotal = payrollSummary.reduce((s, p) => s + p.deductions, 0);
    const paidCount = payrollSummary.filter((p) => p.payrollStatus === 'Paid').length;
    return { baseTotal, commTotal, bonusTotal, deductTotal, paidCount };
  }, [payrollSummary]);

  const filteredAudits = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((log) => {
      const matchesAction =
        auditActionFilter === 'ALL' ||
        log.action.toLowerCase().includes(auditActionFilter.toLowerCase());
      const matchesSearch =
        !q ||
        log.employeeName.toLowerCase().includes(q) ||
        log.details.toLowerCase().includes(q) ||
        log.action.toLowerCase().includes(q) ||
        log.recordId.toLowerCase().includes(q);
      return matchesAction && matchesSearch;
    });
  }, [auditLogs, auditSearch, auditActionFilter]);

  const openEditModal = (rec: ServiceRecord) => {
    setEditingRecord(rec);
    setEditServiceName(rec.serviceName);
    setEditQty(rec.quantity);
    setEditAmount(String(rec.totalAmount));
    setEditNotes(rec.notes);
    setEditReason('');
    setApproveAfterEdit(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    const numericAmt = Number(editAmount);
    if (Number.isNaN(numericAmt) || numericAmt <= 0) {
      onNotify('Enter a valid amount greater than ₹0.', 'error');
      return;
    }
    if (!editReason.trim()) {
      onNotify('Provide an audit reason for adjusting this record.', 'error');
      return;
    }
    onEditRecord(
      editingRecord,
      {
        serviceName: editServiceName.trim() || editingRecord.serviceName,
        quantity: Math.max(1, editQty),
        totalAmount: Math.round(numericAmt),
        notes: editNotes.trim(),
      },
      editReason.trim(),
      approveAfterEdit
    );
    setEditingRecord(null);
  };

  const openRejectModal = (rec: ServiceRecord) => {
    setRejectingRecord(rec);
    setRejectReason('');
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingRecord) return;
    if (!rejectReason.trim()) {
      onNotify('Enter a reason so the staff member knows what to fix.', 'error');
      return;
    }
    onRejectRecord(rejectingRecord, rejectReason.trim());
    setRejectingRecord(null);
  };

  const handleExportPayrollCsv = () => {
    const headers = [
      'Employee ID',
      'Employee Name',
      'Role',
      'Base Salary (INR)',
      'Approved Revenue (INR)',
      'Commission Rate (%)',
      'Commission Earned (INR)',
      'Bonus (INR)',
      'Deductions (INR)',
      'Net Payable (INR)',
      'Payroll Status',
    ];
    const rows = payrollSummary.map((p) => [
      p.id,
      p.name,
      p.role,
      p.baseSalary,
      p.approvedRevenue,
      p.commissionRate,
      p.commissionEarned,
      p.bonusAmount,
      p.deductions,
      p.netPayable,
      p.payrollStatus,
    ]);
    downloadCsv('atelier-ledger-payroll.csv', headers, rows);
    onNotify('Exported monthly payroll sheet as CSV.');
  };

  const resetFilters = () => {
    setFilterEmployee('ALL');
    setFilterStatus('ALL');
    setFilterDate('');
    setSearchQuery('');
  };

  const hasActiveFilters =
    filterEmployee !== 'ALL' || filterStatus !== 'ALL' || filterDate !== '' || searchQuery !== '';

  return (
    <div className="space-y-6">
      {/* ==================================================================== */}
      {/* TAB 1: VERIFICATION QUEUE */}
      {/* ==================================================================== */}
      {activeTab === 'verification' && (
        <>
          {/* KPI Summary Strip */}
          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-slate-500 font-medium">Approved Monthly Revenue</p>
                <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1">
                  {formatCurrency(salonMetrics.totalMonthlyRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  {salonMetrics.totalServicesCompleted} verified services
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Pending POS Review</p>
                <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-1">
                  {formatCurrency(salonMetrics.pendingRevenue)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {salonMetrics.pendingCount}{' '}
                  {salonMetrics.pendingCount === 1 ? 'submission' : 'submissions'} waiting
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Estimated Monthly Payroll</p>
                <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                  {formatCurrency(salonMetrics.totalEstimatedPayroll)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {payrollTotals.paidCount} of {employees.length} staff marked paid
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Today&apos;s Submission Check</p>
                <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                  {employees.length - salonMetrics.missingTodayEmployees.length} / {employees.length}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {salonMetrics.missingTodayEmployees.length === 0
                    ? 'All staff submitted today'
                    : `${salonMetrics.missingTodayEmployees.length} missing today`}
                </p>
              </div>
            </div>
          </section>

          {/* Missing Submissions Alert */}
          {salonMetrics.missingTodayEmployees.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-start gap-2.5 text-sm text-amber-950">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  <strong className="font-semibold">Missing today&apos;s log:</strong>{' '}
                  {salonMetrics.missingTodayEmployees.map((e) => e.name).join(', ')} ha
                  {salonMetrics.missingTodayEmployees.length === 1 ? 's' : 've'} not submitted any
                  service records for today.
                </span>
              </div>
              <span className="text-xs font-medium text-amber-800 whitespace-nowrap shrink-0">
                Follow up before closing POS
              </span>
            </div>
          )}

          {/* Verification Ledger Table */}
          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="p-5 border-b border-slate-100 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Service Verification Queue
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Cross-check staff entries against reception POS receipts. Every edit or decision is written to the Audit Trail.
                  </p>
                </div>

                {pendingInFilter.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onApproveMultiple(pendingInFilter.map((r) => r.id))}
                    className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
                  >
                    <CheckCheck className="w-4 h-4" />
                    Approve All Pending ({pendingInFilter.length})
                  </button>
                )}
              </div>

              {/* Filter Bar */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative lg:col-span-2">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    placeholder="Search staff, service, or POS notes..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-slate-400"
                  />
                </div>

                <select
                  aria-label="Filter by employee"
                  value={filterEmployee}
                  onChange={(e) => setFilterEmployee(e.target.value)}
                  className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-slate-400"
                >
                  <option value="ALL">All Staff Members</option>
                  {employees.map((e) => (
                    <option key={e.id} value={e.id}>
                      {e.name}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter by status"
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as 'ALL' | RecordStatus)}
                  className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-slate-400"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Pending Review">Pending Review</option>
                  <option value="Approved">Approved</option>
                  <option value="Rejected">Rejected</option>
                  <option value="Draft">Draft</option>
                </select>

                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    aria-label="Filter by date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="flex-1 h-9 px-2.5 text-xs bg-white border border-slate-200 rounded-md text-slate-800 font-mono tabular-nums focus:outline-none focus:border-slate-400"
                  />
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={resetFilters}
                      className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap px-1.5 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Table */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Date</th>
                    <th className="py-3 px-4">Staff</th>
                    <th className="py-3 px-4">Service</th>
                    <th className="py-3 px-4 text-right">Qty</th>
                    <th className="py-3 px-4 text-right">Amount</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Notes</th>
                    <th className="py-3 px-4 text-right">Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredRecords.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 px-4 text-center text-sm text-slate-500">
                        {records.length === 0
                          ? 'No service submissions yet. Entries logged in the Staff Portal will appear here for review.'
                          : 'No service records match your active filters.'}
                      </td>
                    </tr>
                  ) : (
                    filteredRecords.map((rec) => {
                      const emp = employeeMap.get(rec.employeeId);
                      return (
                        <tr
                          key={rec.id}
                          className={`hover:bg-slate-50/80 transition-colors ${
                            rec.status === 'Pending Review' ? 'bg-amber-50/25' : ''
                          }`}
                        >
                          <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                            {formatShortDate(rec.date)}
                          </td>
                          <td className="py-3 px-4 whitespace-nowrap">
                            <div className="font-medium text-slate-900">{emp?.name || 'Unknown'}</div>
                            <div className="text-xs text-slate-500">{emp?.specialty}</div>
                          </td>
                          <td className="py-3 px-4">
                            <div className="font-medium text-slate-900">{rec.serviceName}</div>
                            <div className="text-xs text-slate-500">{rec.category}</div>
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {rec.quantity}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                            {formatCurrency(rec.totalAmount)}
                          </td>
                          <td className="py-3 px-4">
                            <StatusIndicator status={rec.status} />
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-600 max-w-[220px]">
                            <p className="line-clamp-2">{rec.notes}</p>
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {rec.status !== 'Approved' && rec.status !== 'Draft' && (
                                <button
                                  type="button"
                                  onClick={() => onApproveRecord(rec)}
                                  title="Approve entry"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded hover:bg-emerald-100 transition-colors cursor-pointer"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                  Approve
                                </button>
                              )}
                              {rec.status !== 'Draft' && (
                                <button
                                  type="button"
                                  onClick={() => openEditModal(rec)}
                                  title="Adjust figure with audit note"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                  Adjust
                                </button>
                              )}
                              {rec.status === 'Pending Review' && (
                                <button
                                  type="button"
                                  onClick={() => openRejectModal(rec)}
                                  title="Reject entry"
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-white border border-rose-200 rounded hover:bg-rose-50 transition-colors cursor-pointer"
                                >
                                  <XCircle className="w-3.5 h-3.5" />
                                  Reject
                                </button>
                              )}
                              {rec.status === 'Draft' && (
                                <span className="text-xs text-slate-400">Awaiting staff</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ==================================================================== */}
      {/* TAB 2: PAYROLL ENGINE */}
      {/* ==================================================================== */}
      {activeTab === 'payroll' && (
        <>
          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs text-slate-500 font-medium">Fixed Base Salaries</p>
                <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                  {formatCurrency(payrollTotals.baseTotal)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Approved Commissions</p>
                <p className="text-2xl font-semibold text-indigo-700 font-mono tabular-nums mt-1">
                  {formatCurrency(payrollTotals.commTotal)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Bonuses Less Deductions</p>
                <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
                  {formatCurrency(payrollTotals.bonusTotal - payrollTotals.deductTotal)}
                </p>
                <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                  +{formatCurrency(payrollTotals.bonusTotal)} / -{formatCurrency(payrollTotals.deductTotal)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 font-medium">Total Net Payable</p>
                <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1">
                  {formatCurrency(salonMetrics.totalEstimatedPayroll)}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  {payrollTotals.paidCount} of {employees.length} disbursed
                </p>
              </div>
            </div>
          </section>

          <section className="bg-white border border-slate-200 rounded-lg">
            <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Monthly Staff Payroll &amp; Commission Worksheet
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Adjust commission rates, bonuses, or deductions inline. Net payable updates immediately from approved service revenue.
                </p>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-auto">
                <button
                  type="button"
                  onClick={onOpenAddStaff}
                  className="inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Staff
                </button>
                <button
                  type="button"
                  onClick={handleExportPayrollCsv}
                  disabled={payrollSummary.length === 0}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Payroll CSV
                </button>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-3 px-4">Employee</th>
                    <th className="py-3 px-4 text-right">Base Salary</th>
                    <th className="py-3 px-4 text-right">Approved Rev.</th>
                    <th className="py-3 px-4 text-right">Comm. %</th>
                    <th className="py-3 px-4 text-right">Commission</th>
                    <th className="py-3 px-4 text-right">Bonus (₹)</th>
                    <th className="py-3 px-4 text-right">Deductions (₹)</th>
                    <th className="py-3 px-4 text-right">Net Payable</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {payrollSummary.length === 0 ? (
                    <tr>
                      <td colSpan={10} className="py-10 px-4 text-center text-sm text-slate-500">
                        No staff members added yet. Click &ldquo;Add Staff&rdquo; above to configure payroll.
                      </td>
                    </tr>
                  ) : (
                  payrollSummary.map((emp) => (
                    <tr key={emp.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="font-medium text-slate-900">{emp.name}</div>
                        <div className="text-xs text-slate-500">
                          {emp.servicesCount} services · {emp.targetProgress}% target
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(emp.baseSalary)}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-900">
                        <div>{formatCurrency(emp.approvedRevenue)}</div>
                        {emp.pendingRevenue > 0 && (
                          <div className="text-xs text-amber-700">
                            +{formatCurrency(emp.pendingRevenue)} pending
                          </div>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          max={60}
                          aria-label={`Commission rate for ${emp.name}`}
                          value={emp.commissionRate}
                          onChange={(e) =>
                            onUpdatePayrollField(
                              emp.id,
                              'commissionRate',
                              Math.max(0, Math.min(60, Number(e.target.value) || 0))
                            )
                          }
                          className="w-16 h-8 px-2 text-right text-xs font-mono tabular-nums bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums text-indigo-700 font-medium">
                        {formatCurrency(emp.commissionEarned)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          step={250}
                          aria-label={`Bonus amount for ${emp.name}`}
                          value={emp.bonusAmount}
                          onChange={(e) =>
                            onUpdatePayrollField(
                              emp.id,
                              'bonusAmount',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="w-24 h-8 px-2 text-right text-xs font-mono tabular-nums bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <input
                          type="number"
                          min={0}
                          step={100}
                          aria-label={`Deductions for ${emp.name}`}
                          value={emp.deductions}
                          onChange={(e) =>
                            onUpdatePayrollField(
                              emp.id,
                              'deductions',
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                          className="w-24 h-8 px-2 text-right text-xs font-mono tabular-nums bg-white border border-slate-200 rounded focus:outline-none focus:border-slate-900"
                        />
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatCurrency(emp.netPayable)}
                      </td>
                      <td className="py-3.5 px-4">
                        <StatusIndicator status={emp.payrollStatus} />
                      </td>
                      <td className="py-3.5 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setSelectedPayslipEmpId(emp.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <FileText className="w-3.5 h-3.5" />
                            Payslip
                          </button>
                          <button
                            type="button"
                            onClick={() => onTogglePayrollStatus(emp.id)}
                            className={`px-2.5 py-1.5 text-xs font-medium rounded border transition-colors cursor-pointer ${
                              emp.payrollStatus === 'Paid'
                                ? 'text-slate-600 bg-white border-slate-200 hover:bg-slate-100'
                                : 'text-white bg-slate-900 border-slate-900 hover:bg-slate-800'
                            }`}
                          >
                            {emp.payrollStatus === 'Paid' ? 'Undo' : 'Mark Paid'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {/* ==================================================================== */}
      {/* TAB 3: REPORTS */}
      {/* ==================================================================== */}
      {activeTab === 'reports' && (
        <ReportsSection
          employees={employees}
          records={records}
          period={reportPeriod}
          onPeriodChange={onReportPeriodChange}
          onExportSuccess={(msg) => onNotify(msg, 'success')}
        />
      )}

      {/* ==================================================================== */}
      {/* TAB 4: AUDIT TRAIL */}
      {/* ==================================================================== */}
      {activeTab === 'audit' && (
        <section className="bg-white border border-slate-200 rounded-lg">
          <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Verification &amp; Payroll Audit Trail
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Immutable chronological log of approvals, amount adjustments, rejections, and salary payouts.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Search audit log..."
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  className="h-9 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 w-48 focus:outline-none focus:border-slate-400"
                />
              </div>

              <select
                aria-label="Filter audit actions"
                value={auditActionFilter}
                onChange={(e) => setAuditActionFilter(e.target.value)}
                className="h-9 px-3 text-xs bg-white border border-slate-200 rounded-md text-slate-800 focus:outline-none focus:border-slate-400"
              >
                <option value="ALL">All Actions</option>
                <option value="Approved">Approvals</option>
                <option value="Adjusted">Adjustments</option>
                <option value="Rejected">Rejections</option>
                <option value="Payroll">Payroll Updates</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Timestamp</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4">Actor</th>
                  <th className="py-3 px-4">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredAudits.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-4 text-center text-sm text-slate-500">
                      {auditLogs.length === 0
                        ? 'No audit activity recorded yet.'
                        : 'No audit entries match your search.'}
                    </td>
                  </tr>
                ) : (
                  filteredAudits.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`text-xs font-medium ${
                            log.action.includes('Rejected')
                              ? 'text-rose-700'
                              : log.action.includes('Adjusted')
                                ? 'text-amber-700'
                                : 'text-emerald-700'
                          }`}
                        >
                          {log.action}
                        </span>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {log.employeeName}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {log.actor}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-700">
                        {log.details}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ==================================================================== */}
      {/* EDIT / ADJUST MODAL */}
      {/* ==================================================================== */}
      {editingRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full p-5">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 id="edit-modal-title" className="text-base font-semibold text-slate-900">
                  Adjust Service Record
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {employeeMap.get(editingRecord.employeeId)?.name} ·{' '}
                  {formatShortDate(editingRecord.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Service Name
                </label>
                <input
                  type="text"
                  value={editServiceName}
                  onChange={(e) => setEditServiceName(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editQty}
                    onChange={(e) =>
                      setEditQty(Math.max(1, parseInt(e.target.value || '1', 10) || 1))
                    }
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Verified Amount (₹)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={editAmount}
                    onChange={(e) => setEditAmount(e.target.value)}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Record Notes
                </label>
                <input
                  type="text"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Audit Reason for Adjustment (Required)
                </label>
                <input
                  type="text"
                  required
                  placeholder="Enter reason for adjustment"
                  value={editReason}
                  onChange={(e) => setEditReason(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={approveAfterEdit}
                  onChange={(e) => setApproveAfterEdit(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-slate-900"
                />
                Mark record as Approved immediately after saving
              </label>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Save Adjustment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* REJECT MODAL */}
      {/* ==================================================================== */}
      {rejectingRecord && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full p-5">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 id="reject-modal-title" className="text-base font-semibold text-slate-900">
                  Reject Submission
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {employeeMap.get(rejectingRecord.employeeId)?.name} · {rejectingRecord.serviceName}{' '}
                  ({formatCurrency(rejectingRecord.totalAmount)})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRejectingRecord(null)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reason for Rejection (Shown to Employee)
                </label>
                <textarea
                  rows={3}
                  required
                  placeholder="Enter reason for rejection"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full p-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRejectingRecord(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-rose-700 rounded-md hover:bg-rose-800 cursor-pointer"
                >
                  Confirm Rejection
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* PAYSLIP MODAL */}
      {/* ==================================================================== */}
      <PayslipModal
        employee={selectedPayslipEmp}
        onClose={() => setSelectedPayslipEmpId(null)}
        onTogglePayrollStatus={onTogglePayrollStatus}
      />
    </div>
  );
};
