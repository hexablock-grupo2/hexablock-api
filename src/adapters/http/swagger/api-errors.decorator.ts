import { applyDecorators } from '@nestjs/common';
import { ApiResponse } from '@nestjs/swagger';
import { ErrorCode, ErrorCodes } from '../../../application/errors/error-codes';
import { ErrorEnvelopeDto } from '../dto/error.dto';
import { AppErrorHttpMapper } from '../mappers/app-error-http-mapper';

/**
 * Documents the error responses of a route: one response per HTTP status, listing the codes that
 * produce it, in the error envelope. Every route can also answer `internal` (500).
 */
export function ApiErrors(...codes: ErrorCode[]): MethodDecorator & ClassDecorator {
  const byStatus = new Map<number, ErrorCode[]>();
  for (const code of [...codes, ErrorCodes.internal]) {
    const status = AppErrorHttpMapper.statusOf(code);
    byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  }
  return applyDecorators(
    ...[...byStatus].map(([status, group]) =>
      ApiResponse({
        status,
        description: `Error code: ${group.join(', ')}`,
        type: ErrorEnvelopeDto,
      }),
    ),
  );
}
