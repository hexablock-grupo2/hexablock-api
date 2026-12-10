# Diagrams

The three diagrams required by the statement, for the backend REST API.

| File | What it shows |
| --- | --- |
| `img/class-diagram.svg` | Class diagram of the real classes in `src/`, laid out by Clean Architecture layer (colour per layer, `src/common` at the bottom). Ports are green. Stereotypes: «port», «interface», «enum» (no modelling stereotypes such as entity or value object). The relation labels `«bind» <...>` show the types a generic port or decorator is bound to (for example `ICommandService<RegisterUser>`, `CachingQueryDecorator<TQuery extends CacheKeyed, TResult>`). It also draws the composition root, the `VariantRegistry` with its four `IVariantPolicyFactory` implementations (Abstract Factory) and the Strategy interfaces `IResultPolicy`, `ILevelSectionValidator<TSection>`, `IRankingPolicy`, `IRankingMetric` (`ScoreMetric`, `StarsMetric`). Score, stars and logger context are `Optional`. The 9 messages are one `Messages` box (the 4 that carry `userId` are marked; they satisfy the `{ userId }` bound of the authentication decorators, and the public `GetLeaderboard` and `GetLevels` extend `CacheKeyed`). HTTP DTOs and TypeORM entities are grouped in one box each. Ports are drawn as italic green interfaces. |
| `img/clean-architecture-layers.svg` | The four layers as concentric rings (Entities in the centre, then Use Cases, Interface Adapters, Frameworks & Drivers) with `src/common` as a side band and a colour legend. Inward arrows show the dependency rule. The ports sit on the boundary of the Use Cases ring: the driving ports `ICommandService` and `IQueryService` on the left (called by the controllers), the ten driven ports on the right. Each driven port is joined by a dashed "implements" line to its adapter (`TypeOrm*Repository`, `BcryptPasswordHasher`, `JwtTokenService`, `SystemClock`, `ConsoleLogger`, `LoggerMetricsRecorder`, `UuidIdGenerator`). Each library is confined to one folder of layer 3. An inset shows the decorator chain order: error handling, logging, metrics, authentication, caching, use case. |
| `img/extensibility-diagram.svg` | What changes when a 5th variant is added, drawn as hub and spokes. The hub is the generic core: the 9 use cases, `VariantRegistry` and the highlighted extension points `IVariantPolicyFactory`, `IResultPolicy`, `ILevelSectionValidator<TSection>`, `IRankingPolicy` and `IRankingMetric`. Four solid spokes (`LinesPolicies`, `FitPolicies`, `SortPolicies`, `MergePolicies`) show each shipped variant with its strategies. A dashed fifth spoke (`FillPolicies`, `hexa-fill`) shows the example variant that is not shipped: its classes and the single `register()` line in the composition root. Controllers, decorators and repositories stay untouched. |
| `viewer.html` | Interactive viewer with the three diagrams. Open it in a browser. On the class diagram, click a class to highlight its relations, or search by name. |
| `src/class-model.mjs` | **Source of the class diagram.** Every class, member and relation is written here. |
| `src/class-diagram.puml` | PlantUML copy of the same model, generated. Edit the model, not this file. |
| `src/clean-architecture-layers.svg`, `src/extensibility-diagram.svg` | Hand-written SVG sources of the other two diagrams. The build copies them to `img/`. |
| `tools/` | Generator with its own `package.json`, so the root `package.json` is untouched. |

## Regenerating

Needs Node.js. From the repository root:

```bash
npm ci --prefix docs/diagrams/tools
npm run build --prefix docs/diagrams/tools
```

The build rewrites `img/*.svg`, `src/class-diagram.puml` and `viewer.html`. Commit the sources together with the regenerated files so the pictures and their sources never drift apart.

A small model change can reshuffle the whole class layout. To compare layouts, run `ELK_SEARCH=1 node build-class-diagram.mjs ../src/class-model.mjs /tmp/out.svg /tmp/out.puml` in `docs/diagrams/tools` and copy the best options into the `layout` export of the model. The search takes several minutes.

## Origin

The generator (`tools/build.mjs`, `tools/build-class-diagram.mjs`, `tools/viewer.template.html`) comes from the client app repository (`hexablock-app`, `docs/diagrams/tools`). It was adapted to take the title, subtitle and pattern table from the model, and to also embed two hand-written SVGs in the viewer. It uses [elkjs](https://github.com/kieler/elkjs) (Eclipse Public License 2.0) only to build the documents; the API does not depend on it.
