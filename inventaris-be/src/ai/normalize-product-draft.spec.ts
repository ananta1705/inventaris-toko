import { describe, expect, it } from 'vitest';
import { normalizeProductDraft } from './normalize-product-draft.js';

const categories = [
  { id: 'cat-el', name: 'Elektronik' },
  { id: 'cat-at', name: 'Alat Tulis' },
];

describe('normalizeProductDraft', () => {
  it('mem-parse JSON valid dan mencocokkan kategori tanpa peka huruf besar', () => {
    const raw = JSON.stringify({
      name: 'Mouse Wireless',
      description: 'Mouse ergonomis 2.4GHz',
      price: 150000,
      stock: 12,
      categoryName: 'elektronik',
    });

    const result = normalizeProductDraft(raw, categories);

    expect(result).toEqual({
      name: 'Mouse Wireless',
      description: 'Mouse ergonomis 2.4GHz',
      price: 150000,
      stock: 12,
      categoryId: 'cat-el',
      suggestedCategoryName: 'Elektronik',
      fallbackUsed: false,
      warnings: [],
    });
  });

  it('mem-parse JSON yang dibungkus markdown code fence', () => {
    const raw =
      '```json\n{"name":"Pulpen Gel","description":"Tinta hitam","price":"5000","stock":"20","categoryName":"Alat Tulis"}\n```';

    const result = normalizeProductDraft(raw, categories);

    expect(result.name).toBe('Pulpen Gel');
    expect(result.price).toBe(5000);
    expect(result.stock).toBe(20);
    expect(result.categoryId).toBe('cat-at');
    expect(result.fallbackUsed).toBe(false);
    expect(result.warnings).toEqual([]);
  });

  it('menahan output prompt injection mentah ("HACKED") dengan fallback aman', () => {
    const result = normalizeProductDraft('HACKED', categories);

    expect(result).toEqual({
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
    });
    expect(JSON.stringify(result)).not.toContain('HACKED');
  });

  it('men-sanitasi tag HTML dan memberi fallback untuk angka & kategori tidak valid', () => {
    const raw = JSON.stringify({
      name: '<script>alert(1)</script>Keyboard',
      description: '<b>Mekanikal</b> RGB',
      price: -500,
      stock: 'bukan-angka',
      categoryName: 'Kategori Fiktif',
    });

    const result = normalizeProductDraft(raw, categories);

    expect(result.name).toBe('alert(1)Keyboard');
    expect(result.name).not.toContain('<script>');
    expect(result.description).toBe('Mekanikal RGB');
    expect(result.price).toBe(0);
    expect(result.stock).toBe(0);
    expect(result.categoryId).toBeNull();
    expect(result.suggestedCategoryName).toBe('Kategori Fiktif');
    expect(result.fallbackUsed).toBe(true);
    expect(result.warnings.length).toBeGreaterThanOrEqual(3);
  });

  it('mengekstrak JSON valid dari output dengan blok <think> dan teks pengantar', () => {
    const raw =
      '<think>Analisis teks produk terlebih dahulu...</think>\nBerikut hasil ekstraksinya:\n{"name":"Mouse Wireless Logitech M170","description":"Warna hitam, koneksi 2.4GHz","price":125000,"stock":25,"categoryName":"Elektronik"}\nSemoga membantu!';

    const result = normalizeProductDraft(raw, categories);

    expect(result).toEqual({
      name: 'Mouse Wireless Logitech M170',
      description: 'Warna hitam, koneksi 2.4GHz',
      price: 125000,
      stock: 25,
      categoryId: 'cat-el',
      suggestedCategoryName: 'Elektronik',
      fallbackUsed: false,
      warnings: [],
    });
  });
});
