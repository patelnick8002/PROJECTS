import type { AuditLog, Employee, ServiceRecord } from '../types';

export const TODAY_STR = new Date().toISOString().split('T')[0];

export const getRelativeDate = (daysAgo: number): string => {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().split('T')[0];
};

export const AVATAR_COLORS = [
  'bg-slate-800',
  'bg-indigo-700',
  'bg-emerald-700',
  'bg-rose-700',
  'bg-amber-700',
  'bg-cyan-700',
];

export const INITIAL_EMPLOYEES: Employee[] = [];
export const INITIAL_RECORDS: ServiceRecord[] = [];
export const INITIAL_AUDIT_LOGS: AuditLog[] = [];
