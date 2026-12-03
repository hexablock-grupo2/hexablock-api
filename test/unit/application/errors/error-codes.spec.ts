import { AppError } from '../../../../src/application/errors/app-error';
import { ErrorCodes } from '../../../../src/application/errors/error-codes';

describe('ErrorCodes', () => {
  // api-from-class-diagram-v0/U3/T7
  it('should_hold_exactly_the_section_eight_codes_when_listing_error_codes', () => {
    // Arrange
    const expected = new Set([
      'validation-failed',
      'invalid-credentials',
      'unauthenticated',
      'forbidden',
      'unknown-game',
      'level-not-found',
      'not-found',
      'email-taken',
      'username-taken',
      'invalid-level',
      'result-rejected',
      'game-has-no-levels',
      'internal',
    ]);

    // Act
    const values = Object.values(ErrorCodes);

    // Assert
    expect(values).toHaveLength(13);
    expect(new Set(values)).toEqual(expected);
  });
});

describe('AppError', () => {
  it('should_have_no_details_when_none_are_given', () => {
    // Arrange
    const code = ErrorCodes.unknownGame;

    // Act
    const error = new AppError(code, "Game 'hexa-foo' does not exist");

    // Assert
    expect(error.details).toEqual([]);
  });

  it('should_keep_the_details_when_they_are_given', () => {
    // Arrange
    const details = [{ field: 'limit' }];

    // Act
    const error = new AppError(ErrorCodes.validationFailed, 'limit is out of range', details);

    // Assert
    expect(error.details).toEqual([{ field: 'limit' }]);
  });
});
