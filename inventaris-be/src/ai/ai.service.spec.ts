import {
  BadGatewayException,
  GatewayTimeoutException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test, TestingModule } from '@nestjs/testing';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type Mock,
  type MockInstance,
} from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { AiService } from './ai.service.js';

function makeConfig(values: Record<string, string>) {
  return {
    get: vi.fn((key: string) => values[key]),
  };
}

describe('AiService', () => {
  let service: AiService;
  let prisma: {
    category: { findMany: Mock };
    product: { create: Mock };
  };
  let configValues: Record<string, string>;
  let fetchSpy: MockInstance<typeof globalThis.fetch>;

  beforeEach(async () => {
    configValues = {
      AI_PROVIDER: 'groq',
      AI_API_KEY: 'gsk-test-secret-key',
      AI_MODEL: '',
    };
    prisma = {
      category: {
        findMany: vi
          .fn()
          .mockResolvedValue([{ id: 'cat-1', name: 'Elektronik' }]),
      },
      product: {
        create: vi.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        { provide: ConfigService, useValue: makeConfig(configValues) },
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('melempar ServiceUnavailableException (503) jika AI_API_KEY kosong', async () => {
    configValues.AI_API_KEY = '';

    await expect(
      service.draftProduct({ text: 'Mouse wireless 150000 stok 5' }),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('melempar BadGatewayException (502) jika API key ditolak upstream (401) tanpa membocorkan key', async () => {
    fetchSpy.mockResolvedValue(
      new Response(JSON.stringify({ error: 'Invalid API key' }), {
        status: 401,
      }),
    );

    await expect(
      service.draftProduct({ text: 'Mouse wireless 150000 stok 5' }),
    ).rejects.toThrow(BadGatewayException);

    try {
      await service.draftProduct({ text: 'Mouse wireless 150000 stok 5' });
    } catch (err) {
      expect((err as Error).message).not.toContain('gsk-test-secret-key');
    }
  });

  it('melempar GatewayTimeoutException (504) saat provider timeout', async () => {
    const abortErr = new Error('timeout');
    abortErr.name = 'TimeoutError';
    fetchSpy.mockRejectedValue(abortErr);

    await expect(
      service.draftProduct({ text: 'Mouse wireless 150000 stok 5' }),
    ).rejects.toThrow(GatewayTimeoutException);
  });

  it('mengirim key via header (bukan URL), menormalisasi output Groq, dan tidak auto-save ke DB', async () => {
    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  name: 'Mouse Wireless',
                  description: 'Koneksi 2.4GHz',
                  price: 150000,
                  stock: 5,
                  categoryName: 'Elektronik',
                }),
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const result = await service.draftProduct({
      text: 'Mouse wireless 2.4GHz harga 150000 stok 5 kategori Elektronik',
    });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain('gsk-test-secret-key');
    expect((init.headers as Record<string, string>).Authorization).toBe(
      'Bearer gsk-test-secret-key',
    );
    expect(result).toEqual({
      name: 'Mouse Wireless',
      description: 'Koneksi 2.4GHz',
      price: 150000,
      stock: 5,
      categoryId: 'cat-1',
      suggestedCategoryName: 'Elektronik',
      fallbackUsed: false,
      warnings: [],
    });
    expect(prisma.product.create).not.toHaveBeenCalled();
  });

  it('mendukung provider Gemini dengan header x-goog-api-key (bukan query param)', async () => {
    configValues.AI_PROVIDER = 'gemini';
    configValues.AI_API_KEY = 'gemini-secret-key';

    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      name: 'Keyboard USB',
                      description: 'Standar kantor',
                      price: 95000,
                      stock: 8,
                      categoryName: 'Elektronik',
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const result = await service.draftProduct({
      text: 'Keyboard USB standar kantor harga 95000 stok 8',
    });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).not.toContain('gemini-secret-key');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'gemini-secret-key',
    );
    expect(result.name).toBe('Keyboard USB');
    expect(result.categoryId).toBe('cat-1');
  });

  it('membersihkan tanda kutip pembungkus pada AI_API_KEY, AI_PROVIDER, dan AI_MODEL', async () => {
    configValues.AI_PROVIDER = ' "gemini" ';
    configValues.AI_API_KEY = ' "gemini-quoted-key" ';
    configValues.AI_MODEL = ' "gemini-2.5-flash" ';

    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      name: 'Kopi Arabika',
                      description: '250g',
                      price: 65000,
                      stock: 15,
                      categoryName: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    const result = await service.draftProduct({
      text: 'Kopi Arabika 250g harga 65000 stok 15',
    });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('gemini-2.5-flash:generateContent');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'gemini-quoted-key',
    );
    expect(result.name).toBe('Kopi Arabika');
  });

  it('mendeteksi provider Gemini otomatis dari prefix AIza meski AI_PROVIDER masih groq', async () => {
    configValues.AI_PROVIDER = 'groq';
    configValues.AI_API_KEY = 'AIzaSyFakeKeyForPrefixDetection';

    fetchSpy.mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      name: 'Teh Hijau',
                      description: 'Kemasan 100g',
                      price: 30000,
                      stock: 10,
                      categoryName: null,
                    }),
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
    );

    await service.draftProduct({
      text: 'Teh Hijau 100g harga 30000 stok 10',
    });

    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toContain('generativelanguage.googleapis.com');
    expect(url).toContain('gemini-2.5-flash:generateContent');
    expect((init.headers as Record<string, string>)['x-goog-api-key']).toBe(
      'AIzaSyFakeKeyForPrefixDetection',
    );
  });
});
