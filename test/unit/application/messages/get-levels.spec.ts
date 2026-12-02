import { createGetLevels } from '../../../../src/application/messages/levels/get-levels';
import { GameId } from '../../../../src/domain/shared/game-id';

describe('GetLevels.cacheKey', () => {
  // api-from-class-diagram-v0/U3/T6
  it('should_use_the_game_id_as_cache_key_when_querying_levels', () => {
    // Arrange
    const fit = createGetLevels(GameId.create('hexa-fit').getOrThrow());
    const sort = createGetLevels(GameId.create('hexa-sort').getOrThrow());

    // Act
    const keys = [fit.cacheKey(), sort.cacheKey()];

    // Assert
    expect(keys).toEqual(['hexa-fit', 'hexa-sort']);
  });
});
