import { Email } from '../../../../src/domain/users/email';

describe('Email', () => {
  // api-from-class-diagram-v0/U2/T10
  it.each([
    ['', false],
    ['ana', false],
    ['ana@', false],
    ['@example.com', false],
    ['ana@@example.com', false],
    ['ana@example.com', true],
  ])('should_reject_the_email_when_it_is_malformed (%p)', (input, accepted) => {
    // Arrange
    const raw = input;

    // Act
    const result = Email.create(raw);

    // Assert
    expect(result.isOk()).toBe(accepted);
  });

  it('should_trim_and_lower_case_the_email_when_it_is_created', () => {
    // Arrange
    const raw = '  Ana@Example.COM ';

    // Act
    const email = Email.create(raw).getOrThrow();

    // Assert
    expect(email.value).toBe('ana@example.com');
  });
});
