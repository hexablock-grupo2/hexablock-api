# Levels

The 15 Hexa Fit and 10 Hexa Sort levels, designed one by one. The seed reads them from `levels/<gameId>/*.json`, and `manifest.json` holds their hashes (`npm run levels:manifest`).

All 15 Hexa Fit levels passed the exact-cover placement check at PR #7 commit `73131d4`. The validator no longer runs that check, so from now on play-testing is the guarantee that a level can be finished. Coordinates are axial (`q`, `r`). Pieces can be turned in steps of 60° but never flipped, so a piece and its mirror image (L and J, S and Z) are different pieces.

## Hexa Fit

| Level         | What it introduces                                                     | Difficulty | Design notes                                                                                     |
| ------------- | ---------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------ |
| `hexa-fit-01` | Placing pieces; a non-straight piece (triangle)                        | 1          | Flag, 4 cells, 2 pieces (triangle, single cell). One solution, no piece needs turning.           |
| `hexa-fit-02` | Turning a piece                                                        | 1          | Triangle, 6 cells, 2 pieces. The triangle comes upside down: every solution needs it turned.     |
| `hexa-fit-03` | A curved piece (arc) and a hexagon figure                              | 1          | Hexagon of radius 1, 7 cells, 2 pieces. The arc comes upside down and wraps the centre.          |
| `hexa-fit-04` | A third piece; the bent piece (V)                                      | 2          | Arrow, 9 cells, 3 pieces. The bar is the shaft; the head splits into a triangle and a V.         |
| `hexa-fit-05` | The hook (L)                                                           | 2          | Triangle of side 4, 10 cells, 3 pieces. One solution (up to turning the whole figure).           |
| `hexa-fit-06` | A figure with a hole                                                   | 2          | Ring of radius 2, 12 cells, 4 pieces (2 bars, 2 Vs). The pieces must follow the ring's bends.    |
| `hexa-fit-07` | A star figure; the Y piece                                             | 2          | Six-point star with one-cell points, 13 cells, 4 pieces, one solution; 2 pieces must turn.       |
| `hexa-fit-08` | The S piece and the fan                                                | 3          | Triangle of side 5, 15 cells, 4 pieces, one solution; 2 pieces must turn.                        |
| `hexa-fit-09` | Several copies of one piece, not all facing the same way               | 3          | Arrow, 16 cells, 4 triangles and a Z. Only one arrangement exists; 4 pieces must turn.           |
| `hexa-fit-10` | A thick ring; the big arc (C of 5)                                     | 3          | Hexagon of radius 2 without its centre, 18 cells, 5 pieces, one solution; 3 pieces must turn.    |
| `hexa-fit-11` | A mirrored hook (J); a full radius-2 hexagon                           | 3          | 19 cells, 5 pieces (triangle, arc, J, Y, fan), one solution. The Y comes turned.                 |
| `hexa-fit-12` | A piece and its mirror image together (S and Z)                        | 4          | Triangle of side 6, 21 cells, 6 pieces, one solution. S and Z look alike but do not swap.        |
| `hexa-fit-13` | A narrow neck; the long hook (L of 5); L and J in the same level       | 4          | Hourglass, 26 cells, 7 pieces, one solution. The two-cell neck splits the figure in two halves.  |
| `hexa-fit-14` | Mostly five-cell pieces, mirrored long hooks (L and J of 5)            | 5          | Ring two cells thick around a hexagon hole, 30 cells, 7 pieces, one solution; 5 pieces turn.     |
| `hexa-fit-15` | The finale: nine different pieces                                      | 5          | Six-point star, 37 cells, 9 pieces, one solution. Its six points are 3-cell triangles.           |

**How difficulty grows.** From one level to the next the figure never has fewer cells and the level never has fewer pieces (4 → 37 cells, 2 → 9 pieces). Each level adds a new idea: a new piece shape, a new kind of figure (hexagon, ring, star, hourglass), or a new trap (identical pieces facing different ways, mirror pairs). The fewest pieces the player must turn grows from 0 (level 1) to 5 (levels 13 to 15), and from level 5 on each level has a single solution, up to turning the whole figure.

**Star-threshold rule.** The app gives one star for finishing, one for finishing within `maxMoves` moves and one for finishing within `maxTimeMs` (the app computes the stars in `FitScoring` and `ScoreStarRating`). Placing, removing, undoing and redoing a piece count as moves, and so does turning a piece: one move per 60° step. So the minimum number of moves is the number of pieces `P` plus the fewest turn steps `T` that any solution needs (each piece takes the shorter way round, so at most 3 steps), and:

- `maxMoves = P + T + 2 × ⌈P / 3⌉`: the minimum, plus one correction (take a piece off and put it back, 2 moves) for each started group of three pieces.
- `T` per level, from `hexa-fit-01` to `hexa-fit-15`: 0, 1, 1, 1, 2, 3, 2, 3, 4, 4, 4, 4, 5, 6, 8. So `maxMoves` is 4, 5, 5, 6, 7, 11, 10, 11, 13, 13, 13, 14, 18, 19, 23.
- `maxTimeMs = (20 + 10 × P + 2 × cells) × 1000`: 20 s to read the figure, 10 s per piece and 2 s per cell.

The time limits are a first estimate; the team should tune them after playtesting.

## Hexa Sort

Every level is a hexagon of radius 2 (19 cells). The tray offers stacks of 2 to 4 chips in the level's colours; ten chips of one colour on top of a stack meet one goal, and the level is lost when the board is full. More colours make matching harder; more goals make the level longer, so the board fills more.

| Level          | What it introduces                                        | Difficulty | Design notes                                                                                     |
| -------------- | --------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------ |
| `hexa-sort-01` | Merging stacks; one goal                                  | 1          | Red and blue, the easiest pair to tell apart. One goal, so the board never gets full.            |
| `hexa-sort-02` | Several goals; keeping space free                         | 1          | Same two colours, 3 goals: the player has to keep cells free while the stacks grow.              |
| `hexa-sort-03` | A third colour                                            | 2          | Adds yellow. Only 2 goals, so the new colour is learnt on a short level.                         |
| `hexa-sort-04` | A longer level with three colours                         | 2          | 4 goals: the first level where the board fills up if the player does not plan.                   |
| `hexa-sort-05` | A fourth colour                                           | 3          | Adds green. Back to 3 goals while the player gets used to it.                                     |
| `hexa-sort-06` | A long level                                              | 3          | 6 goals with four colours: the board is often close to full.                                     |
| `hexa-sort-07` | A fifth colour                                            | 3          | Adds purple. A short level (3 goals) as a break after level 6.                                    |
| `hexa-sort-08` | Five colours over a longer level                          | 4          | 5 goals: mixed stacks pile up and free cells become scarce.                                       |
| `hexa-sort-09` | All six colours                                           | 4          | Adds orange last: it is the closest to red and yellow. 4 goals.                                   |
| `hexa-sort-10` | The finale                                                | 5          | All six colours and 7 goals: the longest level and the fullest board.                            |

**How difficulty grows.** Each new colour arrives on a short level, and the next level keeps the colours and asks for more goals. So the difficulty climbs in steps, never two new things at once: colours go 2 → 6 and goals 1 → 7. The goal counts are a first estimate, since the stacks are random; the team should tune them after playtesting.
