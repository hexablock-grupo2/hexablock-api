import { DataSource, Repository } from 'typeorm';
import { Optional } from '../../common/optional';
import { ILevelDefinitionRepository } from '../../application/ports/driven/level-definition-repository';
import { LevelDefinition } from '../../domain/levels/level-definition';
import { GameId } from '../../domain/shared/game-id';
import { LevelId } from '../../domain/shared/level-id';
import { LevelDefinitionEntity } from './entities/level-definition.entity';

/**
 * Stores level definitions with TypeORM. Rows were written by this application from validated
 * definitions, so mapping them back with `getOrThrow()` cannot fail unless the database was
 * edited by hand.
 */
export class TypeOrmLevelDefinitionRepository implements ILevelDefinitionRepository {
  private readonly rows: Repository<LevelDefinitionEntity>;

  constructor(dataSource: DataSource) {
    this.rows = dataSource.getRepository(LevelDefinitionEntity);
  }

  async findByGame(gameId: GameId): Promise<LevelDefinition[]> {
    const rows = await this.rows.find({
      where: { gameId: gameId.value },
      order: { position: 'ASC' },
    });
    return rows.map(toDefinition);
  }

  async findById(levelId: LevelId): Promise<Optional<LevelDefinition>> {
    const row = await this.rows.findOneBy({ levelId: levelId.value });
    return Optional.ofNullable(row).map(toDefinition);
  }

  async save(definition: LevelDefinition): Promise<'created' | 'updated'> {
    const existed = await this.rows.existsBy({ levelId: definition.levelId.value });
    await this.rows.save({
      levelId: definition.levelId.value,
      gameId: definition.gameId.value,
      position: definition.order,
      schemaVersion: definition.schemaVersion,
      section: definition.section,
    });
    return existed ? 'updated' : 'created';
  }
}

function toDefinition(row: LevelDefinitionEntity): LevelDefinition {
  return LevelDefinition.create({
    levelId: LevelId.create(row.levelId).getOrThrow(),
    gameId: GameId.create(row.gameId).getOrThrow(),
    order: row.position,
    schemaVersion: row.schemaVersion,
    section: row.section,
  }).getOrThrow();
}
