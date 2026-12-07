import React, { useMemo } from 'react';
import { Download } from 'lucide-react';
import type { Employee, ReportPeriod, ServiceCategory, ServiceRecord } from '../types';
import { downloadCsv, formatCurrency, isRecordInPeriod } from '../utils/formatters';

interface ReportsSectionProps {
  employees: Employee[];
  records: ServiceRecord[];
  period: ReportPeriod;
  onPeriodChange: (period: ReportPeriod) => void;
  onExportSuccess: (message: string) => void;
}

const PERIOD_LABELS: Record<ReportPeriod, string> = {
  today: 'Today',
  week: 'Last 7 Days',
  month: 'This Month',
};

export const ReportsSection: React.FC<ReportsSectionProps> = ({
  employees,
  records,
  period,
  onPeriodChange,
  onExportSuccess,
}) => {
  const periodRecords = useMemo(
    () => records.filter((r) => isRecordInPeriod(r.date, period)),
    [records, period]
  );

  const summary = useMemo(() => {
    const approved = periodRecords.filter((r) => r.status === 'Approved');
    const pending = periodRecords.filter((r) => r.status === 'Pending Review');
    const approvedRevenue = approved.reduce((sum, r) => sum + r.totalAmount, 0);
    const pendingRevenue = pending.reduce((sum, r) => sum + r.totalAmount, 0);
    const totalServices = approved.reduce((sum, r) => sum + r.quantity, 0);
    const avgTicket = totalServices > 0 ? Math.round(approvedRevenue / totalServices) : 0;

    return {
      approvedRevenue,
      pendingRevenue,
      totalServices,
      avgTicket,
    };
  }, [periodRecords]);

  const staffBreakdown = useMemo(() => {
    return employees
      .map((emp) => {
        const empRecs = periodRecords.filter((r) => r.employeeId === emp.id);
        const approvedRecs = empRecs.filter((r) => r.status === 'Approved');
        const pendingRecs = empRecs.filter((r) => r.status === 'Pending Review');
        const approvedRev = approvedRecs.reduce((s, r) => s + r.totalAmount, 0);
        const pendingRev = pendingRecs.reduce((s, r) => s + r.totalAmount, 0);
        const qty = approvedRecs.reduce((s, r) => s + r.quantity, 0);
        const commission = Math.round((approvedRev * emp.commissionRate) / 100);
        const share =
          summary.approvedRevenue > 0
            ? Math.round((approvedRev / summary.approvedRevenue) * 100)
            : 0;

        return {
          emp,
          approvedRev,
          pendingRev,
          qty,
          commission,
          share,
        };
      })
      .sort((a, b) => b.approvedRev - a.approvedRev);
  }, [employees, periodRecords, summary.approvedRevenue]);

  const categoryBreakdown = useMemo(() => {
    const map = new Map<ServiceCategory, { revenue: number; count: number }>();
    periodRecords
      .filter((r) => r.status === 'Approved')
      .forEach((r) => {
        const existing = map.get(r.category) || { revenue: 0, count: 0 };
        map.set(r.category, {
          revenue: existing.revenue + r.totalAmount,
          count: existing.count + r.quantity,
        });
      });

    return Array.from(map.entries())
      .map(([category, stats]) => ({
        category,
        revenue: stats.revenue,
        count: stats.count,
        share:
          summary.approvedRevenue > 0
            ? Math.round((stats.revenue / summary.approvedRevenue) * 100)
            : 0,
      }))
      .sort((a, b) => b.revenue - a.revenue);
  }, [periodRecords, summary.approvedRevenue]);

  const handleExportCsv = () => {
    const headers = [
      'Employee',
      'Role',
      'Period',
      'Approved Services',
      'Approved Revenue (INR)',
      'Pending Revenue (INR)',
      'Commission Rate (%)',
      'Estimated Commission (INR)',
      'Revenue Share (%)',
    ];
    const rows = staffBreakdown.map((item) => [
      item.emp.name,
      item.emp.role,
      PERIOD_LABELS[period],
      item.qty,
      item.approvedRev,
      item.pendingRev,
      item.emp.commissionRate,
      item.commission,
      item.share,
    ]);
    downloadCsv(`atelier-ledger-report-${period}.csv`, headers, rows);
    onExportSuccess(`Exported ${PERIOD_LABELS[period]} revenue report as CSV.`);
  };

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-md self-start">
          {(['today', 'week', 'month'] as ReportPeriod[]).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => onPeriodChange(p)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                period === p
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {PERIOD_LABELS[p]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Report CSV
        </button>
      </div>

      {/* Period Metrics Strip */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6">
          <div>
            <p className="text-xs text-slate-500 font-medium">
              Approved Revenue ({PERIOD_LABELS[period]})
            </p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(summary.approvedRevenue)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Pending Verification</p>
            <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-1">
              {formatCurrency(summary.pendingRevenue)}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Verified Services</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {summary.totalServices}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 font-medium">Avg. Ticket / Service</p>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1">
              {formatCurrency(summary.avgTicket)}
            </p>
          </div>
        </div>
      </section>

      {/* Breakdown Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Revenue by Staff */}
        <section className="lg:col-span-8 bg-white border border-slate-200 rounded-lg">
          <div className="p-5 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">
              Staff Revenue &amp; Commission Breakdown
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Verified output and commission accrued during {PERIOD_LABELS[period].toLowerCase()}.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-4">Staff Member</th>
                  <th className="py-3 px-4 text-right">Services</th>
                  <th className="py-3 px-4 text-right">Approved</th>
                  <th className="py-3 px-4 text-right">Pending</th>
                  <th className="py-3 px-4 text-right">Commission</th>
                  <th className="py-3 px-4 w-32">Share</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {staffBreakdown.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-10 px-4 text-center text-sm text-slate-500">
                      No staff members added yet.
                    </td>
                  </tr>
                ) : (
                  staffBreakdown.map((item) => (
                    <tr key={item.emp.id} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{item.emp.name}</div>
                        <div className="text-xs text-slate-500">{item.emp.role}</div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {item.qty}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatCurrency(item.approvedRev)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                        {item.pendingRev > 0 ? formatCurrency(item.pendingRev) : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-indigo-700">
                        {formatCurrency(item.commission)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-slate-900 rounded-full"
                              style={{ width: `${item.share}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums text-xs text-slate-600 w-8 text-right">
                            {item.share}%
                          </span>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        {/* Revenue by Service Category */}
        <section className="lg:col-span-4 bg-white border border-slate-200 rounded-lg p-5">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="text-base font-semibold text-slate-900">Revenue by Category</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Distribution of approved service revenue.
            </p>
          </div>

          {categoryBreakdown.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No approved services recorded in this period yet.
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {categoryBreakdown.map((cat) => (
                <div key={cat.category}>
                  <div className="flex items-center justify-between text-xs mb-1">
                    <span className="font-medium text-slate-800">
                      {cat.category}
                      <span className="text-slate-400 mx-1.5" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums text-slate-500">
                        {cat.count} services
                      </span>
                    </span>
                    <span className="font-mono tabular-nums font-semibold text-slate-900">
                      {formatCurrency(cat.revenue)}
                    </span>
                  </div>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-indigo-700 rounded-full transition-all duration-300"
                      style={{ width: `${cat.share}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
