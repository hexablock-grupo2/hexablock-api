import { HexCell } from '../../src/domain/variants/fit/hex-cell';
import { rotateCells60 } from './hex-rotation';

function cells(...pairs: readonly [number, number][]): HexCell[] {
  return pairs.map(([q, r]) => ({ q, r }));
}

describe('rotateCells60', () => {
  // api-delivery-final/U1/T4
  it('should_return_original_piece_when_rotated_six_times', () => {
    // Arrange
    const piece = cells([0, 0], [1, 0], [2, -1], [1, 1]);

    // Act
    let rotated: HexCell[] = piece;
    for (let step = 0; step < 6; step++) rotated = rotateCells60(rotated);

    // Assert
    expect(rotated).toEqual(piece);
  });

  // api-delivery-final/U1/T5
  it('should_match_client_rotation_when_rotated_once', () => {
    // Arrange
    const piece = cells([1, 0], [0, 1]);

    // Act
    const rotated = rotateCells60(piece);

    // Assert
    expect(rotated).toEqual(cells([0, 1], [-1, 1]));
  });
});
