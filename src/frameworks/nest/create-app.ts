import 'reflect-metadata';
import { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AllExceptionsFilter } from '../../adapters/http/all-exceptions.filter';
import { createValidationPipe } from '../../adapters/http/validation';
import { AppConfig } from '../config/app-config';
import { AppModule } from './app.module';
import { buildComposition, NO_OVERRIDES, Overrides } from './composition';
import { seedStartupData } from './startup-data';
import { setupSwagger } from './swagger';

/**
 * Builds the whole app: database, seed data, use cases, controllers, error filter, validation,
 * CORS and Swagger. Used by `main.ts` and by the tests. Closing the app closes the database.
 */
export async function createApp(
  config: AppConfig,
  overrides: Overrides = NO_OVERRIDES,
): Promise<INestApplication> {
  const composition = await buildComposition(config, overrides);
  try {
    await seedStartupData(composition, config);
  } catch (error) {
    await composition.dataSource.destroy();
    throw error;
  }

  const app = await NestFactory.create(AppModule.register(composition), {
    logger: config.nodeEnv === 'test' ? false : ['log', 'warn', 'error'],
  });
  const express = app.getHttpAdapter().getInstance();
  express.disable('x-powered-by');
  // A strong ETag from a hash of the body; Express answers 304 to a matching If-None-Match.
  express.set('etag', 'strong');

  app.useGlobalPipes(createValidationPipe());
  // Stacks of unexpected errors are logged only outside production.
  app.useGlobalFilters(
    new AllExceptionsFilter(composition.logger, config.nodeEnv !== 'production'),
  );
  // `ETag` is exposed so browser clients can read it for conditional requests.
  if (config.corsOrigins.length > 0) {
    app.enableCors({ origin: [...config.corsOrigins], exposedHeaders: ['ETag'] });
  }
  setupSwagger(app);

  await app.init();
  return app;
}
