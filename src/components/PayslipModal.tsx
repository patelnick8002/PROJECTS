import React from 'react';
import { CheckCircle2, Printer, X } from 'lucide-react';
import type { PayrollSummaryItem } from '../types';
import { formatCurrency } from '../utils/formatters';
import { StatusIndicator } from './StatusIndicator';

interface PayslipModalProps {
  employee: PayrollSummaryItem | null;
  onClose: () => void;
  onTogglePayrollStatus: (empId: string) => void;
}

export const PayslipModal: React.FC<PayslipModalProps> = ({
  employee,
  onClose,
  onTogglePayrollStatus,
}) => {
  if (!employee) return null;

  const payPeriod = new Date().toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });

  const grossEarnings = employee.baseSalary + employee.commissionEarned + employee.bonusAmount;

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/55 flex items-center justify-center p-4 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payslip-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-xl w-full overflow-hidden print:shadow-none print:border-0 print:max-w-none">
        {/* Modal Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between bg-slate-50 print:bg-white">
          <div>
            <p className="text-xs font-medium text-slate-500">Atelier Ledger Salon &amp; Spa</p>
            <h3 id="payslip-title" className="text-lg font-semibold text-slate-900">
              Monthly Salary Statement · {payPeriod}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payslip"
            className="text-slate-400 hover:text-slate-700 p-1 print:hidden cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-6">
          {/* Employee Metadata */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-5 border-b border-slate-200 text-xs">
            <div>
              <p className="text-slate-500">Employee Name</p>
              <p className="text-sm font-semibold text-slate-900 mt-0.5">{employee.name}</p>
            </div>
            <div>
              <p className="text-slate-500">Designation</p>
              <p className="text-sm font-medium text-slate-800 mt-0.5">{employee.role}</p>
            </div>
            <div>
              <p className="text-slate-500">Payroll Status</p>
              <div className="mt-1">
                <StatusIndicator status={employee.payrollStatus} />
              </div>
            </div>
            <div>
              <p className="text-slate-500">Approved Revenue</p>
              <p className="text-sm font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
                {formatCurrency(employee.approvedRevenue)}
              </p>
            </div>
            <div>
              <p className="text-slate-500">Approved Services</p>
              <p className="text-sm font-mono tabular-nums font-medium text-slate-800 mt-0.5">
                {employee.servicesCount} services
              </p>
            </div>
            <div>
              <p className="text-slate-500">Target Attainment</p>
              <p className="text-sm font-mono tabular-nums font-medium text-slate-800 mt-0.5">
                {employee.targetProgress}% of {formatCurrency(employee.monthlyTarget)}
              </p>
            </div>
          </div>

          {/* Earnings & Deductions Table */}
          <div>
            <table className="w-full text-sm border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs text-slate-500">
                  <th className="py-2 text-left font-medium">Component</th>
                  <th className="py-2 text-left font-medium">Basis</th>
                  <th className="py-2 text-right font-medium">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                <tr>
                  <td className="py-2.5 font-medium text-slate-900">Base Monthly Salary</td>
                  <td className="py-2.5 text-xs text-slate-500">Fixed retainer</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-900">
                    {formatCurrency(employee.baseSalary)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-medium text-slate-900">Service Commission</td>
                  <td className="py-2.5 text-xs text-slate-500 font-mono tabular-nums">
                    {employee.commissionRate}% of {formatCurrency(employee.approvedRevenue)}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    +{formatCurrency(employee.commissionEarned)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-medium text-slate-900">Performance Bonus</td>
                  <td className="py-2.5 text-xs text-slate-500">Accountant incentive</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    +{formatCurrency(employee.bonusAmount)}
                  </td>
                </tr>
                <tr className="bg-slate-50/60">
                  <td className="py-2.5 font-medium text-slate-700">Gross Earnings</td>
                  <td className="py-2.5 text-xs text-slate-500">Before deductions</td>
                  <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatCurrency(grossEarnings)}
                  </td>
                </tr>
                <tr>
                  <td className="py-2.5 font-medium text-slate-900">Deductions</td>
                  <td className="py-2.5 text-xs text-slate-500">Advances / adjustments</td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-rose-700">
                    -{formatCurrency(employee.deductions)}
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900">
                  <td colSpan={2} className="pt-3 text-sm font-semibold text-slate-900">
                    Net Payable Amount
                  </td>
                  <td className="pt-3 text-right text-lg font-mono tabular-nums font-semibold text-slate-900">
                    {formatCurrency(employee.netPayable)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <p className="text-xs text-slate-500">
            Generated by Atelier Ledger Payroll · Verified by Accountant. Commission applies exclusively to verified approved services.
          </p>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 print:hidden">
          <button
            type="button"
            onClick={() => onTogglePayrollStatus(employee.id)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {employee.payrollStatus === 'Paid' ? 'Mark as Pending' : 'Mark Salary Paid'}
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              Print Payslip
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
