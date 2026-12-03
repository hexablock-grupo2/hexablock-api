import {
  buildDataSourceOptions,
  MIGRATIONS,
} from '../../../../src/frameworks/orm/data-source-options';

describe('buildDataSourceOptions', () => {
  // api-from-class-diagram-v0/U11/T15
  it.each([true, false])(
    'should_set_schema_sync_from_the_flag_when_building_the_data_source_options (%s)',
    (flag) => {
      // Arrange
      const config = { type: 'sqlite', database: ':memory:', synchronize: flag } as const;

      // Act
      const options = buildDataSourceOptions(config);

      // Assert
      expect(options.synchronize).toBe(flag);
      expect(options.type).toBe('better-sqlite3');
      expect(options).toMatchObject({ database: ':memory:' });
    },
  );

  // api-from-class-diagram-v0/AUDIT/K2
  it.each(['sqlite', 'postgres'] as const)(
    'should_run_the_migrations_only_when_schema_sync_is_off (%s)',
    (type) => {
      // Arrange
      const synced = { type, synchronize: true } as const;
      const migrated = { type, synchronize: false } as const;

      // Act
      const withSync = buildDataSourceOptions(synced);
      const withMigrations = buildDataSourceOptions(migrated);

      // Assert
      expect(withSync.migrationsRun).toBe(false);
      expect(withMigrations.migrationsRun).toBe(true);
      expect(withMigrations.migrations).toEqual(MIGRATIONS);
      expect(MIGRATIONS).toHaveLength(1);
    },
  );

  it('should_use_the_url_when_the_type_is_postgres', () => {
    // Arrange
    const config = { type: 'postgres', url: 'postgres://u:p@h/db', synchronize: false } as const;

    // Act
    const options = buildDataSourceOptions(config);

    // Assert
    expect(options.type).toBe('postgres');
    expect(options).toMatchObject({ url: 'postgres://u:p@h/db' });
  });

  it('should_default_to_memory_when_sqlite_has_no_database', () => {
    // Arrange
    const config = { type: 'sqlite', synchronize: true } as const;

    // Act
    const options = buildDataSourceOptions(config);

    // Assert
    expect(options).toMatchObject({ database: ':memory:' });
  });
});
