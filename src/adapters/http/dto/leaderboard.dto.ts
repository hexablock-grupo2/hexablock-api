import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { MAX_SCORE } from './score-limit';

export const OUTCOMES = ['inProgress', 'victory', 'defeat'] as const;

export class LeaderboardEntryDto {
  @ApiProperty({ example: 1, minimum: 1 })
  rank!: number;

  @ApiProperty({ example: 'ana_01' })
  player!: string;

  @ApiProperty({ example: 320, minimum: 0 })
  score!: number;
}

export class LeaderboardQueryDto {
  @ApiPropertyOptional({
    example: 'hexa-fit-01',
    description: 'Ranks one level. Without it the overall board of the game is returned.',
  })
  @IsOptional()
  @IsString()
  levelId?: string;

  @ApiPropertyOptional({ example: 10, default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SubmitResultRequestDto {
  @ApiProperty({ example: 'hexa-fit', description: 'Must equal the gameId in the path.' })
  @IsString()
  gameId!: string;

  @ApiPropertyOptional({
    example: 'hexa-fit-01',
    description: 'Required for Fit and Sort, absent for Lines and Merge.',
  })
  @IsOptional()
  @IsString()
  levelId?: string;

  @ApiProperty({ enum: OUTCOMES, example: 'victory' })
  @IsIn(OUTCOMES)
  outcome!: (typeof OUTCOMES)[number];

  @ApiProperty({ example: 320, minimum: 0, maximum: MAX_SCORE })
  @IsInt()
  @Min(0)
  @Max(MAX_SCORE)
  score!: number;

  @ApiPropertyOptional({ example: 3, minimum: 0, maximum: 3, description: 'Hexa Fit only.' })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(3)
  stars?: number;
}
