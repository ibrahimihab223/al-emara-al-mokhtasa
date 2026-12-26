import { notFound } from "next/navigation";

/** أي مسار غير معروف داخل اللغة يعرض صفحة 404 */
export default function CatchAllPage() {
  notFound();
}
