/**
 * نظام الأدوار والصلاحيات (RBAC) — يُفرض في الخادم فقط (صفحات، إجراءات، مسارات API).
 * إخفاء عناصر الواجهة ليس وسيلة حماية؛ كل نقطة وصول تتحقق من الصلاحية صراحةً.
 */

export const ROLES = [
  "super_admin",
  "company_owner",
  "general_manager",
  "hr_manager",
  "accountant",
  "department_manager",
  "employee",
  "sales_employee",
  "customer",
  "supplier",
] as const;

export type Role = (typeof ROLES)[number];

export const PERMISSIONS = [
  "quotes:view",
  "quotes:manage",
  "messages:view",
  "messages:manage",
  "attachments:download",
  "audit:view",
  "users:manage",
  "privacy:view",
  "privacy:manage",
  "security:view",
  "security:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_LABELS_AR: Record<Role, string> = {
  super_admin: "مدير النظام الأعلى",
  company_owner: "مالك الشركة",
  general_manager: "المدير العام",
  hr_manager: "مدير الموارد البشرية",
  accountant: "المحاسب",
  department_manager: "مدير القسم",
  employee: "موظف",
  sales_employee: "موظف مبيعات",
  customer: "عميل",
  supplier: "مورد",
};

export const ROLE_DESCRIPTIONS_AR: Record<Role, string> = {
  super_admin: "يدير إعدادات النظام والمستخدمين والصلاحيات والأمان؛ لا يتجاوز سجل التدقيق.",
  company_owner: "اطلاع وإدارة على الطلبات والرسائل وسجل التدقيق والخصوصية دون إدارة المستخدمين.",
  general_manager: "إدارة الطلبات والرسائل والمرفقات واطلاع على التدقيق والخصوصية.",
  hr_manager: "صلاحيات الموارد البشرية (بيانات الموظفين) — تُفعَّل عند بناء وحدة الموارد البشرية في المرحلة الثانية؛ لا يرى بيانات العملاء.",
  accountant: "اطلاع على الطلبات لأغراض التسعير/الفوترة فقط؛ لا يصل إلى المرفقات أو الرسائل أو الإعدادات.",
  department_manager: "إدارة طلبات ورسائل القسم المسند إليه ومرفقاتها فقط.",
  employee: "يرى بياناته الوظيفية ومهامه فقط — تُفعَّل مع بوابة الموظفين في المرحلة الثانية.",
  sales_employee: "إدارة طلبات عروض الأسعار والرسائل والمرفقات المرتبطة بها؛ لا يرى التدقيق أو المستخدمين أو الخصوصية.",
  customer: "بوابة العميل (المرحلة الثانية) — لا يصل إلى لوحة الإدارة.",
  supplier: "بوابة الموردين (المرحلة الثانية) — لا يصل إلى لوحة الإدارة.",
};

export const PERMISSION_LABELS_AR: Record<Permission, string> = {
  "quotes:view": "عرض طلبات عروض الأسعار",
  "quotes:manage": "تعديل حالة الطلبات والملاحظات",
  "messages:view": "عرض رسائل التواصل",
  "messages:manage": "تحديد الرسائل كمقروءة/غير مقروءة",
  "attachments:download": "تنزيل وعرض المرفقات",
  "audit:view": "عرض سجل التدقيق",
  "users:manage": "إدارة المستخدمين والأدوار",
  "privacy:view": "عرض سجلات الخصوصية والامتثال",
  "privacy:manage": "إدارة سجلات الخصوصية والامتثال",
  "security:view": "عرض لوحة الأمان والتنبيهات",
  "security:manage": "إدارة إعدادات الأمان والتنبيهات",
};

const ALL: Permission[] = [...PERMISSIONS];

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  super_admin: ALL,
  company_owner: [
    "quotes:view",
    "quotes:manage",
    "messages:view",
    "messages:manage",
    "attachments:download",
    "audit:view",
    "privacy:view",
    "security:view",
  ],
  general_manager: [
    "quotes:view",
    "quotes:manage",
    "messages:view",
    "messages:manage",
    "attachments:download",
    "audit:view",
    "privacy:view",
    "security:view",
  ],
  hr_manager: [],
  accountant: ["quotes:view"],
  department_manager: ["quotes:view", "quotes:manage", "messages:view", "messages:manage", "attachments:download"],
  employee: [],
  sales_employee: ["quotes:view", "quotes:manage", "messages:view", "messages:manage", "attachments:download"],
  customer: [],
  supplier: [],
};

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function hasPermission(role: string, permission: Permission): boolean {
  if (!isRole(role)) return false;
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function hasAnyPermission(role: string, permissions: readonly Permission[]): boolean {
  return permissions.some((p) => hasPermission(role, p));
}

export function permissionsOf(role: string): Permission[] {
  return isRole(role) ? ROLE_PERMISSIONS[role] : [];
}

/** الأدوار المتاحة لإنشاء مستخدمي لوحة التحكم حاليًا (الأدوار بلا صلاحيات محجوزة للمرحلة الثانية) */
export const ASSIGNABLE_ROLES: Role[] = [...ROLES];
