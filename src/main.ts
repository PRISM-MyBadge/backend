import { default as helmet } from 'helmet';
import { join } from 'node:path';

import { ValidationPipe } from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import { ConfigService } from '@nestjs/config';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

import { AppModule } from './app.module.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { ResponseInterceptor } from './common/interceptors/response.interceptor.js';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  const configService = app.get(ConfigService);

  // Global API prefix
  app.setGlobalPrefix('api');

  // Security headers
  app.use(helmet());

  // Request validation
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  // Response interceptor
  app.useGlobalInterceptors(new ResponseInterceptor(app.get(Reflector)));

  // Global exception filter
  app.useGlobalFilters(new HttpExceptionFilter());

  // CORS
  app.enableCors({
    origin: true,
    credentials: true,
  });

  // Serve static files
  app.useStaticAssets(join(process.cwd(), 'uploads'), {
    prefix: '/uploads/',
    setHeaders: (response) => {
      response.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    },
  });

  // Swagger
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Prism API')
    .setDescription(
      'Prism employee identity verification SaaS API, powered by MyBadge.',
    )
    .setVersion('1.0')
    .addBearerAuth(
      {
        type: 'http',
        scheme: 'bearer',
        bearerFormat: 'JWT',
        description: 'Enter your access token',
      },
      'access-token',
    )
    .build();

  const swaggerDocument = SwaggerModule.createDocument(app, swaggerConfig);

  for (const path of Object.values(swaggerDocument.paths)) {
    for (const operation of Object.values(path)) {
      if (operation && typeof operation === 'object') {
        operation.security = [
          {
            'access-token': [],
          },
        ];
      }
    }
  }

  SwaggerModule.setup('api-docs', app, swaggerDocument);

  const port = configService.get<number>('PORT') ?? 3000;

  await app.listen(port);
}

void bootstrap();
