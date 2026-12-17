import 'reflect-metadata';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { env } from './config/env';

export async function createApp() {
  const app = await NestFactory.create(AppModule, { logger: env().NODE_ENV === 'test' ? ['error'] : undefined });
  app.use(helmet());
  const origins = env().CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean);
  app.enableCors({ origin: origins, credentials: false });
  app.setGlobalPrefix('v1', { exclude: ['health'] });
  app.enableShutdownHooks();
  return app;
}

async function bootstrap() {
  const app = await createApp();
  if (env().NODE_ENV === 'development') {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().setTitle('Business Titans API').setVersion('1.0').addBearerAuth().build(),
    );
    SwaggerModule.setup('docs', app, doc);
  }
  await app.listen(env().PORT);
  new Logger('Bootstrap').log(`API listening on :${env().PORT}`);
}

if (require.main === module) void bootstrap();
