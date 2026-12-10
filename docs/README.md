# Documentation index

| Path | Content | Required by the statement? |
| --- | --- | --- |
| `adr/` | Architecture Decision Records (one file per decision, numbered) | No (strongly recommended) |
| `EXTENSIBILITY.md` | How to support a new `gameId` and swap an infrastructure adapter | Yes (§3.1, extended to the backend by the professor) |
| `diagrams/src/` | Editable diagram sources: hand-written SVG for the layers and extensibility diagrams, and `class-model.mjs` (the class diagram generator input, which also emits a `.puml` copy) | Yes (§4) |
| `diagrams/img/` | Exported high-resolution images, embedded in the README | Yes (§4) |
| `specs/` | Behaviour specs / use cases that drive implementation and tests | No (recommended, see class material on Spec-Driven Development) |

Expected diagrams: `class-diagram`, `clean-architecture-layers`, `extensibility-diagram`.

Diagram conventions:

- Sources are plain text, so they diff in PRs: the class diagram comes from `class-model.mjs` (the build also writes a PlantUML copy, `class-diagram.puml`), and the other two diagrams are hand-written SVG. See [`diagrams/README.md`](diagrams/README.md) to rebuild.
- Every diagram has the same base name in `src/` and `img/` (e.g. `src/clean-architecture-layers.svg` → `img/clean-architecture-layers.svg`).
- Mark the Clean Architecture layer of each class with a stereotype or colour and include a legend.
