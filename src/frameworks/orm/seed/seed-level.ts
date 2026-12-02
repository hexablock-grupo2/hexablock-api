/** A level as plain seed data, before it becomes a `LevelDefinition`. */
export interface SeedLevel {
  readonly levelId: string;
  readonly gameId: string;
  readonly order: number;
  readonly schemaVersion: number;
  readonly section: unknown;
}

export const SEED_SCHEMA_VERSION = 1;
