import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsInt, IsString, Max, Min, ValidateNested } from 'class-validator';

export class LevelProgressDto {
  @ApiProperty({ example: 'hexa-fit-01' })
  @IsString()
  levelId!: string;

  @ApiProperty({ example: true })
  @IsBoolean()
  completed!: boolean;

  @ApiProperty({ example: 320, minimum: 0 })
  @IsInt()
  @Min(0)
  best!: number;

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

  @ApiProperty({ example: 320, minimum: 0 })
  @IsInt()
  @Min(0)
  bestScore!: number;

  @ApiProperty({ type: [LevelProgressDto] })
  @ValidateNested({ each: true })
  @Type(() => LevelProgressDto)
  levels!: LevelProgressDto[];
}
