import { DataSource } from 'typeorm';
import { TypeOrmUserRepository } from '../../../src/adapters/persistence/typeorm-user-repository';
import { Email } from '../../../src/domain/users/email';
import { UserId } from '../../../src/domain/users/user-id';
import { Username } from '../../../src/domain/users/username';
import { UserMother } from '../../support/mothers/user.mother';
import { openInMemoryDataSource } from './sqlite-data-source';

describe('TypeOrmUserRepository', () => {
  let dataSource: DataSource;
  let repository: TypeOrmUserRepository;

  beforeEach(async () => {
    dataSource = await openInMemoryDataSource();
    repository = new TypeOrmUserRepository(dataSource);
  });

  afterEach(async () => {
    await dataSource.destroy();
  });

  // api-from-class-diagram-v0/U11/T5
  it('should_find_the_saved_user_when_searched_by_id_email_or_username', async () => {
    // Arrange
    const user = UserMother.admin();
    await repository.save(user);

    // Act
    const byId = await repository.findById(user.id);
    const byEmail = await repository.findByEmail(user.email);
    const byUsername = await repository.findByUsername(user.username);
    const unknownId = await repository.findById(UserId.create('nobody').getOrThrow());
    const unknownEmail = await repository.findByEmail(Email.create('no@one.com').getOrThrow());
    const unknownName = await repository.findByUsername(Username.create('nobody').getOrThrow());

    // Assert
    expect(byId.isPresent() && byId.value).toEqual(user);
    expect(byEmail.isPresent() && byEmail.value).toEqual(user);
    expect(byUsername.isPresent() && byUsername.value).toEqual(user);
    expect(unknownId.isPresent()).toBe(false);
    expect(unknownEmail.isPresent()).toBe(false);
    expect(unknownName.isPresent()).toBe(false);
  });

  it('should_replace_the_user_when_saved_with_the_same_id', async () => {
    // Arrange
    const user = UserMother.player();
    await repository.save(user);
    await repository.save(UserMother.player({ passwordHash: 'new-hash' }));

    // Act
    const found = await repository.findById(user.id);

    // Assert
    expect(found.isPresent() && found.value.passwordHash.value).toBe('new-hash');
  });
});
