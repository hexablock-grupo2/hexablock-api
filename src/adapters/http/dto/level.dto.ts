import { ApiProperty } from '@nestjs/swagger';
import { IsDefined, IsInt, IsString, Max, Min } from 'class-validator';
import { INT32_MAX } from './score-limit';

const FIT_SECTION_EXAMPLE = {
  figure: [
    { q: 0, r: 0 },
    { q: 1, r: 0 },
  ],
  pieces: [{ id: 'p1', cells: [{ q: 0, r: 0 }] }],
  thresholds: { maxMoves: 6, maxTimeMs: 70000 },
};

export class LevelDto {
  @ApiProperty({ example: 'hexa-fit-01' })
  levelId!: string;

  @ApiProperty({ example: 'hexa-fit' })
  gameId!: string;

  @ApiProperty({ example: 1, minimum: 1 })
  order!: number;

  @ApiProperty({ example: 1, description: 'Only version 1 is supported.' })
  schemaVersion!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: FIT_SECTION_EXAMPLE,
    description:
      'The variant-specific content: Fit {figure, pieces, thresholds}, Sort {radius, goals, colors}.',
  })
  section!: unknown;
}

export class PutLevelRequestDto {
  @ApiProperty({ example: 'hexa-fit', description: 'Must equal the gameId in the path.' })
  @IsString()
  gameId!: string;

  @ApiProperty({
    example: 16,
    minimum: 1,
    maximum: INT32_MAX,
    description: 'Unique inside the game.',
  })
  @IsInt()
  @Min(1)
  @Max(INT32_MAX)
  order!: number;

  @ApiProperty({ example: 1, maximum: INT32_MAX })
  @IsInt()
  @Max(INT32_MAX)
  schemaVersion!: number;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    example: FIT_SECTION_EXAMPLE,
    description: 'Checked by the validator of the game.',
  })
  @IsDefined()
  section!: unknown;
}
