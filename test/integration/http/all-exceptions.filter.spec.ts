import { NotFoundException } from '@nestjs/common';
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
