import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

/** Swagger UI is served at `/docs` and the OpenAPI JSON at `/docs-json`. */
export const SWAGGER_UI_PATH = 'docs';
export const SWAGGER_JSON_PATH = 'docs-json';

export function setupSwagger(app: INestApplication): void {
  const options = new DocumentBuilder()
    .setTitle('HexaBlock API')
    .setDescription(
      'REST API of the HexaBlock Suite. Errors always use { error: { code, message, details } }.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();
  SwaggerModule.setup(SWAGGER_UI_PATH, app, SwaggerModule.createDocument(app, options), {
    jsonDocumentUrl: SWAGGER_JSON_PATH,
  });
}
