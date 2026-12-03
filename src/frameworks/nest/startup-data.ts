import { Optional } from '../../common/optional';
import { AppConfig } from '../config/app-config';
import { seedLevels } from '../orm/seed/seed-levels';
import { Email } from '../../domain/users/email';
import { UserId } from '../../domain/users/user-id';
import { Username } from '../../domain/users/username';
import { Composition } from './composition';

/** The username of the admin created from `ADMIN_EMAIL`. */
const ADMIN_USERNAME = 'admin';

/**
 * Fills the database at startup: the level seed from the JSON files in `LEVELS_DIR`, and the admin user when `ADMIN_EMAIL` and
 * `ADMIN_PASSWORD` are set. Both steps are idempotent. An existing account with that email is
 * never changed: a player is not promoted, only a warning is logged. Throws when the `admin`
 * username already belongs to another email.
 */
export async function seedStartupData(composition: Composition, config: AppConfig): Promise<void> {
  await seedLevels(composition.levels, composition.registry, config.levelsDir);
  if (!config.adminEmail.isPresent() || !config.adminPassword.isPresent()) return;
  const adminPassword = config.adminPassword.value;

  const email = Email.create(config.adminEmail.value);
  if (email.isErr()) throw new Error('ADMIN_EMAIL is not a valid email');

  const existing = await composition.users.findByEmail(email.value);
  if (existing.isPresent()) {
    if (existing.value.role !== 'admin') {
      composition.logger.warn(
        'ADMIN_EMAIL belongs to a player account; it was not promoted',
        Optional.none(),
      );
    }
    return;
  }

  const username = Username.create(ADMIN_USERNAME).getOrThrow();
  if ((await composition.users.findByUsername(username)).isPresent()) {
    throw new Error(
      `Cannot create the admin from ADMIN_EMAIL: the username '${ADMIN_USERNAME}' belongs to ` +
        'another account',
    );
  }

  await composition.users.save({
    id: UserId.create(composition.ids.next()).getOrThrow(),
    email: email.value,
    username,
    passwordHash: await composition.hasher.hash(adminPassword),
    role: 'admin',
  });
}
