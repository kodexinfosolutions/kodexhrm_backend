import 'reflect-metadata';
import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe } from '@nestjs/common';
import { ensureUploadDirs } from './utils/ensure-upload-dirs';
import { join } from 'path';
import { NestExpressApplication } from '@nestjs/platform-express';
import { json, urlencoded, Request, Response, NextFunction } from 'express';
import { gzip } from 'zlib';

async function bootstrap() {
  if (!process.env.JWT_SECRET) {
    throw new Error('FATAL: JWT_SECRET environment variable is required.');
  }
  ensureUploadDirs();
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Allow larger base64 payloads for admin document assets (seal/signature uploads).
  app.use(json({ limit: '15mb' }));
  app.use(urlencoded({ extended: true, limit: '15mb' }));

  // Zero-dependency gzip compression for JSON/text responses >= 1 KB
  app.use((req: Request, res: Response, next: NextFunction) => {
    const acceptEncoding = String(req.headers['accept-encoding'] || '');
    if (!acceptEncoding.includes('gzip')) {
      return next();
    }
    const origSend = res.send.bind(res);
    res.send = ((body?: any) => {
      if (
        res.headersSent ||
        res.getHeader('Content-Encoding') ||
        body === undefined ||
        body === null
      ) {
        return origSend(body);
      }
      const isBuffer = Buffer.isBuffer(body);
      const isString = typeof body === 'string';
      if (!isBuffer && !isString) {
        return origSend(body);
      }
      const raw = isBuffer ? body : Buffer.from(body, 'utf8');
      if (raw.length < 1024) {
        return origSend(body);
      }
      gzip(raw, (err, compressed) => {
        if (err || res.headersSent) {
          return origSend(body);
        }
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.removeHeader('Content-Length');
        return origSend(compressed);
      });
      return res;
    }) as Response['send'];
    next();
  });

  // CORS configuration for local development and Cloudflare Pages frontend
  const allowedOrigins = process.env.CORS_ORIGINS
    ? process.env.CORS_ORIGINS.split(',').map((o) => o.trim())
    : ['http://localhost:5173', 'http://localhost:5174'];

  app.enableCors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        allowedOrigins.includes('*') ||
        /\.pages\.dev$/.test(origin) || // Allow Cloudflare Pages preview/production domains
        /\.vercel\.app$/.test(origin) // Allow Vercel preview/production domains
      ) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV === 'production') {
        return callback(new Error(`Origin ${origin} not allowed by CORS`), false);
      }
      return callback(null, true); // Local dev fallback
    },
    credentials: true,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE,OPTIONS',
    allowedHeaders: 'Content-Type,Accept,Authorization,X-Requested-With',
  });

  app.setGlobalPrefix('erp/api');
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/erp/api/uploads/',
  });
  app.useStaticAssets(process.env.STAFF_DOCS_PATH || join(process.cwd(), 'uploads/staff_documents'), {
    prefix: '/erp/api/staff_documents/',
  });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  const port = process.env.PORT || 3000;
  await app.listen(port, '0.0.0.0');
}
bootstrap();
