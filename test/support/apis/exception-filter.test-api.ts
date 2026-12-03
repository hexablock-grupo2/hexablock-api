import { ArgumentsHost } from '@nestjs/common';
import { AllExceptionsFilter } from '../../../src/adapters/http/all-exceptions.filter';
import { ErrorCode } from '../../../src/application/errors/error-codes';
import { FakeLogger } from './decorator.test-api';

/** The request fields the filter reads. */
export interface FailedRequest {
  method: string;
  path: string;
  route?: { path: string };
}

const DEFAULT_REQUEST: FailedRequest = {
  method: 'POST',
  path: '/leaderboards/hexa-fit/results',
  route: { path: '/leaderboards/:gameId/results' },
};

/** Runs the exception filter over a fake HTTP context and keeps the response and the log. */
export class ExceptionFilterTestAPI {
  private readonly logger = new FakeLogger();
  private logStacks = false;
  private status?: number;
  private body?: unknown;

  givenStacksAreLogged(): this {
    this.logStacks = true;
    return this;
  }

  whenARouteFailsWith(exception: unknown, request: FailedRequest = DEFAULT_REQUEST): this {
    const response = {
      status: (code: number) => {
        this.status = code;
        return { json: (body: unknown) => (this.body = body) };
      },
    };
    const host = {
      switchToHttp: () => ({ getRequest: () => request, getResponse: () => response }),
    } as unknown as ArgumentsHost;
    new AllExceptionsFilter(this.logger, this.logStacks).catch(exception, host);
    return this;
  }

  thenTheResponseIs(status: number, code: ErrorCode): this {
    expect(this.status).toBe(status);
    expect(this.body).toEqual({ error: { code, message: expect.any(String), details: [] } });
    return this;
  }

  thenTheResponseHoldsNone(...fragments: string[]): this {
    const text = JSON.stringify(this.body);
    for (const fragment of fragments) expect(text).not.toContain(fragment);
    return this;
  }

  /** Exactly one error entry, whose context holds these fields. */
  thenOneErrorIsLogged(expected: Record<string, unknown>): this {
    expect(this.logger.entries).toHaveLength(1);
    expect(this.logger.entries[0].level).toBe('error');
    expect(this.logger.entries[0].context.isPresent()).toBe(true);
    expect(this.logger.contextOf(0)).toMatchObject(expected);
    return this;
  }

  thenTheLoggedStackIs(presence: 'present' | 'absent'): this {
    const stack = this.logger.contextOf(0).stack;
    if (presence === 'present') expect(stack).toEqual(expect.stringContaining('TypeError'));
    else expect(stack).toBeUndefined();
    return this;
  }

  thenNothingLoggedContains(...fragments: string[]): this {
    const logged = JSON.stringify(this.logger.entries);
    for (const fragment of fragments) expect(logged).not.toContain(fragment);
    return this;
  }

  thenTheNumberOfLogEntriesIs(count: number): this {
    expect(this.logger.entries).toHaveLength(count);
    return this;
  }

  thenNothingIsLogged(): this {
    expect(this.logger.entries).toEqual([]);
    return this;
  }
}
