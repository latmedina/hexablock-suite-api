import { ScryptPasswordHasher } from '../../../src/infrastructure/auth/scrypt-password-hasher';

describe('ScryptPasswordHasher', () => {
  it('should_verify_password_when_plain_text_matches_hash', async () => {
    // Arrange
    const hasher = new ScryptPasswordHasher();
    const hash = await hasher.hash('StrongPassword123');

    // Act
    const matches = await hasher.verify('StrongPassword123', hash);

    // Assert
    expect(matches).toBe(true);
  });

  it('should_reject_password_when_plain_text_does_not_match_hash', async () => {
    // Arrange
    const hasher = new ScryptPasswordHasher();
    const hash = await hasher.hash('StrongPassword123');

    // Act
    const matches = await hasher.verify('WrongPassword', hash);

    // Assert
    expect(matches).toBe(false);
  });

  it('should_produce_unique_salted_hashes_when_hashing_same_password_twice', async () => {
    // Arrange
    const hasher = new ScryptPasswordHasher();

    // Act
    const first = await hasher.hash('SamePassword123');
    const second = await hasher.hash('SamePassword123');

    // Assert
    expect(first).not.toBe(second);
    expect(await hasher.verify('SamePassword123', first)).toBe(true);
    expect(await hasher.verify('SamePassword123', second)).toBe(true);
  });
});
