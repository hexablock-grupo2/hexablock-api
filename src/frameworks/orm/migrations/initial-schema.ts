import { ColumnType, MigrationInterface, QueryRunner, Table, TableIndex } from 'typeorm';

/**
 * Creates the four tables exactly as the entities define them: columns, primary keys, unique
 * columns and the `game_id` indexes. Column types are asked from the running driver, so the same
 * migration works on PostgreSQL and SQLite. Constraint and index names come from the naming
 * strategy, as with `synchronize`.
 */
export class InitialSchema1796169600000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    const type = (column: ColumnType) =>
      queryRunner.dataSource.driver.normalizeType({ type: column });
    const text = type('varchar');
    const int = type('int');
    const json = type('simple-json');
    const date = type(Date);

    await queryRunner.createTable(
      new Table({
        name: 'users',
        columns: [
          { name: 'id', type: text, isPrimary: true },
          { name: 'email', type: text, isUnique: true },
          { name: 'username', type: text, isUnique: true },
          { name: 'password_hash', type: text },
          { name: 'role', type: text },
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'progress',
        columns: [
          { name: 'user_id', type: text, isPrimary: true },
          { name: 'game_id', type: text, isPrimary: true },
          { name: 'best_score', type: int, isNullable: true },
          { name: 'levels', type: json },
        ],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'leaderboard_scores',
        columns: [
          {
            name: 'id',
            type: int,
            isPrimary: true,
            isGenerated: true,
            generationStrategy: 'increment',
          },
          { name: 'user_id', type: text },
          { name: 'player', type: text },
          { name: 'game_id', type: text },
          { name: 'level_id', type: text, isNullable: true },
          { name: 'score', type: int, isNullable: true },
          { name: 'stars', type: int, isNullable: true },
          { name: 'outcome', type: text },
          { name: 'at', type: date },
        ],
        indices: [new TableIndex({ columnNames: ['game_id'] })],
      }),
    );

    await queryRunner.createTable(
      new Table({
        name: 'level_definitions',
        columns: [
          { name: 'level_id', type: text, isPrimary: true },
          { name: 'game_id', type: text },
          { name: 'position', type: int },
          { name: 'schema_version', type: int },
          { name: 'section', type: json },
        ],
        indices: [new TableIndex({ columnNames: ['game_id'] })],
      }),
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    for (const table of ['level_definitions', 'leaderboard_scores', 'progress', 'users']) {
      await queryRunner.dropTable(table);
    }
  }
}
