import { randomUUID } from 'node:crypto';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import helmet from 'helmet';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

interface InMemoryUser {
  id: string;
  email: string;
  passwordHash: string;
  createdAt: Date;
  updatedAt: Date;
}

interface InMemoryCategory {
  id: string;
  name: string;
  createdAt: Date;
  updatedAt: Date;
}

interface InMemoryProduct {
  id: string;
  name: string;
  description: string | null;
  price: number;
  stock: number;
  categoryId: string;
  createdAt: Date;
  updatedAt: Date;
}

function createInMemoryPrisma() {
  const users: InMemoryUser[] = [];
  const categories: InMemoryCategory[] = [];
  const products: InMemoryProduct[] = [];

  const mock = {
    $connect: async () => undefined,
    $disconnect: async () => undefined,
    user: {
      findUnique: async ({
        where,
      }: {
        where: { id?: string; email?: string };
      }) => {
        if (where.id) return users.find((u) => u.id === where.id) ?? null;
        if (where.email) {
          return users.find((u) => u.email === where.email) ?? null;
        }
        return null;
      },
      create: async ({
        data,
      }: {
        data: { email: string; passwordHash: string };
      }) => {
        const now = new Date();
        const user: InMemoryUser = {
          id: randomUUID(),
          email: data.email,
          passwordHash: data.passwordHash,
          createdAt: now,
          updatedAt: now,
        };
        users.push(user);
        return user;
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = users.findIndex((u) => u.id === where.id);
        if (idx >= 0) return users.splice(idx, 1)[0];
        return null;
      },
    },
    category: {
      findMany: async () => {
        return [...categories]
          .sort((a, b) => a.name.localeCompare(b.name))
          .map((cat) => ({
            ...cat,
            _count: {
              products: products.filter((p) => p.categoryId === cat.id).length,
            },
          }));
      },
      findUnique: async ({
        where,
      }: {
        where: { id?: string; name?: string };
      }) => {
        const found = where.id
          ? categories.find((c) => c.id === where.id)
          : categories.find((c) => c.name === where.name);
        if (!found) return null;
        return {
          ...found,
          _count: {
            products: products.filter((p) => p.categoryId === found.id).length,
          },
        };
      },
      create: async ({ data }: { data: { name: string } }) => {
        const now = new Date();
        const cat: InMemoryCategory = {
          id: randomUUID(),
          name: data.name,
          createdAt: now,
          updatedAt: now,
        };
        categories.push(cat);
        return { ...cat, _count: { products: 0 } };
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = categories.findIndex((c) => c.id === where.id);
        return categories.splice(idx, 1)[0];
      },
    },
    product: {
      findMany: async ({
        where,
      }: {
        where?: {
          categoryId?: string;
          stock?: { lte?: number };
          OR?: Array<{
            name?: { contains: string };
            description?: { contains: string };
          }>;
        };
      }) => {
        let filtered = [...products];
        if (where?.categoryId) {
          filtered = filtered.filter((p) => p.categoryId === where.categoryId);
        }
        if (where?.stock?.lte !== undefined) {
          const maxStock = where.stock.lte;
          filtered = filtered.filter((p) => p.stock <= maxStock);
        }
        if (where?.OR?.length) {
          const term = (
            where.OR[0].name?.contains ??
            where.OR[1]?.description?.contains ??
            ''
          ).toLowerCase();
          filtered = filtered.filter(
            (p) =>
              p.name.toLowerCase().includes(term) ||
              (p.description ?? '').toLowerCase().includes(term),
          );
        }
        return filtered.map((p) => ({
          ...p,
          category: categories.find((c) => c.id === p.categoryId) ?? null,
        }));
      },
      findUnique: async ({ where }: { where: { id: string } }) => {
        return products.find((p) => p.id === where.id) ?? null;
      },
      create: async ({
        data,
      }: {
        data: {
          name: string;
          description: string | null;
          price: number;
          stock: number;
          categoryId: string;
        };
      }) => {
        const now = new Date();
        const prod: InMemoryProduct = {
          id: randomUUID(),
          name: data.name,
          description: data.description,
          price: data.price,
          stock: data.stock,
          categoryId: data.categoryId,
          createdAt: now,
          updatedAt: now,
        };
        products.push(prod);
        return {
          ...prod,
          category: categories.find((c) => c.id === prod.categoryId) ?? null,
        };
      },
      update: async ({
        where,
        data,
      }: {
        where: { id: string };
        data: Partial<InMemoryProduct>;
      }) => {
        const idx = products.findIndex((p) => p.id === where.id);
        products[idx] = {
          ...products[idx],
          ...data,
          updatedAt: new Date(),
        };
        return {
          ...products[idx],
          category:
            categories.find((c) => c.id === products[idx].categoryId) ?? null,
        };
      },
      delete: async ({ where }: { where: { id: string } }) => {
        const idx = products.findIndex((p) => p.id === where.id);
        return products.splice(idx, 1)[0];
      },
    },
    __users: users,
  };

  return mock;
}

async function buildTestApp() {
  process.env.JWT_SECRET =
    'e2e-test-jwt-secret-key-with-sufficient-entropy-12345';
  process.env.JWT_EXPIRES_IN = '1d';

  const prismaMock = createInMemoryPrisma();
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(PrismaService)
    .useValue(prismaMock)
    .compile();

  const app = moduleRef.createNestApplication();
  app.use(helmet());
  app.enableCors({ origin: 'http://localhost:5173' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  await app.init();

  return { app, prismaMock };
}

describe('App E2E (JWT Auth, Guards, CRUD, Security)', () => {
  let app: INestApplication;
  let prismaMock: ReturnType<typeof createInMemoryPrisma>;

  beforeAll(async () => {
    const built = await buildTestApp();
    app = built.app;
    prismaMock = built.prismaMock;
  });

  afterAll(async () => {
    await app.close();
  });

  it('enforces auth, guards, validation, security headers, and CRUD', async () => {
    const server = app.getHttpServer();

    // Register valid -> 201
    const regRes = await request(server)
      .post('/auth/register')
      .send({ email: 'budi@example.com', password: 'rahasia123' })
      .expect(201);
    expect(regRes.body.accessToken).toBeTypeOf('string');
    expect(regRes.body.user.email).toBe('budi@example.com');
    expect(regRes.body.user.passwordHash).toBeUndefined();

    // Register duplicate -> 409
    await request(server)
      .post('/auth/register')
      .send({ email: 'budi@example.com', password: 'rahasia123' })
      .expect(409);

    // Register short password -> 400
    await request(server)
      .post('/auth/register')
      .send({ email: 'ani@example.com', password: '123' })
      .expect(400);

    // Register extra non-whitelisted property -> 400
    await request(server)
      .post('/auth/register')
      .send({ email: 'ani@example.com', password: 'rahasia123', role: 'admin' })
      .expect(400);

    // Login valid -> 200
    const loginRes = await request(server)
      .post('/auth/login')
      .send({ email: 'budi@example.com', password: 'rahasia123' })
      .expect(200);
    const token = loginRes.body.accessToken as string;

    // Login wrong password -> 401
    await request(server)
      .post('/auth/login')
      .send({ email: 'budi@example.com', password: 'salah-total' })
      .expect(401);

    // Protected routes without token -> 401 with HttpExceptionFilter shape
    const unauthProd = await request(server).get('/products').expect(401);
    expect(unauthProd.body.statusCode).toBe(401);
    expect(unauthProd.body.path).toBe('/products');
    expect(unauthProd.body.timestamp).toBeTypeOf('string');

    await request(server).get('/categories').expect(401);

    // Modified token -> 401
    await request(server)
      .get('/products')
      .set('Authorization', `Bearer ${token}x`)
      .expect(401);

    // Helmet & CORS headers on protected endpoint
    const catListRes = await request(server)
      .get('/categories')
      .set('Origin', 'http://localhost:5173')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(catListRes.headers['x-content-type-options']).toBe('nosniff');
    expect(catListRes.headers['x-powered-by']).toBeUndefined();
    expect(catListRes.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );

    // Create Category -> 201
    const catRes = await request(server)
      .post('/categories')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Elektronik' })
      .expect(201);
    const categoryId = catRes.body.id as string;

    // Create Product -> 201
    const prodRes = await request(server)
      .post('/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Mouse Wireless',
        description: 'Ergonomis',
        price: 150000,
        stock: 3,
        categoryId,
      })
      .expect(201);
    const productId = prodRes.body.id as string;

    // Filter products by search, categoryId, lowStock -> 200
    const filteredRes = await request(server)
      .get(`/products?search=Mouse&categoryId=${categoryId}&lowStock=true`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(filteredRes.body).toHaveLength(1);

    // Update product -> 200
    const updatedRes = await request(server)
      .patch(`/products/${productId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ stock: 20 })
      .expect(200);
    expect(updatedRes.body.stock).toBe(20);

    // Delete product -> 204
    await request(server)
      .delete(`/products/${productId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    // Delete category -> 204
    await request(server)
      .delete(`/categories/${categoryId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(204);

    // Deleted user in DB -> token rejected with 401
    prismaMock.__users.length = 0;
    await request(server)
      .get('/products')
      .set('Authorization', `Bearer ${token}`)
      .expect(401);
  });

  it('enforces global rate limiting (10 requests/min -> 11th returns 429)', async () => {
    const { app: rateApp } = await buildTestApp();
    try {
      const server = rateApp.getHttpServer();
      for (let i = 1; i <= 10; i++) {
        await request(server)
          .post('/auth/login')
          .send({ email: 'budi@example.com', password: 'salah-total' })
          .expect(401);
      }
      await request(server)
        .post('/auth/login')
        .send({ email: 'budi@example.com', password: 'salah-total' })
        .expect(429);
    } finally {
      await rateApp.close();
    }
  });
});
