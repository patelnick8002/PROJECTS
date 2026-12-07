import { relations } from 'drizzle-orm';
import { integer, pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  uid: text('uid').primaryKey(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const employees = pgTable('employees', {
  id: text('id').primaryKey(),
  ownerUid: text('owner_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  name: text('name').notNull(),
  role: text('role').notNull(),
  specialty: text('specialty').notNull(),
  avatarInitials: text('avatar_initials').notNull(),
  color: text('color').notNull(),
  baseSalary: integer('base_salary').notNull().default(0),
  commissionRate: integer('commission_rate').notNull().default(0),
  monthlyTarget: integer('monthly_target').notNull().default(0),
  bonusAmount: integer('bonus_amount').notNull().default(0),
  deductions: integer('deductions').notNull().default(0),
  payrollStatus: text('payroll_status').notNull().default('Pending'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const serviceRecords = pgTable('service_records', {
  id: text('id').primaryKey(),
  ownerUid: text('owner_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  employeeId: text('employee_id')
    .notNull()
    .references(() => employees.id, { onDelete: 'cascade' }),
  date: text('date').notNull(),
  serviceName: text('service_name').notNull(),
  category: text('category').notNull().default('General'),
  quantity: integer('quantity').notNull().default(1),
  totalAmount: integer('total_amount').notNull(),
  status: text('status').notNull().default('Draft'),
  notes: text('notes').notNull().default(''),
  submittedAt: text('submitted_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: text('id').primaryKey(),
  ownerUid: text('owner_uid')
    .notNull()
    .references(() => users.uid, { onDelete: 'cascade' }),
  timestamp: text('timestamp').notNull(),
  actor: text('actor').notNull(),
  recordId: text('record_id').notNull(),
  employeeName: text('employee_name').notNull(),
  action: text('action').notNull(),
  details: text('details').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  employees: many(employees),
  serviceRecords: many(serviceRecords),
  auditLogs: many(auditLogs),
}));

export const employeesRelations = relations(employees, ({ one, many }) => ({
  owner: one(users, {
    fields: [employees.ownerUid],
    references: [users.uid],
  }),
  records: many(serviceRecords),
}));

export const serviceRecordsRelations = relations(serviceRecords, ({ one }) => ({
  owner: one(users, {
    fields: [serviceRecords.ownerUid],
    references: [users.uid],
  }),
  employee: one(employees, {
    fields: [serviceRecords.employeeId],
    references: [employees.id],
  }),
}));

export const auditLogsRelations = relations(auditLogs, ({ one }) => ({
  owner: one(users, {
    fields: [auditLogs.ownerUid],
    references: [users.uid],
  }),
}));
