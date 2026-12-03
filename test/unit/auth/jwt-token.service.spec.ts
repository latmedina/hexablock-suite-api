import { JwtTokenService } from '../../../src/infrastructure/auth/jwt-token.service';

describe('JwtTokenService', () => {
  it('should_return_payload_when_token_signature_is_valid', async () => {
    // Arrange
    const service = new JwtTokenService('test-signing-secret-123456', '15m');
    const token = await service.sign({ userId: 'user-42', role: 'admin' });

    // Act
    const verified = await service.verify(token);

    // Assert
    expect(verified).toEqual({ userId: 'user-42', role: 'admin' });
  });

  it('should_return_undefined_when_token_is_tampered', async () => {
    // Arrange
    const issuer = new JwtTokenService('secret-a-1234567890', '15m');
    const verifier = new JwtTokenService('secret-b-0987654321', '15m');
    const token = await issuer.sign({ userId: 'user-42', role: 'player' });

    // Act
    const verified = await verifier.verify(token);

    // Assert
    expect(verified).toBeUndefined();
  });
});
