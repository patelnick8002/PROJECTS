import React, { useState } from 'react';
import { X } from 'lucide-react';
import { AVATAR_COLORS } from '../data/seedData';
import type { Employee } from '../types';

interface AddStaffModalProps {
  open: boolean;
  existingCount: number;
  onClose: () => void;
  onAdd: (employee: Employee) => void;
}

export const AddStaffModal: React.FC<AddStaffModalProps> = ({
  open,
  existingCount,
  onClose,
  onAdd,
}) => {
  const [name, setName] = useState('');
  const [role, setRole] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [baseSalary, setBaseSalary] = useState('');
  const [commissionRate, setCommissionRate] = useState('15');
  const [monthlyTarget, setMonthlyTarget] = useState('');
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Enter the staff member name.');
      return;
    }

    const parts = trimmedName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
        : trimmedName.slice(0, 2).toUpperCase();

    const parsedBase = Math.max(0, Math.round(Number(baseSalary) || 0));
    const parsedCommission = Math.max(0, Math.min(100, Number(commissionRate) || 0));
    const parsedTarget = Math.max(0, Math.round(Number(monthlyTarget) || 0));

    const newEmployee: Employee = {
      id: `emp-${Date.now()}`,
      name: trimmedName,
      role: role.trim() || 'Salon Staff',
      specialty: specialty.trim() || 'General Services',
      avatarInitials: initials,
      color: AVATAR_COLORS[existingCount % AVATAR_COLORS.length],
      baseSalary: parsedBase,
      commissionRate: parsedCommission,
      monthlyTarget: parsedTarget,
      bonusAmount: 0,
      deductions: 0,
      payrollStatus: 'Pending',
    };

    onAdd(newEmployee);
    setName('');
    setRole('');
    setSpecialty('');
    setBaseSalary('');
    setCommissionRate('15');
    setMonthlyTarget('');
    setError('');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-staff-title"
    >
      <div className="bg-white border border-slate-200 rounded-lg shadow-xl max-w-md w-full p-5">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h3 id="add-staff-title" className="text-base font-semibold text-slate-900">
              Add Staff Member
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Create a staff profile to track daily services and monthly payroll.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="text-slate-400 hover:text-slate-700 p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="staff-name" className="block text-xs font-medium text-slate-700 mb-1">
              Full Name
            </label>
            <input
              id="staff-name"
              type="text"
              placeholder="Enter employee name"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError('');
              }}
              className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="staff-role" className="block text-xs font-medium text-slate-700 mb-1">
                Role / Title
              </label>
              <input
                id="staff-role"
                type="text"
                placeholder="e.g., Stylist"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="staff-specialty"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Specialty
              </label>
              <input
                id="staff-specialty"
                type="text"
                placeholder="e.g., Hair & Skin"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label htmlFor="staff-base" className="block text-xs font-medium text-slate-700 mb-1">
                Base Salary (₹)
              </label>
              <input
                id="staff-base"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={baseSalary}
                onChange={(e) => setBaseSalary(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label htmlFor="staff-comm" className="block text-xs font-medium text-slate-700 mb-1">
                Comm. (%)
              </label>
              <input
                id="staff-comm"
                type="text"
                inputMode="numeric"
                placeholder="15"
                value={commissionRate}
                onChange={(e) => setCommissionRate(e.target.value.replace(/[^0-9.]/g, ''))}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>

            <div>
              <label
                htmlFor="staff-target"
                className="block text-xs font-medium text-slate-700 mb-1"
              >
                Target (₹)
              </label>
              <input
                id="staff-target"
                type="text"
                inputMode="numeric"
                placeholder="0"
                value={monthlyTarget}
                onChange={(e) => setMonthlyTarget(e.target.value.replace(/[^0-9]/g, ''))}
                className="w-full h-10 px-3 text-sm border border-slate-300 rounded-md font-mono tabular-nums focus:outline-none focus:border-slate-900"
              />
            </div>
          </div>

          {error && (
            <p className="text-xs font-medium text-rose-700" role="alert">
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm font-medium text-white bg-slate-900 rounded-md hover:bg-slate-800 cursor-pointer"
            >
              Add Staff Member
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
