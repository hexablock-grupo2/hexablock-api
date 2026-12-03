import { PipeTransform, ValidationPipe, ValidationPipeOptions } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { AppError } from '../../application/errors/app-error';
import { ErrorCodes } from '../../application/errors/error-codes';
import { AppErrorException } from './app-error.exception';

/** One broken field of a request: its path and what is wrong with it. */
export interface ValidationDetail {
  readonly field: string;
  readonly problems: string[];
}

/** Strips unknown fields and converts payloads to their DTO classes and query strings to numbers. */
const VALIDATION_OPTIONS: ValidationPipeOptions = {
  whitelist: true,
  transform: true,
  exceptionFactory: (errors: unknown) => validationExceptionFactory(errors),
};

export function createValidationPipe(): ValidationPipe {
  return new ValidationPipe(VALIDATION_OPTIONS);
}

/** Builds the `validation-failed` error from class-validator errors or a plain message. */
export function validationExceptionFactory(errors: unknown): AppErrorException {
  const details = Array.isArray(errors) ? errors.flatMap((error) => flatten(error, '')) : [];
  const message = typeof errors === 'string' ? errors : 'Request validation failed';
  return new AppErrorException(new AppError(ErrorCodes.validationFailed, message, details));
}

/** Refuses an array body longer than `max` before its items are validated. */
export class MaxItemsPipe implements PipeTransform<unknown, unknown> {
  constructor(private readonly max: number) {}

  transform(value: unknown): unknown {
    if (Array.isArray(value) && value.length > this.max) {
      throw validationExceptionFactory(`The body may hold at most ${this.max} entries`);
    }
    return value;
  }
}

function flatten(error: ValidationError, parent: string): ValidationDetail[] {
  const field = parent === '' ? error.property : `${parent}.${error.property}`;
  const own = error.constraints ? [{ field, problems: Object.values(error.constraints) }] : [];
  return [...own, ...(error.children ?? []).flatMap((child) => flatten(child, field))];
}
