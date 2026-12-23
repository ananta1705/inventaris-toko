import { ServiceUnavailableException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { HealthController } from './health.controller.js';

describe('HealthController', () => {
  let controller: HealthController;
  let prisma: { $queryRaw: ReturnType<typeof vi.fn> };

  beforeEach(async () => {
    prisma = {
      $queryRaw: vi.fn(),
    };

    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [{ provide: PrismaService, useValue: prisma }],
    }).compile();

    controller = module.get(HealthController);
  });

  it('returns ok when database responds', async () => {
    prisma.$queryRaw.mockResolvedValue([{ '?column?': 1 }]);

    const res = await controller.check();

    expect(prisma.$queryRaw).toHaveBeenCalledTimes(1);
    expect(res).toEqual({
      status: 'ok',
      database: 'up',
      timestamp: expect.any(String),
    });
  });

  it('throws ServiceUnavailableException without leaking DB details when database fails', async () => {
    prisma.$queryRaw.mockRejectedValue(
      new Error('password authentication failed for user postgres'),
    );

    await expect(controller.check()).rejects.toThrow(
      ServiceUnavailableException,
    );

    try {
      await controller.check();
    } catch (err) {
      const response = (err as ServiceUnavailableException).getResponse();
      expect(response).toEqual({
        status: 'error',
        database: 'down',
        timestamp: expect.any(String),
      });
      expect(JSON.stringify(response)).not.toContain('password');
    }
  });
});
