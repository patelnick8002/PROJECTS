export type Role = 'employee' | 'accountant' | 'owner';
export type AccountantTab = 'verification' | 'payroll' | 'reports' | 'audit';
export type OwnerTab = 'overview' | 'reports';
export type ReportPeriod = 'today' | 'week' | 'month';

export type RecordStatus = 'Draft' | 'Pending Review' | 'Approved' | 'Rejected';
export type PayrollStatus = 'Pending' | 'Paid';
export type ServiceCategory = 'Hair' | 'Skin' | 'Spa' | 'Nails' | 'Makeup' | 'General';

export interface Employee {
  id: string;
  name: string;
  role: string;
  specialty: string;
  avatarInitials: string;
  color: string;
  baseSalary: number;
  commissionRate: number;
  monthlyTarget: number;
  bonusAmount: number;
  deductions: number;
  payrollStatus: PayrollStatus;
}

export interface ServiceRecord {
  id: string;
  employeeId: string;
  date: string;
  serviceName: string;
  category: ServiceCategory;
  quantity: number;
  totalAmount: number;
  status: RecordStatus;
  notes: string;
  submittedAt: string | null;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actor: string;
  recordId: string;
  employeeName: string;
  action: string;
  details: string;
}

export interface PayrollSummaryItem extends Employee {
  approvedRevenue: number;
  pendingRevenue: number;
  servicesCount: number;
  commissionEarned: number;
  netPayable: number;
  targetProgress: number;
}

export interface ToastMessage {
  message: string;
  type: 'success' | 'error' | 'info';
}
