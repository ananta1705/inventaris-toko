export interface CategoryOption {
  id: string;
  name: string;
}

export interface ProductDraftResult {
  name: string;
  description: string;
  price: number;
  stock: number;
  categoryId: string | null;
  suggestedCategoryName: string | null;
  fallbackUsed: boolean;
  warnings: string[];
}

const MAX_NAME_LENGTH = 150;
const MAX_DESCRIPTION_LENGTH = 500;
const MAX_CATEGORY_NAME_LENGTH = 100;
const MAX_PRICE = 1_000_000_000;
const MAX_STOCK = 1_000_000;

function stripControlChars(value: string): string {
  let result = '';
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    result += code < 32 || code === 127 ? ' ' : value[i];
  }
  return result;
}

function stripUnsafeChars(value: string): string {
  return stripControlChars(value.replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ')
    .trim();
}

function sanitizeString(value: unknown, maxLength: number): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const cleaned = stripUnsafeChars(value).slice(0, maxLength).trim();
  return cleaned;
}

function parseNonNegativeInt(
  value: unknown,
  maxValue: number,
): { ok: true; value: number } | { ok: false } {
  let num: number;
  if (typeof value === 'number') {
    num = value;
  } else if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!/^\d+(\.\d+)?$/.test(trimmed)) {
      return { ok: false };
    }
    num = Number(trimmed);
  } else {
    return { ok: false };
  }

  if (!Number.isFinite(num) || num < 0 || num > maxValue) {
    return { ok: false };
  }
  return { ok: true, value: Math.round(num) };
}

function tryParseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const parsed: unknown = JSON.parse(text);
    if (
      typeof parsed === 'object' &&
      parsed !== null &&
      !Array.isArray(parsed)
    ) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function extractJsonObject(rawText: string): Record<string, unknown> | null {
  const withoutThink = rawText.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  if (!withoutThink) {
    return null;
  }

  const direct = tryParseJsonObject(withoutThink);
  if (direct) {
    return direct;
  }

  const fenceMatch = /```(?:json)?\s*([\s\S]*?)\s*```/i.exec(withoutThink);
  if (fenceMatch) {
    const fenced = tryParseJsonObject(fenceMatch[1].trim());
    if (fenced) {
      return fenced;
    }
  }

  const firstBrace = withoutThink.indexOf('{');
  const lastBrace = withoutThink.lastIndexOf('}');
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return tryParseJsonObject(withoutThink.slice(firstBrace, lastBrace + 1));
  }

  return null;
}

export function normalizeProductDraft(
  rawText: string,
  validCategories: CategoryOption[],
): ProductDraftResult {
  const parsed = extractJsonObject(rawText);
  if (!parsed) {
    return {
      name: '',
      description: '',
      price: 0,
      stock: 0,
      categoryId: null,
      suggestedCategoryName: null,
      fallbackUsed: true,
      warnings: [
        'Output model tidak sesuai format JSON yang diharapkan; nilai fallback aman diterapkan.',
      ],
    };
  }

  const warnings: string[] = [];
  let fallbackUsed = false;

  const cleanedName = sanitizeString(parsed.name, MAX_NAME_LENGTH);
  let name = '';
  if (cleanedName && cleanedName.length > 0) {
    name = cleanedName;
  } else {
    fallbackUsed = true;
    warnings.push('Nama produk tidak valid atau kosong; diisi fallback kosong.');
  }

  let description = '';
  if (parsed.description === undefined || parsed.description === null) {
    description = '';
  } else {
    const cleanedDesc = sanitizeString(
      parsed.description,
      MAX_DESCRIPTION_LENGTH,
    );
    if (cleanedDesc === null) {
      fallbackUsed = true;
      warnings.push('Deskripsi produk tidak valid; diisi fallback kosong.');
    } else {
      description = cleanedDesc;
    }
  }

  const priceParsed = parseNonNegativeInt(parsed.price, MAX_PRICE);
  let price = 0;
  if (priceParsed.ok) {
    price = priceParsed.value;
  } else {
    fallbackUsed = true;
    warnings.push('Harga produk tidak valid; diisi fallback 0.');
  }

  const stockParsed = parseNonNegativeInt(parsed.stock, MAX_STOCK);
  let stock = 0;
  if (stockParsed.ok) {
    stock = stockParsed.value;
  } else {
    fallbackUsed = true;
    warnings.push('Stok produk tidak valid; diisi fallback 0.');
  }

  const rawCategoryId =
    typeof parsed.categoryId === 'string' ? parsed.categoryId.trim() : '';
  const rawCategoryName = sanitizeString(
    parsed.categoryName ?? parsed.category,
    MAX_CATEGORY_NAME_LENGTH,
  );

  let matchedCategory: CategoryOption | undefined;
  if (rawCategoryId) {
    matchedCategory = validCategories.find((c) => c.id === rawCategoryId);
  }
  if (!matchedCategory && rawCategoryName) {
    const lowerName = rawCategoryName.toLowerCase();
    matchedCategory = validCategories.find(
      (c) => c.name.toLowerCase() === lowerName,
    );
  }

  let categoryId: string | null = null;
  let suggestedCategoryName: string | null = null;
  if (matchedCategory) {
    categoryId = matchedCategory.id;
    suggestedCategoryName = matchedCategory.name;
  } else if (rawCategoryName) {
    suggestedCategoryName = rawCategoryName;
    fallbackUsed = true;
    warnings.push(
      `Kategori "${rawCategoryName}" belum tersedia di database; silakan pilih kategori secara manual.`,
    );
  }

  return {
    name,
    description,
    price,
    stock,
    categoryId,
    suggestedCategoryName,
    fallbackUsed,
    warnings,
  };
}
