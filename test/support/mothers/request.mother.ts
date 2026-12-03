import { LevelDefinitionMother } from './level-definition.mother';

export interface RegisterBody {
  email: string;
  username: string;
  password: string;
}

export interface LevelProgressBody {
  levelId: string;
  completed: boolean;
  best?: number | null;
  stars: number;
}

export interface ProgressBody {
  gameId: string;
  bestScore?: number | null;
  levels: LevelProgressBody[];
}

/** The first seeded level ids of each game; endless games have none. */
const SEEDED_LEVEL_IDS: Readonly<Record<string, readonly string[]>> = {
  'hexa-lines': [],
  'hexa-fit': ['hexa-fit-01', 'hexa-fit-02'],
  'hexa-sort': ['hexa-sort-01', 'hexa-sort-02'],
  'hexa-merge': [],
};

export interface ResultBody {
  gameId: string;
  levelId?: string;
  outcome: 'inProgress' | 'victory' | 'defeat';
  score?: number | null;
  stars?: number;
}

export interface LevelBody {
  gameId: string;
  order: number;
  schemaVersion: number;
  section: unknown;
}

/** Valid HTTP request bodies. Each method takes overrides; invalid data gets a named method. */
export class RequestMother {
  static readonly PASSWORD = 'correct-horse-battery';

  static register(overrides: Partial<RegisterBody> = {}): RegisterBody {
    return {
      email: 'ana@example.com',
      username: 'ana_01',
      password: RequestMother.PASSWORD,
      ...overrides,
    };
  }

  /** The credentials of `register()` with the same overrides. */
  static login(overrides: Partial<RegisterBody> = {}): { email: string; password: string } {
    const { email, password } = RequestMother.register(overrides);
    return { email, password };
  }

  /** A push body: one entry for `gameId` with its first seeded level completed (none if endless). */
  static progress(gameId: string, overrides: Partial<ProgressBody> = {}): ProgressBody[] {
    return [
      {
        gameId,
        bestScore: 120,
        levels: RequestMother.levels(gameId, { completed: true, best: 120, stars: 2 }),
        ...overrides,
      },
    ];
  }

  /** Invalid: `levels` is one object instead of a list. */
  static progressWithLevelsAsObject(gameId: string): unknown[] {
    const [entry] = RequestMother.progress(gameId);
    return [{ ...entry, levels: { levelId: `${gameId}-01`, completed: true, best: 1, stars: 0 } }];
  }

  /** Invalid: `count` entries of the same game, more than any body may hold. */
  static progressWithEntries(count: number, gameId = 'hexa-lines'): ProgressBody[] {
    return Array.from({ length: count }, () => RequestMother.progress(gameId)[0]);
  }

  /**
   * Level records for the seeded levels of `gameId`, in order: the first record goes to the first
   * level, and so on. Endless games get an empty list.
   */
  static levels(gameId: string, ...records: Omit<LevelProgressBody, 'levelId'>[]) {
    return (SEEDED_LEVEL_IDS[gameId] ?? [])
      .slice(0, records.length)
      .map((levelId, index): LevelProgressBody => ({ levelId, ...records[index] }));
  }

  /** A finished endless-game result: valid for Lines and Merge. */
  static result(gameId: string, overrides: Partial<ResultBody> = {}): ResultBody {
    return { gameId, outcome: 'defeat', score: 100, ...overrides };
  }

  /** A Hexa Fit victory on the first seeded level: stars, no score. */
  static fitResult(overrides: Partial<ResultBody> = {}): ResultBody {
    return {
      gameId: 'hexa-fit',
      levelId: 'hexa-fit-01',
      outcome: 'victory',
      stars: 3,
      ...overrides,
    };
  }

  /** A valid Hexa Fit level body (the section of `LevelDefinitionMother`). */
  static level(overrides: Partial<LevelBody> = {}): LevelBody {
    return {
      gameId: 'hexa-fit',
      order: 16,
      schemaVersion: 1,
      section: LevelDefinitionMother.fitSection(),
      ...overrides,
    };
  }
}
