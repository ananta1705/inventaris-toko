import { ConfigService } from '@nestjs/config';
import { createConfiguredApp } from './app-factory.js';

async function bootstrap() {
  const app = await createConfiguredApp();
  const config = app.get(ConfigService);

  const port = Number(config.get<string>('PORT') ?? 3001);
  if (process.env.VERCEL) {
    await app.listen(port);
    return;
  }
  const host = config.get<string>('HOST') ?? '0.0.0.0';
  await app.listen(port, host);
}
bootstrap();
