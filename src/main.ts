import { loadConfig } from './frameworks/config/app-config';
import { createApp } from './frameworks/nest/create-app';

async function bootstrap(): Promise<void> {
  const config = loadConfig();
  const app = await createApp(config);
  app.enableShutdownHooks();
  await app.listen(config.port);
}

void bootstrap();
