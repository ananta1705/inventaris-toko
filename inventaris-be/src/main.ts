import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import * as helmetModule from 'helmet';
import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { buildCorsOptions } from './config/cors.config.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  const config = app.get(ConfigService);

  const trustProxyRaw = config.get<string>('TRUST_PROXY');
  const nodeEnv = config.get<string>('NODE_ENV');
  const shouldTrustProxy =
    trustProxyRaw === 'true' ||
    (trustProxyRaw !== 'false' && nodeEnv === 'production');
  if (shouldTrustProxy) {
    app.set('trust proxy', 1);
  }

  const helmet =
    typeof helmetModule.default === 'function'
      ? helmetModule.default
      : (helmetModule as unknown as typeof helmetModule.default);
  app.use(helmet());
  app.enableCors(buildCorsOptions(config.get<string>('CORS_ORIGIN')));
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());

  const port = Number(config.get<string>('PORT') ?? 3001);
  if (process.env.VERCEL) {
    await app.listen(port);
    return;
  }
  const host = config.get<string>('HOST') ?? '0.0.0.0';
  await app.listen(port, host);
}
bootstrap();
