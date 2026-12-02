import { LevelDefinitionMother } from './level-definition.mother';

export interface RegisterBody {
  email: string;
  username: string;
  password: string;
}

export interface ProgressBody {
  gameId: string;
  bestScore: number;
  levels: { levelId: string; completed: boolean; best: number; stars: number }[];
}

export interface ResultBody {
  gameId: string;
  levelId?: string;
  outcome: 'inProgress' | 'victory' | 'defeat';
  score: number;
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

  /** A push body: one entry for `gameId` with one completed level. */
  static progress(gameId: string, overrides: Partial<ProgressBody> = {}): ProgressBody[] {
    return [
      {
        gameId,
        bestScore: 120,
        levels: [{ levelId: `${gameId}-01`, completed: true, best: 120, stars: 2 }],
        ...overrides,
      },
    ];
  }

  /** A finished endless-game result: valid for Lines and Merge. */
  static result(gameId: string, overrides: Partial<ResultBody> = {}): ResultBody {
    return { gameId, outcome: 'defeat', score: 100, ...overrides };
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
