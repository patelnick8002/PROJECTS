import { TODAY_STR } from '../data/seedData';
import type { ReportPeriod } from '../types';

export const formatCurrency = (amount: number): string => {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount || 0);
};

export const formatShortDate = (dateStr: string): string => {
  if (!dateStr) return '';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });
};

export const getCurrentTimestamp = (): string => {
  return `${TODAY_STR} ${new Date().toTimeString().slice(0, 5)}`;
};

export const isWithinLastNDays = (dateStr: string, days: number): boolean => {
  const target = new Date(`${dateStr}T00:00:00`).getTime();
  const now = new Date(`${TODAY_STR}T00:00:00`).getTime();
  const diffDays = Math.floor((now - target) / (1000 * 60 * 60 * 24));
  return diffDays >= 0 && diffDays < days;
};

export const isRecordInPeriod = (dateStr: string, period: ReportPeriod): boolean => {
  if (period === 'today') return dateStr === TODAY_STR;
  if (period === 'week') return isWithinLastNDays(dateStr, 7);
  return isWithinLastNDays(dateStr, 31);
};

export const downloadCsv = (filename: string, headers: string[], rows: (string | number)[][]): void => {
  const escapeCell = (val: string | number): string => {
    const str = String(val ?? '');
    if (str.includes(',') || str.includes('"') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csvContent = [
    headers.map(escapeCell).join(','),
    ...rows.map((row) => row.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};
