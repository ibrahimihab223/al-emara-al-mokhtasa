/* eslint-disable no-console */
/**
 * توليد ملفي Excel المعتمدين لمتطلبات التوثيق:
 *  - SECURITY_AND_PRIVACY_DOCUMENTATION/Personal_Data_Inventory.xlsx
 *  - SECURITY_AND_PRIVACY_DOCUMENTATION/Access_Control_Matrix.xlsx
 */
import ExcelJS from "exceljs";
import path from "node:path";
import { DATA_INVENTORY_SEED } from "../src/lib/privacy-seed";
import {
  PERMISSIONS,
  PERMISSION_LABELS_AR,
  ROLE_DESCRIPTIONS_AR,
  ROLE_LABELS_AR,
  ROLE_PERMISSIONS,
  ROLES,
} from "../src/lib/rbac";

const DOCS_DIR = path.resolve(process.cwd(), "SECURITY_AND_PRIVACY_DOCUMENTATION");

async function buildInventoryWorkbook() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("Personal Data Inventory", { views: [{ rightToLeft: true }] });

  ws.columns = [
    { header: "#", key: "id", width: 6 },
    { header: "نوع البيانات", key: "name", width: 28 },
    { header: "الفئة", key: "category", width: 22 },
    { header: "التصنيف الداخلي للسرية", key: "classification", width: 24 },
    { header: "التعريف النظامي (PDPL)", key: "legal_nature", width: 24 },
    { header: "الغرض من الجمع", key: "purpose", width: 34 },
    { header: "مصدر الحصول", key: "source", width: 28 },
    { header: "صاحب البيانات", key: "data_subject", width: 22 },
    { header: "القسم المسؤول", key: "department", width: 22 },
    { header: "مكان التخزين", key: "storage_location", width: 42 },
    { header: "الجهات التي تصل إليها", key: "recipients", width: 32 },
    { header: "مدة الاحتفاظ", key: "retention", width: 24 },
    { header: "النقل خارج المملكة", key: "cross_border", width: 28 },
    { header: "الأساس النظامي", key: "legal_basis", width: 32 },
    { header: "طريقة الحماية", key: "security_measures", width: 38 },
    { header: "ملاحظات", key: "notes", width: 32 },
  ];

  ws.getRow(1).font = { bold: true };
  DATA_INVENTORY_SEED.forEach((row, idx) => {
    ws.addRow({
      id: idx + 1,
      name: row.name,
      category: row.category,
      classification: row.classification,
      legal_nature: row.legal_nature,
      purpose: row.purpose,
      source: row.source,
      data_subject: row.data_subject,
      department: row.department,
      storage_location: row.storage_location,
      recipients: row.recipients,
      retention: row.retention,
      cross_border: row.cross_border ? `نعم — ${row.cross_border_details}` : `لا — ${row.cross_border_details || "محلي"}`,
      legal_basis: row.legal_basis,
      security_measures: row.security_measures,
      notes: row.notes,
    });
  });

  const wsGuide = wb.addWorksheet("Classification Guide", { views: [{ rightToLeft: true }] });
  wsGuide.columns = [
    { header: "المستوى / التصنيف", key: "level", width: 28 },
    { header: "النوع", key: "kind", width: 22 },
    { header: "التعريف والنطاق", key: "desc", width: 65 },
  ];
  wsGuide.getRow(1).font = { bold: true };
  wsGuide.addRows([
    { level: "Public Data", kind: "تصنيف داخلي", desc: "بيانات عامة متاحة للزوار (خدمات المؤسسة، عينات التشطيبات، أرقام التواصل الرسمية)." },
    { level: "Internal Data", kind: "تصنيف داخلي", desc: "بيانات تشغيلية وحوكمة داخلية لا تظهر للعامة (سجلات RoPA، DPIA، التدقيق، سياسات الاحتفاظ)." },
    { level: "Confidential Data", kind: "تصنيف داخلي", desc: "بيانات سرية (طلبات عروض الأسعار، رسائل العملاء، مرفقات العملاء، حسابات الموظفين/الإداريين)." },
    { level: "Highly Confidential Data", kind: "تصنيف داخلي", desc: "بيانات شديدة السرية (النسخ الاحتياطية، ومستقبلاً الهويات، الجوازات، الرواتب، الحسابات البنكية، العقود)." },
    { level: "Personal Data (PDPL)", kind: "صفة نظامية", desc: "أي بيان يؤدي إلى معرفة الفرد على وجه التحديد أو يجعل التعرف عليه ممكنًا." },
    { level: "Legally Sensitive Personal Data", kind: "صفة نظامية", desc: "البيانات الحساسة وفق نظام PDPL (الصحية، الجينية، البيومترية، الأمنية/الجنائية...) — لا تُجمع في النظام الحالي." },
  ]);

  await wb.xlsx.writeFile(path.join(DOCS_DIR, "Personal_Data_Inventory.xlsx"));
}

async function buildRbacWorkbook() {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet("RBAC Matrix", { views: [{ rightToLeft: true }] });

  ws.columns = [
    { header: "الدور (Role Key)", key: "role", width: 22 },
    { header: "المسمى بالعربية", key: "label", width: 24 },
    { header: "الحالة التنفيذية", key: "phase", width: 26 },
    ...PERMISSIONS.map((p) => ({ header: `${PERMISSION_LABELS_AR[p]} (${p})`, key: p, width: 22 })),
    { header: "الوصف ونطاق الفصل", key: "desc", width: 55 },
  ];

  ws.getRow(1).font = { bold: true };
  for (const role of ROLES) {
    const perms = ROLE_PERMISSIONS[role];
    const rowObj: Record<string, string> = {
      role,
      label: ROLE_LABELS_AR[role],
      phase: perms.length === 0 ? "المرحلة الثانية (مقيد: لا وصول للوحة)" : "مفعّل بالخادم حاليًا",
      desc: ROLE_DESCRIPTIONS_AR[role],
    };
    for (const p of PERMISSIONS) {
      rowObj[p] = perms.includes(p) ? "مسموح (Server Enforced)" : "ممنوع (403 / no-access)";
    }
    ws.addRow(rowObj);
  }

  await wb.xlsx.writeFile(path.join(DOCS_DIR, "Access_Control_Matrix.xlsx"));
}

async function main() {
  await buildInventoryWorkbook();
  await buildRbacWorkbook();
  console.log("Generated Personal_Data_Inventory.xlsx and Access_Control_Matrix.xlsx");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
