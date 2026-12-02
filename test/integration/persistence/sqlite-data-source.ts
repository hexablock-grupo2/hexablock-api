import { DataSource } from 'typeorm';
import { buildDataSourceOptions } from '../../../src/frameworks/orm/data-source-options';

/** An initialized in-memory SQLite data source with the schema created from the entities. */
export async function openInMemoryDataSource(): Promise<DataSource> {
  const dataSource = new DataSource(
    buildDataSourceOptions({ type: 'sqlite', database: ':memory:', synchronize: true }),
  );
  return dataSource.initialize();
}
