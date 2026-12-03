import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

@Entity({ name: 'leaderboard_scores' })
export class LeaderboardScoreEntity {
  @PrimaryGeneratedColumn()
  id!: number;

  @Column({ name: 'user_id', type: 'varchar' })
  userId!: string;

  @Column({ type: 'varchar' })
  player!: string;

  @Index()
  @Column({ name: 'game_id', type: 'varchar' })
  gameId!: string;

  @Column({ name: 'level_id', type: 'varchar', nullable: true })
  levelId!: string | null;

  @Column({ type: 'int', nullable: true })
  score!: number | null;

  @Column({ type: 'int', nullable: true })
  stars!: number | null;

  @Column({ type: 'varchar' })
  outcome!: string;

  @Column()
  at!: Date;
}
