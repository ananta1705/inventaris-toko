import { INestApplication, ValidationPipe } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import type { RequestHandler } from 'express';
import * as helmetModule from 'helmet';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter.js';
import { buildCorsOptions } from '../src/config/cors.config.js';

describe('App (e2e smoke)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    // main.ts TIDAK ikut dijalankan: pasang ulang konfigurasi globalnya
    type HelmetFactory = () => RequestHandler;
    const rawHelmet = helmetModule as unknown as { default?: unknown };
    const helmet: HelmetFactory =
      typeof rawHelmet.default === 'function'
        ? (rawHelmet.default as HelmetFactory)
        : (helmetModule as unknown as HelmetFactory);
    app.use(helmet());
    app.enableCors(buildCorsOptions(process.env.CORS_ORIGIN));
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('aplikasi berhasil start & rute yang tidak ada -> 404 berformat filter', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(404);

    expect(res.body.statusCode).toBe(404);
    expect(res.body.path).toBe('/');
    expect(res.body.timestamp).toEqual(expect.any(String));
  });

  it('GET /health -> 200 dengan status ok dan database up', async () => {
    const res = await request(app.getHttpServer()).get('/health').expect(200);

    expect(res.body).toEqual({
      status: 'ok',
      database: 'up',
      timestamp: expect.any(String),
    });
  });

  it('OPTIONS /products dari origin yang diizinkan -> 204 dengan header CORS dan Authorization', async () => {
    const res = await request(app.getHttpServer())
      .options('/products')
      .set('Origin', 'http://localhost:5173')
      .set('Access-Control-Request-Method', 'GET')
      .set('Access-Control-Request-Headers', 'authorization,content-type')
      .expect(204);

    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
    expect(String(res.headers['access-control-allow-headers'])).toMatch(
      /authorization/i,
    );
  });

  it('GET /health dari origin yang diizinkan menyertakan Access-Control-Allow-Origin', async () => {
    const res = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);

    expect(res.headers['access-control-allow-origin']).toBe(
      'http://localhost:5173',
    );
  });

  it('GET /health dari origin tidak tepercaya tidak menyertakan Access-Control-Allow-Origin', async () => {
    const res = await request(app.getHttpServer())
      .get('/health')
      .set('Origin', 'https://untrusted-origin.example.com')
      .expect(200);

    expect(res.headers['access-control-allow-origin']).toBeUndefined();
  });
});
