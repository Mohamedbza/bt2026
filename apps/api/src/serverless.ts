import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApp } from './main';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;
let ready: Promise<Handler> | undefined;

/**
 * Vercel function entry (api/index.js). The Nest app is built once per warm instance and
 * reused across requests.
 */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  ready ??= createApp().then(async (app) => {
    await app.init();
    return app.getHttpAdapter().getInstance() as Handler;
  });
  try {
    (await ready)(req, res);
  } catch (e) {
    ready = undefined; // let the next request retry a failed cold start
    throw e;
  }
}
