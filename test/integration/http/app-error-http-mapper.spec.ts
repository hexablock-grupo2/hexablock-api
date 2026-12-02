import { ErrorCode, ErrorCodes } from '../../../src/application/errors/error-codes';
import { AppError } from '../../../src/application/errors/app-error';
import { AppErrorHttpMapper } from '../../../src/adapters/http/mappers/app-error-http-mapper';

/** Typed as a full record: adding an error code without its status here does not compile. */
const EXPECTED_STATUS: Record<ErrorCode, number> = {
  'validation-failed': 400,
  'invalid-credentials': 401,
  unauthenticated: 401,
  forbidden: 403,
  'unknown-game': 404,
  'level-not-found': 404,
  'not-found': 404,
  'email-taken': 409,
  'username-taken': 409,
  'invalid-level': 422,
  'result-rejected': 422,
  'game-has-no-levels': 422,
  internal: 500,
};

describe('AppErrorHttpMapper', () => {
  // api-from-class-diagram-v0/U12/T1
  it.each(Object.values(ErrorCodes))(
    'should_map_each_error_code_to_its_status_when_using_the_http_mapper (%s)',
    (code) => {
      // Arrange
      const error = new AppError(code, 'message', [{ field: 'x' }]);

      // Act
      const status = AppErrorHttpMapper.statusOf(error.code);
      const envelope = AppErrorHttpMapper.toEnvelope(error);

      // Assert
      expect(status).toBe(EXPECTED_STATUS[code]);
      expect(envelope).toEqual({ error: { code, message: 'message', details: [{ field: 'x' }] } });
    },
  );
});
