import { Reflector } from '@nestjs/core';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { AiController } from './ai.controller.js';
import { AiService } from './ai.service.js';

describe('AiController', () => {
  let controller: AiController;
  let service: { draftProduct: Mock };

  beforeEach(async () => {
    service = { draftProduct: vi.fn() };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [AiController],
      providers: [{ provide: AiService, useValue: service }],
    }).compile();

    controller = module.get<AiController>(AiController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('draftProduct meneruskan DTO ke AiService', async () => {
    const draft = {
      name: 'Mouse',
      description: '',
      price: 100000,
      stock: 5,
      categoryId: null,
      suggestedCategoryName: null,
      fallbackUsed: false,
      warnings: [],
    };
    service.draftProduct.mockResolvedValue(draft);

    const dto = { text: 'Mouse harga 100000 stok 5' };
    await expect(controller.draftProduct(dto)).resolves.toEqual(draft);
    expect(service.draftProduct).toHaveBeenCalledWith(dto);
  });

  it('dilindungi JwtAuthGuard di tingkat kelas', () => {
    const guards = new Reflector().get<unknown[]>('__guards__', AiController);

    expect(guards).toEqual([JwtAuthGuard]);
  });
});
