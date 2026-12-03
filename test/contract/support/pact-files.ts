import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

/** The absolute paths of the `*.json` pacts in `dir`, sorted; other files are ignored. */
export function listPactFiles(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
    .map((entry) => join(dir, entry.name))
    .sort();
}

/** The message of the loud skip shown when no consumer pact exists in `dir`. */
export function noPactMessage(dir: string): string {
  return `No consumer pact found in ${dir}: copy the app's pact there so the contract is verified.`;
}
