import { GameId } from '../../../src/domain/shared/game-id';
import { LevelId } from '../../../src/domain/shared/level-id';
import { LevelDefinition } from '../../../src/domain/levels/level-definition';

/** Plain values for the level fields. */
export interface LevelDefinitionOverrides {
  id?: string;
  order?: number;
  schemaVersion?: number;
  section?: unknown;
}

interface RawCell {
  q: number;
  r: number;
}

export class LevelDefinitionMother {
  /** A valid Fit section: a 4-cell figure covered by two 2-cell pieces. */
  static fitSection() {
    return {
      figure: [
        { q: 0, r: 0 },
        { q: 1, r: 0 },
        { q: 0, r: 1 },
        { q: 1, r: 1 },
      ],
      pieces: [
        {
          id: 'p1',
          cells: [
            { q: 0, r: 0 },
            { q: 1, r: 0 },
          ],
        },
        {
          id: 'p2',
          cells: [
            { q: 0, r: 0 },
            { q: 0, r: 1 },
          ],
        },
      ],
      thresholds: { maxMoves: 10, maxTimeMs: 60000 },
    };
  }

  /** A valid Sort section: radius 2, one goal, all six colours. */
  static sortSection() {
    return {
      radius: 2,
      goals: 1,
      colors: ['red', 'orange', 'yellow', 'green', 'blue', 'purple'],
    };
  }

  static validFit(overrides: LevelDefinitionOverrides = {}): LevelDefinition {
    return LevelDefinitionMother.build('hexa-fit', 'hexa-fit-01', {
      section: LevelDefinitionMother.fitSection(),
      ...overrides,
    });
  }

  /** A Fit level whose pieces cover `delta` more cells than the figure (less if negative). L55. */
  static fitWithAreaMismatch(delta = 1): LevelDefinition {
    const section = LevelDefinitionMother.fitSection();
    const lastPiece = section.pieces[section.pieces.length - 1];
    if (delta > 0) {
      const extra: RawCell[] = Array.from({ length: delta }, (_, i) => ({ q: 10 + i, r: 10 }));
      lastPiece.cells.push(...extra);
    } else {
      lastPiece.cells.splice(lastPiece.cells.length + delta, -delta);
    }
    return LevelDefinitionMother.validFit({ section });
  }

  /** A valid Fit level whose section also carries a field no validator knows. */
  static fitWithUnknownField(field = 'evil', value: unknown = 'x'): LevelDefinition {
    return LevelDefinitionMother.validFit({
      section: { ...LevelDefinitionMother.fitSection(), [field]: value },
    });
  }

  static validSort(overrides: LevelDefinitionOverrides = {}): LevelDefinition {
    return LevelDefinitionMother.build('hexa-sort', 'hexa-sort-01', {
      section: LevelDefinitionMother.sortSection(),
      ...overrides,
    });
  }

  /** A level of any game, for tests that only care about its ids; the section is empty. */
  static ofGame(gameId: string, overrides: LevelDefinitionOverrides = {}): LevelDefinition {
    return LevelDefinitionMother.build(gameId, `${gameId}-01`, { section: {}, ...overrides });
  }

  /** A Sort level with a board radius other than 2 (L65). */
  static sortWithRadius(radius: number): LevelDefinition {
    return LevelDefinitionMother.validSort({
      section: { ...LevelDefinitionMother.sortSection(), radius },
    });
  }

  /** A Sort level with no goals (L71). */
  static sortWithoutGoals(): LevelDefinition {
    return LevelDefinitionMother.validSort({
      section: { ...LevelDefinitionMother.sortSection(), goals: 0 },
    });
  }

  private static build(
    gameId: string,
    defaultId: string,
    overrides: LevelDefinitionOverrides,
  ): LevelDefinition {
    return LevelDefinition.create({
      levelId: LevelId.create(overrides.id ?? defaultId).getOrThrow(),
      gameId: GameId.create(gameId).getOrThrow(),
      order: overrides.order ?? 1,
      schemaVersion: overrides.schemaVersion ?? 1,
      section: overrides.section,
    }).getOrThrow();
  }
}
