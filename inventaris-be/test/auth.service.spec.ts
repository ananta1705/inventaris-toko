import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../src/auth/auth.service.js';
import type { PrismaService } from '../src/prisma/prisma.service.js';

interface MockUser {
  id: string;
  email: string;
  passwordHash: string;
}

function createAuthService() {
  const users: MockUser[] = [];
  let seq = 1;

  const prisma = {
    user: {
      findUnique: vi.fn(async ({ where }: { where: { email?: string } }) => {
        return users.find((u) => u.email === where.email) ?? null;
      }),
      create: vi.fn(
        async ({ data }: { data: { email: string; passwordHash: string } }) => {
          const created: MockUser = {
            id: `user-${seq++}`,
            email: data.email,
            passwordHash: data.passwordHash,
          };
          users.push(created);
          return created;
        },
      ),
    },
  } as unknown as PrismaService;

  const jwtService = new JwtService({
    secret: 'unit-test-jwt-secret-key',
    signOptions: { expiresIn: '1d' },
  });

  return {
    service: new AuthService(prisma, jwtService),
    users,
    jwtService,
  };
}

describe('AuthService', () => {
  it('registers a user with bcrypt cost 10 and returns accessToken without passwordHash', async () => {
    const { service, users, jwtService } = createAuthService();

    const result = await service.register({
      email: 'budi@example.com',
      password: 'rahasia123',
    });

    expect(result.accessToken).toBeTypeOf('string');
    expect(result.user).toEqual({ id: 'user-1', email: 'budi@example.com' });
    expect('passwordHash' in result.user).toBe(false);

    expect(users[0].passwordHash).toMatch(/^\$2[abxy]\$10\$/);
    expect(users[0].passwordHash).not.toBe('rahasia123');

    const payload = jwtService.verify<{ sub: string; email: string }>(
      result.accessToken,
    );
    expect(payload.sub).toBe('user-1');
    expect(payload.email).toBe('budi@example.com');
  });

  it('throws ConflictException when registering duplicate email', async () => {
    const { service } = createAuthService();

    await service.register({
      email: 'budi@example.com',
      password: 'rahasia123',
    });

    await expect(
      service.register({
        email: 'budi@example.com',
        password: 'rahasia123',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in with valid credentials and rejects invalid credentials', async () => {
    const { service } = createAuthService();

    await service.register({
      email: 'budi@example.com',
      password: 'rahasia123',
    });

    const loginResult = await service.login({
      email: 'budi@example.com',
      password: 'rahasia123',
    });
    expect(loginResult.accessToken).toBeTypeOf('string');
    expect(loginResult.user.email).toBe('budi@example.com');

    await expect(
      service.login({
        email: 'budi@example.com',
        password: 'salah-total',
      }),
    ).rejects.toThrow(UnauthorizedException);

    await expect(
      service.login({
        email: 'tidak-ada@example.com',
        password: 'rahasia123',
      }),
    ).rejects.toThrow(UnauthorizedException);
  });
});
