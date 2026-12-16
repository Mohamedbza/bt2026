import { Injectable, Logger } from '@nestjs/common';
import { env } from '../config/env';

/** Expo push (works for both iOS and Android builds of the React Native app). */
@Injectable()
export class PushService {
  private readonly log = new Logger('Push');

  async send(tokens: string[], title: string, body: string, data?: Record<string, unknown>) {
    const valid = tokens.filter((t) => t.startsWith('ExponentPushToken[') || t.startsWith('ExpoPushToken['));
    if (!valid.length || env().NODE_ENV === 'test') return;
    for (let i = 0; i < valid.length; i += 100) {
      const res = await fetch('https://exp.host/--/api/v2/push/send', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(env().EXPO_ACCESS_TOKEN ? { authorization: `Bearer ${env().EXPO_ACCESS_TOKEN}` } : {}),
        },
        body: JSON.stringify(valid.slice(i, i + 100).map((to) => ({ to, title, body, data, sound: 'default' }))),
      });
      if (!res.ok) this.log.warn(`expo push failed: ${res.status}`);
    }
  }
}
