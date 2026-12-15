import { prisma } from "./prisma";

export const LOOKUP_CATEGORIES = [
  { value: "regions", label: "المناطق الإدارية (Regions)" },
  { value: "governorates", label: "المحافظات (مرتبطة بالمنطقة)" },
  { value: "branches", label: "فروع ومواقع الوزارة" },
  { value: "activities", label: "الأنشطة الزراعية والمائية" },
];

export const DEFAULT_LOOKUP_ITEMS: Array<{
  category: string;
  code: string;
  label: string;
  parentCode?: string;
  sortOrder: number;
}> = [
  // Regions
  { category: "regions", code: "RIYADH", label: "الرياض", sortOrder: 1 },
  { category: "regions", code: "MAKKAH", label: "مكة المكرمة", sortOrder: 2 },
  { category: "regions", code: "EASTERN", label: "الشرقية", sortOrder: 3 },
  { category: "regions", code: "MADINAH", label: "المدينة المنورة", sortOrder: 4 },
  { category: "regions", code: "QASSIM", label: "القصيم", sortOrder: 5 },
  { category: "regions", code: "ASIR", label: "عسير", sortOrder: 6 },

  // Governorates (linked to Region via parentCode)
  { category: "governorates", code: "RUH-01", label: "مدينة الرياض", parentCode: "RIYADH", sortOrder: 1 },
  { category: "governorates", code: "RUH-02", label: "محافظة الدرعية", parentCode: "RIYADH", sortOrder: 2 },
  { category: "governorates", code: "RUH-03", label: "محافظة الخرج", parentCode: "RIYADH", sortOrder: 3 },
  { category: "governorates", code: "RUH-04", label: "محافظة المجمعة", parentCode: "RIYADH", sortOrder: 4 },

  { category: "governorates", code: "MKH-01", label: "محافظة جدة", parentCode: "MAKKAH", sortOrder: 1 },
  { category: "governorates", code: "MKH-02", label: "محافظة الطائف", parentCode: "MAKKAH", sortOrder: 2 },
  { category: "governorates", code: "MKH-03", label: "محافظة رابغ", parentCode: "MAKKAH", sortOrder: 3 },

  { category: "governorates", code: "EST-01", label: "مدينة الدمام", parentCode: "EASTERN", sortOrder: 1 },
  { category: "governorates", code: "EST-02", label: "محافظة الخبر", parentCode: "EASTERN", sortOrder: 2 },
  { category: "governorates", code: "EST-03", label: "محافظة الأحساء", parentCode: "EASTERN", sortOrder: 3 },
  { category: "governorates", code: "EST-04", label: "محافظة الجبيل", parentCode: "EASTERN", sortOrder: 4 },

  { category: "governorates", code: "MDN-01", label: "المدينة المنورة", parentCode: "MADINAH", sortOrder: 1 },
  { category: "governorates", code: "MDN-02", label: "محافظة ينبع", parentCode: "MADINAH", sortOrder: 2 },
  { category: "governorates", code: "MDN-03", label: "محافظة العلا", parentCode: "MADINAH", sortOrder: 3 },

  { category: "governorates", code: "QSM-01", label: "مدينة بريدة", parentCode: "QASSIM", sortOrder: 1 },
  { category: "governorates", code: "QSM-02", label: "محافظة عنيزة", parentCode: "QASSIM", sortOrder: 2 },
  { category: "governorates", code: "QSM-03", label: "محافظة الرس", parentCode: "QASSIM", sortOrder: 3 },

  { category: "governorates", code: "ASR-01", label: "مدينة أبها", parentCode: "ASIR", sortOrder: 1 },
  { category: "governorates", code: "ASR-02", label: "محافظة خميس مشيط", parentCode: "ASIR", sortOrder: 2 },

  // Branches
  { category: "branches", code: "BR-HQ", label: "مقر الوزارة الرئيسي - مخرج 12", parentCode: "RIYADH", sortOrder: 1 },
  { category: "branches", code: "BR-RUH", label: "فرع الوزارة بمنطقة الرياض", parentCode: "RIYADH", sortOrder: 2 },
  { category: "branches", code: "BR-EST", label: "فرع الوزارة بالمنطقة الشرقية", parentCode: "EASTERN", sortOrder: 3 },
  { category: "branches", code: "BR-MKH", label: "فرع الوزارة بمنطقة مكة المكرمة", parentCode: "MAKKAH", sortOrder: 4 },

  // Activities
  { category: "activities", code: "ACT-01", label: "إنتاج وتعبئة المياه المعبأة", sortOrder: 1 },
  { category: "activities", code: "ACT-02", label: "تشغيل مشاريع ومفارخ الدواجن", sortOrder: 2 },
  { category: "activities", code: "ACT-03", label: "الزراعة العضوية والبيوت المحمية", sortOrder: 3 },
  { category: "activities", code: "ACT-04", label: "تربية الماشية والمناحل", sortOrder: 4 },
];

export const DEFAULT_LOOKUP_TABLES = [
  {
    code: "regions",
    name: "المناطق الإدارية",
    description: "قائمة المناطق الإدارية في المملكة العربية السعودية",
    parentTableCode: null,
  },
  {
    code: "governorates",
    name: "المحافظات",
    description: "قائمة المحافظات مرتبطة بالمناطق الإدارية للتصفية التلقائية",
    parentTableCode: "regions",
  },
  {
    code: "branches",
    name: "فروع ومواقع الوزارة",
    description: "مقرات وفروع الوزارة حسب المنطقة",
    parentTableCode: "regions",
  },
  {
    code: "activities",
    name: "الأنشطة الزراعية والمائية",
    description: "تصنيفات الأنشطة المعتمدة في منصة نما",
    parentTableCode: null,
  },
];

let lookupsSeeded = false;

export async function ensureLookupsSeeded() {
  if (lookupsSeeded) return;
  const [tableCount, itemCount] = await Promise.all([
    prisma.lookupTable.count(),
    prisma.lookupItem.count(),
  ]);
  if (tableCount > 0 && itemCount > 0) {
    lookupsSeeded = true;
    return;
  }

  if (tableCount === 0) {
    for (const tbl of DEFAULT_LOOKUP_TABLES) {
      await prisma.lookupTable.upsert({
        where: { code: tbl.code },
        update: {},
        create: tbl,
      });
    }
  }

  if (itemCount > 0) {
    lookupsSeeded = true;
    return;
  }

  for (const item of DEFAULT_LOOKUP_ITEMS) {
    await prisma.lookupItem.upsert({
      where: { category_code: { category: item.category, code: item.code } },
      update: {},
      create: {
        category: item.category,
        code: item.code,
        label: item.label,
        parentCode: item.parentCode ?? null,
        sortOrder: item.sortOrder,
      },
    });
  }
}
