import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  Min,
  ValidateNested,
} from 'class-validator';
import { INT32_MAX } from './score-limit';

/** Most level records one progress entry may carry. */
export const MAX_LEVELS_PER_ENTRY = 100;

/**
 * Most entries one `PUT /progress` may carry. A game may appear only once, so four are enough
 * today; the margin lets new variants ship without changing this bound.
 */
export const MAX_PROGRESS_ENTRIES = 16;

export class LevelProgressDto {
  @ApiProperty({ example: 'hexa-fit-01' })
  @IsString()
  levelId!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  completed!: boolean;

  @ApiPropertyOptional({
    example: 320,
    minimum: 0,
    maximum: INT32_MAX,
    nullable: true,
    description: 'Null or absent for games without points.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT32_MAX)
  best?: number | null;

  @ApiProperty({ example: 3, minimum: 0, maximum: 3 })
  @IsInt()
  @Min(0)
  @Max(3)
  stars!: number;
}

export class ProgressDto {
  @ApiProperty({ example: 'hexa-fit' })
  @IsString()
  gameId!: string;

  @ApiPropertyOptional({
    example: 320,
    minimum: 0,
    maximum: INT32_MAX,
    nullable: true,
    description: 'Null or absent for games without points.',
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(INT32_MAX)
  bestScore?: number | null;

  @ApiProperty({
    type: [LevelProgressDto],
    maxItems: MAX_LEVELS_PER_ENTRY,
    description: 'Only stored levels of this game; empty for games without levels.',
  })
  @IsArray()
  @ArrayMaxSize(MAX_LEVELS_PER_ENTRY)
  @ValidateNested({ each: true })
  @Type(() => LevelProgressDto)
  levels!: LevelProgressDto[];
}
