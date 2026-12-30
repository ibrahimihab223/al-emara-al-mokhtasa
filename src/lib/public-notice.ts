import { PRIVACY_NOTICES_SEED, PRIVACY_NOTICE_VERSION } from "./privacy-seed";

/**
 * قراءة إشعار الخصوصية للصفحات العامة دون ربط ثابت بقاعدة البيانات.
 * - لا تستورد node:sqlite أو أي وحدة خادم ثقيلة على مستوى الوحدة.
 * - في حال عدم توفر قاعدة البيانات (Serverless/بيئة بلا SQLite) نعود إلى البذرة المنشورة.
 */
export interface PublicNotice {
  locale: "ar" | "en";
  version: string;
  title: string;
  body: string;
  effective_date: string;
  updated_at?: string;
}

function seedNotice(locale: "ar" | "en"): PublicNotice {
  const seed =
    PRIVACY_NOTICES_SEED.find((n) => n.locale === locale) ??
    PRIVACY_NOTICES_SEED.find((n) => n.locale === "ar")!;
  return {
    locale: seed.locale as "ar" | "en",
    version: seed.version,
    title: seed.title,
    body: seed.body,
    effective_date: seed.effective_date,
    updated_at: seed.effective_date,
  };
}

export async function getPublicNotice(locale: "ar" | "en"): Promise<PublicNotice> {
  try {
    const mod = await import("./db-privacy");
    const row = mod.getPublishedNotice(locale) ?? mod.getPublishedNotice("ar");
    if (row) {
      return {
        locale: row.locale,
        version: row.version,
        title: row.title,
        body: row.body,
        effective_date: row.effective_date,
        updated_at: row.updated_at,
      };
    }
  } catch {
    /* قاعدة البيانات غير متاحة — نستخدم البذرة */
  }
  return seedNotice(locale);
}

export async function getPublicNoticeVersion(locale: "ar" | "en"): Promise<string> {
  try {
    return (await getPublicNotice(locale)).version || PRIVACY_NOTICE_VERSION;
  } catch {
    return PRIVACY_NOTICE_VERSION;
  }
}
