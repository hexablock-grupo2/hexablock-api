import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../../../src/frameworks/orm/data-source-options';

/**
 * An initialized in-memory SQLite data source. By default the schema is created from the
 * entities; with `synchronize` false it is created by the migrations, as in production.
 */
export async function openInMemoryDataSource(synchronize = true): Promise<DataSource> {
  const dataSource = new DataSource(
    buildDataSourceOptions({ type: 'sqlite', database: ':memory:', synchronize }),
  );
  return dataSource.initialize();
}
