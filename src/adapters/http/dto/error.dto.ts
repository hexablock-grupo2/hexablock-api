import { ApiProperty } from '@nestjs/swagger';
import { ErrorCodes } from '../../../application/errors/error-codes';

export class ErrorBodyDto {
  @ApiProperty({ enum: Object.values(ErrorCodes), example: 'unknown-game' })
  code!: string;

  @ApiProperty({ example: "Game 'hexa-foo' is not registered", description: 'For developers.' })
  message!: string;

  @ApiProperty({
    type: 'array',
    items: { type: 'object' },
    example: [],
    description: 'Extra data, for example the broken fields of a request. Often empty.',
  })
  details!: unknown[];
}

/** The body of every error response. */
export class ErrorEnvelopeDto {
  @ApiProperty({ type: ErrorBodyDto })
  error!: ErrorBodyDto;
}
