import React, { useMemo, useState } from 'react';
import { AlertTriangle, ArrowUpRight } from 'lucide-react';
import { getRelativeDate } from '../data/seedData';
import type {
  AuditLog,
  Employee,
  OwnerTab,
  PayrollSummaryItem,
  ReportPeriod,
  ServiceRecord,
} from '../types';
import { formatCurrency, formatShortDate } from '../utils/formatters';
import { ReportsSection } from './ReportsSection';

interface SalonMetrics {
  totalMonthlyRevenue: number;
  pendingRevenue: number;
  pendingCount: number;
  totalServicesCompleted: number;
  totalEstimatedPayroll: number;
  missingTodayEmployees: Employee[];
}

interface OwnerPortalProps {
  activeTab: OwnerTab;
  employees: Employee[];
  records: ServiceRecord[];
  auditLogs: AuditLog[];
  payrollSummary: PayrollSummaryItem[];
  salonMetrics: SalonMetrics;
  reportPeriod: ReportPeriod;
  onReportPeriodChange: (p: ReportPeriod) => void;
  onJumpToAccountant: (tab: 'verification' | 'payroll' | 'audit') => void;
  onNotify: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const OwnerPortal: React.FC<OwnerPortalProps> = ({
  activeTab,
  employees,
  records,
  auditLogs,
  payrollSummary,
  salonMetrics,
  reportPeriod,
  onReportPeriodChange,
  onJumpToAccountant,
  onNotify,
}) => {
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);

  const rankedStaff = useMemo(
    () => [...payrollSummary].sort((a, b) => b.approvedRevenue - a.approvedRevenue),
    [payrollSummary]
  );

  const dailySeries = useMemo(() => {
    const days: Array<{ date: string; label: string; approved: number; pending: number }> = [];
    for (let i = 13; i >= 0; i--) {
      const dateStr = getRelativeDate(i);
      const dayRecs = records.filter((r) => r.date === dateStr);
      const approved = dayRecs
        .filter((r) => r.status === 'Approved')
        .reduce((s, r) => s + r.totalAmount, 0);
      const pending = dayRecs
        .filter((r) => r.status === 'Pending Review')
        .reduce((s, r) => s + r.totalAmount, 0);
      days.push({
        date: dateStr,
        label: formatShortDate(dateStr),
        approved,
        pending,
      });
    }
    return days;
  }, [records]);

  const maxDayValue = useMemo(
    () => Math.max(10000, ...dailySeries.map((d) => d.approved + d.pending)),
    [dailySeries]
  );

  const netOperatingSurplus = salonMetrics.totalMonthlyRevenue - salonMetrics.totalEstimatedPayroll;
  const payrollRatio =
    salonMetrics.totalMonthlyRevenue > 0
      ? Math.round((salonMetrics.totalEstimatedPayroll / salonMetrics.totalMonthlyRevenue) * 100)
      : 0;

  if (activeTab === 'reports') {
    return (
      <ReportsSection
        employees={employees}
        records={records}
        period={reportPeriod}
        onPeriodChange={onReportPeriodChange}
        onExportSuccess={(msg) => onNotify(msg, 'success')}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Executive KPI Row */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-slate-500 font-medium">Approved Monthly Revenue</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(salonMetrics.totalMonthlyRevenue)}
            </p>
            <p className="text-xs text-emerald-700 mt-1 font-mono tabular-nums">
              +{formatCurrency(salonMetrics.pendingRevenue)} in pending queue
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Estimated Monthly Payroll</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(salonMetrics.totalEstimatedPayroll)}
            </p>
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              {payrollRatio}% of approved revenue
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Net After Payroll</p>
            <p
              className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
                netOperatingSurplus >= 0 ? 'text-emerald-700' : 'text-rose-700'
              }`}
            >
              {formatCurrency(netOperatingSurplus)}
            </p>
            <p className="text-xs text-slate-500 mt-1">Before rent &amp; consumables</p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Verified Services</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {salonMetrics.totalServicesCompleted}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {employees.length - salonMetrics.missingTodayEmployees.length}/{employees.length} staff
              logged today
            </p>
          </div>
        </div>
      </section>

      {/* 14-Day Revenue Trend Chart */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-base font-semibold text-slate-900">14-Day Service Revenue Trend</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Daily approved revenue (solid slate) and pending submissions awaiting review (amber).
            </p>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-900 inline-block" />
              Approved
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
              Pending
            </span>
          </div>
        </div>

        <div className="mt-5">
          <div className="grid grid-cols-14 gap-1.5 sm:gap-2 items-end h-44 pt-6">
            {dailySeries.map((day) => {
              const total = day.approved + day.pending;
              const approvedPct = Math.round((day.approved / maxDayValue) * 100);
              const pendingPct = Math.round((day.pending / maxDayValue) * 100);
              const isHovered = hoveredDay === day.date;

              return (
                <div
                  key={day.date}
                  onMouseEnter={() => setHoveredDay(day.date)}
                  onMouseLeave={() => setHoveredDay(null)}
                  className="relative flex flex-col items-center justify-end h-full group"
                >
                  {isHovered && total > 0 && (
                    <div className="absolute -top-7 left-1/2 -translate-x-1/2 z-10 px-2 py-1 rounded bg-slate-900 text-white text-[11px] font-mono tabular-nums whitespace-nowrap shadow-md pointer-events-none">
                      {day.label}: {formatCurrency(total)}
                    </div>
                  )}

                  <div className="w-full max-w-[28px] flex flex-col justify-end h-full bg-slate-50 rounded-xs overflow-hidden">
                    {day.pending > 0 && (
                      <div
                        className="w-full bg-amber-400 transition-all duration-200"
                        style={{ height: `${Math.max(4, pendingPct)}%` }}
                      />
                    )}
                    {day.approved > 0 && (
                      <div
                        className="w-full bg-slate-900 group-hover:bg-indigo-700 transition-colors duration-200"
                        style={{ height: `${Math.max(4, approvedPct)}%` }}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-14 gap-1.5 sm:gap-2 mt-2 border-t border-slate-100 pt-2">
            {dailySeries.map((day, idx) => (
              <div
                key={day.date}
                className="text-[10px] font-mono tabular-nums text-slate-500 text-center truncate"
              >
                {idx % 2 === 0 || idx === dailySeries.length - 1 ? day.label : ''}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Staff Leaderboard */}
      <section className="bg-white border border-slate-200 rounded-lg">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900">
              Staff Performance &amp; Target Attainment
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Ranked by verified monthly service revenue and average ticket size.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onJumpToAccountant('payroll')}
            className="inline-flex items-center gap-1 text-xs font-medium text-indigo-700 hover:text-indigo-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Payroll
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                <th className="py-3 px-4">Stylist / Specialist</th>
                <th className="py-3 px-4 text-right">Approved Rev.</th>
                <th className="py-3 px-4 text-right">Services</th>
                <th className="py-3 px-4 text-right">Avg. Ticket</th>
                <th className="py-3 px-4 w-48">Target Progress</th>
                <th className="py-3 px-4 text-right">Est. Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {rankedStaff.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-10 px-4 text-center text-sm text-slate-500">
                    No staff members added yet. Add staff from the sidebar to see performance metrics.
                  </td>
                </tr>
              ) : (
              rankedStaff.map((emp) => {
                const avgTicket =
                  emp.servicesCount > 0 ? Math.round(emp.approvedRevenue / emp.servicesCount) : 0;
                return (
                  <tr key={emp.id} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-8 h-8 rounded-md ${emp.color} text-white flex items-center justify-center text-xs font-semibold shrink-0`}
                        >
                          {emp.avatarInitials}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900">{emp.name}</div>
                          <div className="text-xs text-slate-500">{emp.role}</div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(emp.approvedRevenue)}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {emp.servicesCount}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrency(avgTicket)}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-mono tabular-nums text-slate-700 font-medium">
                          {emp.targetProgress}%
                        </span>
                        <span className="font-mono tabular-nums text-slate-400">
                          {formatCurrency(emp.monthlyTarget)}
                        </span>
                      </div>
                      <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-slate-900 rounded-full"
                          style={{ width: `${emp.targetProgress}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatCurrency(emp.netPayable)}
                    </td>
                  </tr>
                );
              })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Bottom Split: Operational Attention + Recent Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Operational Exceptions */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">Operational Attention</h3>
            <button
              type="button"
              onClick={() => onJumpToAccountant('verification')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
            >
              Review Queue
            </button>
          </div>

          <div className="mt-4 space-y-3 text-sm">
            <div className="flex items-start justify-between gap-3 py-2 border-b border-slate-100">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">Pending POS Verifications</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {salonMetrics.pendingCount} entries worth{' '}
                    <span className="font-mono tabular-nums">
                      {formatCurrency(salonMetrics.pendingRevenue)}
                    </span>{' '}
                    awaiting Accountant sign-off.
                  </p>
                </div>
              </div>
              <span className="font-mono tabular-nums text-xs font-semibold text-amber-700 shrink-0">
                {salonMetrics.pendingCount} open
              </span>
            </div>

            <div className="flex items-start justify-between gap-3 py-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                <div>
                  <p className="font-medium text-slate-900">Missing Today&apos;s Submissions</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {salonMetrics.missingTodayEmployees.length === 0
                      ? 'All team members have logged services today.'
                      : salonMetrics.missingTodayEmployees.map((e) => e.name).join(', ')}
                  </p>
                </div>
              </div>
              <span className="font-mono tabular-nums text-xs font-semibold text-slate-700 shrink-0">
                {salonMetrics.missingTodayEmployees.length} staff
              </span>
            </div>
          </div>
        </section>

        {/* Recent Audit Entries */}
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-2 pb-4 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">Recent Accountant Activity</h3>
            <button
              type="button"
              onClick={() => onJumpToAccountant('audit')}
              className="text-xs font-medium text-indigo-700 hover:text-indigo-900 cursor-pointer"
            >
              Full Audit Log
            </button>
          </div>

          <div className="mt-3 divide-y divide-slate-100">
            {auditLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No verification or payroll actions recorded yet.
              </p>
            ) : (
              auditLogs.slice(0, 4).map((log) => (
                <div key={log.id} className="py-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-900">
                      {log.action} · {log.employeeName}
                    </span>
                    <span className="font-mono tabular-nums text-slate-400 shrink-0">
                      {log.timestamp}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5 line-clamp-1">{log.details}</p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
