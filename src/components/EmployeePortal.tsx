import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Plus,
  RotateCcw,
  Search,
  Send,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { TODAY_STR } from '../data/seedData';
import type {
  Employee,
  RecordStatus,
  ServiceCategory,
  ServiceRecord,
} from '../types';
import { formatCurrency, formatShortDate } from '../utils/formatters';
import { StatusIndicator } from './StatusIndicator';

interface EmployeeMetrics {
  empRecords: ServiceRecord[];
  dailyRevenue: number;
  weeklyRevenue: number;
  monthlyRevenue: number;
  approvedMonthlyRevenue: number;
  commissionEarned: number;
  draftRecords: ServiceRecord[];
}

interface EmployeePortalProps {
  currentEmployee: Employee | null;
  metrics: EmployeeMetrics;
  onOpenAddStaff: () => void;
  onAddServiceEntry: (payload: {
    date: string;
    serviceName: string;
    category: ServiceCategory;
    quantity: number;
    totalAmount: number;
    notes: string;
    submitImmediately: boolean;
  }) => void;
  onSubmitAllDrafts: () => void;
  onSubmitSingleDraft: (recordId: string) => void;
  onDeleteDraft: (recordId: string) => void;
  onResubmitRejected: (
    recordId: string,
    updates: { serviceName: string; quantity: number; totalAmount: number; notes: string }
  ) => void;
}

const CATEGORIES: ServiceCategory[] = ['General', 'Hair', 'Skin', 'Spa', 'Nails', 'Makeup'];
const STATUS_FILTERS: Array<'ALL' | RecordStatus> = [
  'ALL',
  'Draft',
  'Pending Review',
  'Approved',
  'Rejected',
];

export const EmployeePortal: React.FC<EmployeePortalProps> = ({
  currentEmployee,
  metrics,
  onOpenAddStaff,
  onAddServiceEntry,
  onSubmitAllDrafts,
  onSubmitSingleDraft,
  onDeleteDraft,
  onResubmitRejected,
}) => {
  const [serviceDate, setServiceDate] = useState<string>(TODAY_STR);
  const [serviceName, setServiceName] = useState<string>('');
  const [category, setCategory] = useState<ServiceCategory>('General');
  const [quantity, setQuantity] = useState<number>(1);
  const [priceInput, setPriceInput] = useState<string>('');
  const [serviceNotes, setServiceNotes] = useState<string>('');
  const [formError, setFormError] = useState<string>('');

  const [historyFilter, setHistoryFilter] = useState<'ALL' | RecordStatus>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  const [resubmitTarget, setResubmitTarget] = useState<ServiceRecord | null>(null);
  const [resubmitServiceName, setResubmitServiceName] = useState<string>('');
  const [resubmitQty, setResubmitQty] = useState<number>(1);
  const [resubmitAmount, setResubmitAmount] = useState<string>('');
  const [resubmitNotes, setResubmitNotes] = useState<string>('');

  const rejectedCount = useMemo(
    () => metrics.empRecords.filter((r) => r.status === 'Rejected').length,
    [metrics.empRecords]
  );

  const filteredHistory = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return metrics.empRecords
      .filter((r) => (historyFilter === 'ALL' ? true : r.status === historyFilter))
      .filter((r) => {
        if (!q) return true;
        return (
          r.serviceName.toLowerCase().includes(q) ||
          r.category.toLowerCase().includes(q) ||
          r.notes.toLowerCase().includes(q) ||
          r.date.includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [metrics.empRecords, historyFilter, searchQuery]);

  const draftTotal = useMemo(
    () => metrics.draftRecords.reduce((sum, d) => sum + d.totalAmount, 0),
    [metrics.draftRecords]
  );

  if (!currentEmployee) {
    return (
      <section className="bg-white border border-slate-200 rounded-lg p-10 text-center max-w-lg mx-auto my-8">
        <div className="w-11 h-11 rounded-lg bg-slate-100 text-slate-700 flex items-center justify-center mx-auto">
          <UserPlus className="w-5 h-5" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900 mt-4">No staff members yet</h2>
        <p className="text-sm text-slate-500 mt-1.5">
          Add your first staff member to start logging daily services, tracking commissions, and generating payroll.
        </p>
        <button
          type="button"
          onClick={onOpenAddStaff}
          className="mt-5 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Add Staff Member
        </button>
      </section>
    );
  }

  const hasTarget = currentEmployee.monthlyTarget > 0;
  const targetProgress = hasTarget
    ? Math.min(
        100,
        Math.round((metrics.approvedMonthlyRevenue / currentEmployee.monthlyTarget) * 100)
      )
    : 0;

  const handleQtyChange = (raw: string) => {
    const validQty = Math.max(1, parseInt(raw || '1', 10) || 1);
    setQuantity(validQty);
  };

  const submitForm = (submitImmediately: boolean) => {
    const trimmed = serviceName.trim();
    if (!trimmed) {
      setFormError('Enter the service name.');
      return;
    }
    const cleanedPrice = priceInput.replace(/,/g, '').trim();
    const numericAmount = Number(cleanedPrice);
    if (!cleanedPrice || Number.isNaN(numericAmount) || numericAmount <= 0) {
      setFormError('Enter a valid price amount greater than 0.');
      return;
    }

    setFormError('');
    onAddServiceEntry({
      date: serviceDate,
      serviceName: trimmed,
      category,
      quantity,
      totalAmount: Math.round(numericAmount),
      notes: serviceNotes.trim(),
      submitImmediately,
    });

    setServiceName('');
    setQuantity(1);
    setPriceInput('');
    setServiceNotes('');
  };

  const openResubmitModal = (record: ServiceRecord) => {
    setResubmitTarget(record);
    setResubmitServiceName(record.serviceName);
    setResubmitQty(record.quantity);
    setResubmitAmount(String(record.totalAmount));
    setResubmitNotes('');
  };

  const handleConfirmResubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resubmitTarget) return;
    const numericAmt = Number(resubmitAmount.replace(/,/g, '').trim());
    if (Number.isNaN(numericAmt) || numericAmt <= 0) return;

    onResubmitRejected(resubmitTarget.id, {
      serviceName: resubmitServiceName.trim() || resubmitTarget.serviceName,
      quantity: Math.max(1, resubmitQty),
      totalAmount: Math.round(numericAmt),
      notes: resubmitNotes.trim() || 'Corrected and resubmitted',
    });
    setResubmitTarget(null);
  };

  return (
    <div className="space-y-6">
      {/* Staff Profile Summary & Target Bar */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-5 border-b border-slate-100">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-11 h-11 rounded-lg ${currentEmployee.color} text-white flex items-center justify-center text-sm font-semibold shrink-0`}
            >
              {currentEmployee.avatarInitials}
            </div>
            <div>
              <h2 className="text-lg font-semibold text-slate-900 leading-tight">
                {currentEmployee.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {currentEmployee.role}
                <span className="mx-1.5" aria-hidden="true">·</span>
                {currentEmployee.specialty}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-slate-700 font-medium">
                  {currentEmployee.commissionRate}% commission
                </span>
              </p>
            </div>
          </div>

          {hasTarget && (
            <div className="w-full md:w-72">
              <div className="flex items-center justify-between text-xs mb-1.5">
                <span className="text-slate-600 font-medium">Monthly Revenue Target</span>
                <span className="font-mono tabular-nums text-slate-900 font-semibold">
                  {formatCurrency(metrics.approvedMonthlyRevenue)} /{' '}
                  {formatCurrency(currentEmployee.monthlyTarget)} ({targetProgress}%)
                </span>
              </div>
              <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-slate-900 rounded-full transition-all duration-300"
                  style={{ width: `${targetProgress}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {/* 4-Column Metric Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-5">
          <div>
            <p className="text-xs text-slate-500 font-medium">Today&apos;s Logged Value</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(metrics.dailyRevenue)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Excludes rejected entries</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Last 7 Days</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(metrics.weeklyRevenue)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Rolling weekly service total</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Approved This Month</p>
            <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1">
              {formatCurrency(metrics.approvedMonthlyRevenue)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Total logged: <span className="font-mono tabular-nums">{formatCurrency(metrics.monthlyRevenue)}</span>
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Est. Commission Earned</p>
            <p className="text-2xl font-semibold text-indigo-700 font-mono tabular-nums mt-1">
              {formatCurrency(metrics.commissionEarned)}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Base salary: <span className="font-mono tabular-nums">{formatCurrency(currentEmployee.baseSalary)}</span>
            </p>
          </div>
        </div>
      </section>

      {/* Rejected Entry Attention Banner */}
      {rejectedCount > 0 && (
        <div className="bg-rose-50 border border-rose-200 rounded-lg px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-2.5 text-sm text-rose-900">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>
              You have{' '}
              <strong className="font-semibold">
                {rejectedCount} rejected {rejectedCount === 1 ? 'entry' : 'entries'}
              </strong>{' '}
              flagged by the Accountant. Review the note below and resubmit a corrected figure.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setHistoryFilter('Rejected')}
            className="text-xs font-medium text-rose-800 underline underline-offset-2 hover:text-rose-950 whitespace-nowrap shrink-0 self-start sm:self-center cursor-pointer"
          >
            View rejected
          </button>
        </div>
      )}

      {/* Service Entry Form + Daily Drafts Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Log Daily Service Form — Manual Service Name & Price Inputs */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">Log Daily Service</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Type the service name and price manually to save as a draft or submit directly for verification.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitForm(false);
            }}
            className="mt-4 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="service-date"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Service Date
                </label>
                <input
                  id="service-date"
                  type="date"
                  value={serviceDate}
                  max={TODAY_STR}
                  onChange={(e) => setServiceDate(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="service-category"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Category
                </label>
                <select
                  id="service-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ServiceCategory)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="service-name"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Service Name
              </label>
              <input
                id="service-name"
                type="text"
                placeholder="Enter service performed"
                value={serviceName}
                onChange={(e) => {
                  setServiceName(e.target.value);
                  setFormError('');
                }}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="service-price"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Price / Total Amount (₹)
                </label>
                <input
                  id="service-price"
                  type="text"
                  inputMode="decimal"
                  placeholder="Enter price"
                  value={priceInput}
                  onChange={(e) => {
                    setPriceInput(e.target.value.replace(/[^0-9.,]/g, ''));
                    setFormError('');
                  }}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono tabular-nums placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>

              <div>
                <label
                  htmlFor="service-qty"
                  className="block text-xs font-medium text-slate-700 mb-1.5"
                >
                  Quantity
                </label>
                <input
                  id="service-qty"
                  type="number"
                  min={1}
                  max={99}
                  value={quantity}
                  onChange={(e) => handleQtyChange(e.target.value)}
                  className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="service-notes"
                className="block text-xs font-medium text-slate-700 mb-1.5"
              >
                Notes (Optional)
              </label>
              <input
                id="service-notes"
                type="text"
                placeholder="Add POS receipt number or remarks"
                value={serviceNotes}
                onChange={(e) => setServiceNotes(e.target.value)}
                className="w-full h-10 px-3 text-sm bg-white border border-slate-300 rounded-md text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/15 focus:border-slate-900"
              />
            </div>

            {formError && (
              <p className="text-xs font-medium text-rose-700" role="alert">
                {formError}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Save as Draft
              </button>
              <button
                type="button"
                onClick={() => submitForm(true)}
                className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Submit for Review
              </button>
            </div>
          </form>
        </section>

        {/* Daily Drafts Queue */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Daily Drafts Queue</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Unsubmitted services ready for end-of-day handoff.
              </p>
            </div>
            <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
              {formatCurrency(draftTotal)}
            </span>
          </div>

          {metrics.draftRecords.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-slate-700">No pending drafts</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs mx-auto">
                Add services using the form on the left to stage them before sending to the Accountant.
              </p>
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                {metrics.draftRecords.map((draft) => (
                  <div
                    key={draft.id}
                    className="p-3 flex items-start justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {draft.serviceName}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {formatShortDate(draft.date)}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        {draft.category}
                        <span className="mx-1.5" aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{draft.quantity}x</span>
                      </p>
                      {draft.notes && (
                        <p className="text-xs text-slate-500 mt-1 line-clamp-1">{draft.notes}</p>
                      )}
                    </div>

                    <div className="flex flex-col items-end gap-2 shrink-0">
                      <span className="font-mono tabular-nums text-sm font-semibold text-slate-900">
                        {formatCurrency(draft.totalAmount)}
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onSubmitSingleDraft(draft.id)}
                          className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
                        >
                          Submit
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteDraft(draft.id)}
                          aria-label={`Remove draft ${draft.serviceName}`}
                          className="text-slate-400 hover:text-rose-600 p-0.5 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <button
                type="button"
                onClick={onSubmitAllDrafts}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-indigo-700 rounded-md hover:bg-indigo-800 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Submit All Drafts ({metrics.draftRecords.length})
              </button>
            </div>
          )}
        </section>
      </div>

      {/* Submission History Table */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900">Service Submission History</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Track Accountant verification status and commission eligibility across your logged services.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Search service or notes..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 pl-9 pr-3 text-xs bg-white border border-slate-200 rounded-md text-slate-900 placeholder:text-slate-400 w-full sm:w-52 focus:outline-none focus:border-slate-400"
              />
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
              {STATUS_FILTERS.map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setHistoryFilter(status)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    historyFilter === status
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status === 'ALL' ? 'All' : status}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4">Service</th>
                <th className="py-3 px-4 text-right">Qty</th>
                <th className="py-3 px-4 text-right">Amount</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4">Notes</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-4 text-center text-sm text-slate-500">
                    {metrics.empRecords.length === 0
                      ? 'No services logged yet. Use the form above to record your first service.'
                      : 'No service records match the current filter.'}
                  </td>
                </tr>
              ) : (
                filteredHistory.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                      {formatShortDate(rec.date)}
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-medium text-slate-900">{rec.serviceName}</div>
                      <div className="text-xs text-slate-500">{rec.category}</div>
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {rec.quantity}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(rec.totalAmount)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusIndicator status={rec.status} />
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 max-w-xs">
                      <p className={rec.status === 'Rejected' ? 'text-rose-700 font-medium' : ''}>
                        {rec.notes || '—'}
                      </p>
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {rec.status === 'Draft' && (
                        <div className="inline-flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onSubmitSingleDraft(rec.id)}
                            className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
                          >
                            Submit
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteDraft(rec.id)}
                            className="text-xs font-medium text-slate-500 hover:text-rose-700 cursor-pointer"
                          >
                            Delete
                          </button>
                        </div>
                      )}
                      {rec.status === 'Rejected' && (
                        <button
                          type="button"
                          onClick={() => openResubmitModal(rec)}
                          className="inline-flex items-center gap-1 text-xs font-medium text-rose-700 hover:text-rose-900 cursor-pointer"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          Fix &amp; Resubmit
                        </button>
                      )}
                      {(rec.status === 'Approved' || rec.status === 'Pending Review') && (
                        <span className="text-xs text-slate-400">
                          {rec.submittedAt ? rec.submittedAt.split(' ')[1] : 'Logged'}
                        </span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Resubmit Rejected Record Modal */}
      {resubmitTarget && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="resubmit-modal-title"
        >
          <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full p-5">
            <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
              <div>
                <h3 id="resubmit-modal-title" className="text-base font-semibold text-slate-900">
                  Correct &amp; Resubmit Service
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatShortDate(resubmitTarget.date)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setResubmitTarget(null)}
                aria-label="Close modal"
                className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-4 p-3 rounded-md bg-rose-50 border border-rose-200 text-xs text-rose-800">
              <span className="font-semibold">Accountant Feedback:</span> {resubmitTarget.notes}
            </div>

            <form onSubmit={handleConfirmResubmit} className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Service Name
                </label>
                <input
                  type="text"
                  value={resubmitServiceName}
                  onChange={(e) => setResubmitServiceName(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Corrected Quantity
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={resubmitQty}
                    onChange={(e) =>
                      setResubmitQty(Math.max(1, parseInt(e.target.value || '1', 10) || 1))
                    }
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Corrected Price (₹)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={resubmitAmount}
                    onChange={(e) => setResubmitAmount(e.target.value.replace(/[^0-9.,]/g, ''))}
                    className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:border-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Explanation Note
                </label>
                <input
                  type="text"
                  placeholder="Enter correction details"
                  value={resubmitNotes}
                  onChange={(e) => setResubmitNotes(e.target.value)}
                  className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setResubmitTarget(null)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
                >
                  Resubmit for Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
