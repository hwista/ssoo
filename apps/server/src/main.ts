import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Logger, ValidationPipe, type ArgumentMetadata } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { Request, Response, NextFunction } from 'express';
import helmet from 'helmet';
import { AppModule } from './app.module.js';
import { normalizeLegacyBmsIdentity, normalizeLegacyBmsInput, normalizeLegacyBmsRequestUrl } from './common/compatibility/bms-identity.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // #3: 웹 앱(Next) 컨테이너가 같은 내부망에서 전달한 X-Forwarded-For만 신뢰해 req.ip를 클라이언트 주소로 둔다.
  // 요청 IP 기준 한도(ThrottlerGuard)가 프록시 주소 하나를 모든 사용자가 함께 쓰지 않게 한다.
  app.set('trust proxy', 'loopback, linklocal, uniquelocal');
  const logger = new Logger('Bootstrap');
  // SIGTERM(컨테이너 중지)에서 onModuleDestroy를 실행한다: DMS 협업 상태 저장, 타이머·DB 연결 정리.
  app.enableShutdownHooks();

  app.use((request: Request, _response: Response, next: NextFunction) => {
    request.url = normalizeLegacyBmsRequestUrl(request.url);
    const issuedApp = request.headers['x-ssoo-app'];
    if (typeof issuedApp === 'string') request.headers['x-ssoo-app'] = normalizeLegacyBmsIdentity(issuedApp);
    next();
  });

  // API는 HTML 화면을 제공하지 않으므로 helmet 기본 CSP를 켠다. DMS 첨부 응답은 자체 CSP로 덮어쓴다.
  app.use(helmet({
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  }));

  const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000,http://localhost:3001,http://localhost:3002,http://localhost:3003,http://localhost:3004')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  // CORS 설정 (개발 환경)
  app.enableCors({
    origin: corsOrigins,
    credentials: true,
  });

  // API 전역 프리픽스
  app.setGlobalPrefix('api');

  // Global Validation Pipe
  app.useGlobalPipes(
    { transform: (value: unknown, metadata: ArgumentMetadata) => normalizeLegacyBmsInput(value, metadata.data) },
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: {
        enableImplicitConversion: true,
      },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('SSOO API')
    .setDescription('SSOO API Reference')
    .setVersion('1.0.0')
    .addBearerAuth()
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);
  const httpAdapter = app.getHttpAdapter().getInstance();
  httpAdapter.get('/api/openapi.json', (_req: Request, res: Response) => {
    res.json(swaggerDocument);
  });

  const port = process.env.PORT || 4000;
  await app.listen(port);

  logger.log(`Server is running on http://localhost:${port}`);
}

bootstrap();
