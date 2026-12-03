import { Column, Entity, PrimaryColumn } from 'typeorm';

/** One level record inside a stored progress row. */
export interface StoredLevelProgress {
  levelId: string;
  completed: boolean;
  best: number | null;
  stars: number;
}

@Entity({ name: 'progress' })
export class ProgressEntity {
  @PrimaryColumn({ name: 'user_id', type: 'varchar' })
  userId!: string;

  @PrimaryColumn({ name: 'game_id', type: 'varchar' })
  gameId!: string;

  @Column({ name: 'best_score', type: 'int', nullable: true })
  bestScore!: number | null;

  @Column({ type: 'simple-json' })
  levels!: StoredLevelProgress[];
}
