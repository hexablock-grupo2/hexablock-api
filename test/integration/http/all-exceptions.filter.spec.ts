import { NotFoundException } from '@nestjs/common';
import { AppErrorException } from '../../../src/adapters/http/app-error.exception';
import { AppError } from '../../../src/application/errors/app-error';
import { ExceptionFilterTestAPI } from '../../support/apis/exception-filter.test-api';

describe('AllExceptionsFilter', () => {
  // api-from-class-diagram-v0/AUDIT/F8
  it('should_log_method_route_and_error_class_without_the_message_when_an_unexpected_error_becomes_internal', () => {
    // Arrange
    const api = new ExceptionFilterTestAPI();

    // Act
    api.whenARouteFailsWith(new TypeError('db down secret=xyz'));

    // Assert
    api
      .thenTheResponseIs(500, 'internal')
      .thenTheResponseHoldsNone('xyz', 'stack', 'TypeError')
      .thenOneErrorIsLogged({
        outcome: 'internal',
        method: 'POST',
        route: '/leaderboards/:gameId/results',
        errorClass: 'TypeError',
      })
      .thenTheLoggedStackIs('absent')
      .thenNothingLoggedContains('xyz', 'hexa-fit');
  });

  // api-from-class-diagram-v0/AUDIT/F8
  it('should_log_the_stack_but_keep_it_out_of_the_response_when_stacks_are_logged', () => {
    // Arrange
    const api = new ExceptionFilterTestAPI().givenStacksAreLogged();

    // Act
    api.whenARouteFailsWith(new TypeError('db down secret=xyz'));

    // Assert
    api
      .thenTheResponseIs(500, 'internal')
      .thenTheResponseHoldsNone('xyz', 'stack')
      .thenOneErrorIsLogged({ errorClass: 'TypeError' })
      .thenTheLoggedStackIs('present');
  });

  // api-from-class-diagram-v0/AUDIT/F8
  it('should_log_the_request_path_when_the_failing_request_has_no_matched_route', () => {
    // Arrange
    const api = new ExceptionFilterTestAPI();

    // Act
    api.whenARouteFailsWith('boom', { method: 'GET', path: '/progress' });

    // Assert
    api
      .thenTheResponseIs(500, 'internal')
      .thenOneErrorIsLogged({ method: 'GET', route: '/progress', errorClass: 'string' });
  });

  // api-from-class-diagram-v0/AUDIT/F8-dup
  it.each([
    ['an internal AppErrorException', new AppErrorException(new AppError('internal', 'x')), 0],
    ['a plain Error', new Error('db down'), 1],
  ])('should_log_an_internal_error_once_when_the_route_fails_with_%s', (_name, exception, logs) => {
    // Arrange
    const api = new ExceptionFilterTestAPI();

    // Act
    api.whenARouteFailsWith(exception);

    // Assert
    api.thenTheResponseIs(500, 'internal').thenTheNumberOfLogEntriesIs(logs);
  });

  // api-from-class-diagram-v0/AUDIT/F8
  it('should_log_nothing_when_the_error_is_a_client_error', () => {
    // Arrange
    const api = new ExceptionFilterTestAPI();

    // Act
    api.whenARouteFailsWith(new NotFoundException());

    // Assert
    api.thenTheResponseIs(404, 'not-found').thenNothingIsLogged();
  });
});
