"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getSession } from "@/lib/auth";
import { metaFromHeaders } from "@/lib/auth";
import {
  createAdminUser,
  getAdminAuthByEmail,
} from "@/lib/db";
import { hashPassword } from "@/lib/password";
import { validatePasswordPolicy } from "@/lib/password";
import { isRole, type Role } from "@/lib/rbac";
import { writeAudit, raiseAlert } from "@/lib/audit";
import { fieldBool, fieldInt, fieldStr, safeLocale } from "@/lib/admin-guard";

export interface RegisterState {
  ok?: boolean;
  error?: string;
  createdEmail?: string;
}

export async function registerAction(
  _prev: RegisterState | undefined,
  formData: FormData,
): Promise<RegisterState> {
  const locale = safeLocale(formData.get("locale"));
  const meta = await metaFromHeaders();
  const session = await getSession();

  // التسجيل متاح للزوار (بدون جلسة) أو للمديرين لإنشاء موظفين جدد
  const isAdmin = Boolean(session && session.role && isRole(session.role));

  const name = fieldStr(formData, "name", 120);
  const email = fieldStr(formData, "email", 200).toLowerCase();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirm_password") ?? "");
  const roleRaw = fieldStr(formData, "role", 40);
  const acceptTerms = fieldBool(formData, "accept_terms");

  if (!name || name.length < 2) {
    return { error: "الاسم غير صالح. يرجى إدخال اسم صحيح." };
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return { error: "البريد الإلكتروني غير صالح." };
  }
  if (!password || password.length < 8) {
    return { error: "كلمة المرور يجب أن تكون 8 أحرف على الأقل." };
  }
  if (password !== confirmPassword) {
    return { error: "تأكيد كلمة المرور غير متطابق." };
  }
  if (!isRole(roleRaw)) {
    return { error: "الدور الوظيفي غير صالح." };
  }
  if (!acceptTerms) {
    return { error: "يجب الموافقة على الشروط والأحكام." };
  }

  // سياسة كلمة المرور
  const policy = validatePasswordPolicy(password, { email, name });
  if (!policy.ok) {
    return { error: policy.error };
  }

  // التحقق من عدم وجود البريد مسبقًا
  if (getAdminAuthByEmail(email)) {
    return { error: "البريد الإلكتروني مسجل مسبقًا. يرجى تسجيل الدخول أو استخدام بريد آخر." };
  }

  // الزوار يمكن أن يختارون فقط من الأدوار العامة (بدون صلاحيات إدارية);
  // المدير يمكنه اختيار أي دور صالح.
  const SELF_ROLES = ["sales_employee", "employee", "customer", "supplier"] as const;
  if (!isAdmin && !(SELF_ROLES as readonly string[]).includes(roleRaw)) {
    return { error: "الدور الوظيفي غير صالح." };
  }
  const finalRole = isAdmin ? (roleRaw as Role) : (roleRaw as (typeof SELF_ROLES)[number]);

  try {
    const id = createAdminUser({
      email,
      name,
      role: finalRole,
      passwordHash: hashPassword(password),
      isActive: true,
      mustChangePassword: false,
    });

    writeAudit({
      actorId: session?.id ?? null,
      actorRole: session?.role ?? null,
      action: "user.register",
      entityType: "admin_user",
      entityId: id,
      result: "success",
      ip: meta.ip,
      userAgent: meta.userAgent,
      metadata: { role: finalRole, selfRegistered: !isAdmin },
    });
    raiseAlert("user_registered", "low", `تسجيل مستخدم جديد (مُعرّف ${id})`, {
      targetId: id,
      actorId: session?.id ?? null,
    });

    revalidatePath(`/${locale}/register`);
    return { ok: true, createdEmail: email };
  } catch {
    return { error: "تعذر إنشاء الحساب. يرجى المحاولة لاحقًا." };
  }
}
