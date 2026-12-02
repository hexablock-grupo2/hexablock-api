import { GameOutcome } from '../../../../src/domain/leaderboard/game-outcome';

describe('GameOutcome', () => {
  it.each([
    ['inProgress', true],
    ['victory', true],
    ['defeat', true],
    ['gameOver', false],
    ['', false],
  ])('should_accept_only_known_outcomes_when_creating_an_outcome (%p)', (input, accepted) => {
    // Arrange
    const raw = input;

    // Act
    const result = GameOutcome.create(raw);

    // Assert
    expect(result.isOk()).toBe(accepted);
  });
});
