import type { IncomingMessage, ServerResponse } from 'node:http';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { createConfiguredApp } from './app-factory.js';

let appPromise: Promise<NestExpressApplication> | undefined;

async function getApp(): Promise<NestExpressApplication> {
  if (!appPromise) {
    appPromise = createConfiguredApp()
      .then(async (app) => {
        await app.init();
        return app;
      })
      .catch((error) => {
        appPromise = undefined;
        throw error;
      });
  }
  return appPromise;
}

export async function handler(req: IncomingMessage, res: ServerResponse) {
  const app = await getApp();
  const instance = app.getHttpAdapter().getInstance() as (
    request: IncomingMessage,
    response: ServerResponse,
  ) => void;
  instance(req, res);
}
