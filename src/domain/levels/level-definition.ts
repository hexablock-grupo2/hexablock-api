import { Result } from '../../common/result';
import { GameId } from '../shared/game-id';
import { LevelId } from '../shared/level-id';
import { InvalidLevel } from './invalid-level';

/** The only level format version the server understands. */
export const SUPPORTED_SCHEMA_VERSION = 1;

export interface LevelDefinitionProps {
  readonly levelId: LevelId;
  readonly gameId: GameId;
  readonly order: number;
  readonly schemaVersion: number;
  readonly section: unknown;
}

/**
 * A stored level of a game. `section` holds the variant-specific content; it is checked by that
 * variant's `ILevelSectionValidator`, not here.
 */
export class LevelDefinition {
  private constructor(
    readonly levelId: LevelId,
    readonly gameId: GameId,
    readonly order: number,
    readonly schemaVersion: number,
    readonly section: unknown,
  ) {}

  static create(props: LevelDefinitionProps): Result<LevelDefinition, InvalidLevel> {
    if (!Number.isInteger(props.order) || props.order < 1) {
      return Result.err(
        new InvalidLevel(`order must be an integer of at least 1, got ${props.order}`),
      );
    }
    if (props.schemaVersion !== SUPPORTED_SCHEMA_VERSION) {
      return Result.err(new InvalidLevel(`schema version ${props.schemaVersion} is not supported`));
    }
    return Result.ok(
      new LevelDefinition(
        props.levelId,
        props.gameId,
        props.order,
        props.schemaVersion,
        props.section,
      ),
    );
  }
}
