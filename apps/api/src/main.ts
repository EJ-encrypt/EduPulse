import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';

const DEFAULT_CORS_ORIGINS = ['http://localhost:3001'];

/** Comma-separated list, e.g. "https://app.example.com,http://192.168.1.20:3001". */
function corsOrigins(): string[] {
  const configured = (process.env.CORS_ORIGINS ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  return configured.length ? configured : DEFAULT_CORS_ORIGINS;
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Past-question uploads can hold a few hundred questions.
  app.useBodyParser('json', { limit: '2mb' });

  // Behind a hosting platform's load balancer every request appears to come
  // from the proxy. Trusting it makes req.ip the real client address, which
  // the rate limiter depends on. Set TRUST_PROXY to the number of proxy hops
  // (usually 1). Leave it unset when the API is reached directly.
  const trustProxy = Number(process.env.TRUST_PROXY);
  if (Number.isInteger(trustProxy) && trustProxy > 0) {
    app.set('trust proxy', trustProxy);
  }

  app.use(helmet());
  app.use(cookieParser());

  app.enableCors({
    origin: corsOrigins(),
    credentials: true,
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // HOST=127.0.0.1 keeps the API private to the server machine when the web
  // app proxies to it (local school setup). Unset, it listens on all
  // interfaces, as hosting platforms expect.
  const port = process.env.PORT ?? 3000;
  if (process.env.HOST) {
    await app.listen(port, process.env.HOST);
  } else {
    await app.listen(port);
  }
}

void bootstrap();
