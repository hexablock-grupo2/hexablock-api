import { PlayerProgressMother } from '../../../support/mothers/player-progress.mother';
import { ProgressTestAPI } from '../../../support/apis/progress.test-api';

describe('PullProgressUseCase', () => {
  // api-from-class-diagram-v0/U6/T1
  it('should_return_only_the_callers_progress_when_pulling', async () => {
    // Arrange
    const fit = PlayerProgressMother.fitLevelCompleted();
    const sort = PlayerProgressMother.sortLevelCompleted();
    const api = new ProgressTestAPI()
      .givenStoredProgress('u1', fit)
      .givenStoredProgress('u1', sort)
      .givenStoredProgress('u2', PlayerProgressMother.withBestScore(999, { gameId: 'hexa-fit' }));

    // Act
    await api.whenThePlayerPulls('u1');

    // Assert
    api.thenItSucceeds().thenThePulledProgressIs([fit, sort]);
  });

  // api-from-class-diagram-v0/U6/T2
  it('should_return_an_empty_list_when_the_caller_has_no_progress', async () => {
    // Arrange
    const api = new ProgressTestAPI();

    // Act
    await api.whenThePlayerPulls('u1');

    // Assert
    api.thenItSucceeds().thenThePulledProgressIs([]);
  });
});
