import { Column, Entity, Index, PrimaryColumn } from 'typeorm';

@Entity({ name: 'level_definitions' })
export class LevelDefinitionEntity {
  @PrimaryColumn({ name: 'level_id', type: 'varchar' })
  levelId!: string;

  @Index()
  @Column({ name: 'game_id', type: 'varchar' })
  gameId!: string;

  /** Stores the level `order`; `order` itself is a reserved SQL word. */
  @Column({ type: 'int' })
  position!: number;

  @Column({ name: 'schema_version', type: 'int' })
  schemaVersion!: number;

  @Column({ type: 'simple-json' })
  section!: unknown;
}
