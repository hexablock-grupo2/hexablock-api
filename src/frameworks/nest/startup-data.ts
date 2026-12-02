import { AppConfig } from '../config/app-config';
import { seedLevels } from '../orm/seed/seed-levels';
import { Email } from '../../domain/users/email';
import { UserId } from '../../domain/users/user-id';
import { Username } from '../../domain/users/username';
import { Composition } from './composition';

/** The username of the admin created from `ADMIN_EMAIL`. */
const ADMIN_USERNAME = 'admin';

/**
 * Fills the database at startup: the level seed, and the admin user when `ADMIN_EMAIL` and
 * `ADMIN_PASSWORD` are set. Both steps are idempotent.
 */
export async function seedStartupData(composition: Composition, config: AppConfig): Promise<void> {
  await seedLevels(composition.levels);
  if (config.adminEmail === undefined || config.adminPassword === undefined) return;

  const email = Email.create(config.adminEmail);
  if (email.isErr()) throw new Error('ADMIN_EMAIL is not a valid email');
  if ((await composition.users.findByEmail(email.value)).isPresent()) return;

  await composition.users.save({
    id: UserId.create(composition.ids.next()).getOrThrow(),
    email: email.value,
    username: Username.create(ADMIN_USERNAME).getOrThrow(),
    passwordHash: await composition.hasher.hash(config.adminPassword),
    role: 'admin',
  });
}
