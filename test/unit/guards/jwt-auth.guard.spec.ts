import type { ExecutionContext } from '@nestjs/common';
import {
  AdminRoleGuard,
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../../../src/adapters/guards/jwt-auth.guard';
import type {
  ITokenService,
  TokenPayload,
} from '../../../src/application/ports';
import { ForbiddenError, UnauthorizedError } from '../../../src/domain/errors';

function createHttpContext(
  request: Partial<AuthenticatedRequest>,
): ExecutionContext {
  return {
    switchToHttp: () => ({
      getRequest: () => request,
    }),
  } as unknown as ExecutionContext;
}

describe('JwtAuthGuard and AdminRoleGuard', () => {
  it('should_attach_auth_user_when_bearer_token_is_valid', async () => {
    // Arrange
    const tokenService: ITokenService = {
      sign: () => Promise.resolve('valid-token'),
      verify: (token) =>
        Promise.resolve(
          token === 'valid-token'
            ? ({ userId: 'user-1', role: 'player' } satisfies TokenPayload)
            : undefined,
        ),
    };
    const guard = new JwtAuthGuard(tokenService);
    const req: Partial<AuthenticatedRequest> = {
      headers: { authorization: 'Bearer valid-token' },
    };

    // Act
    const allowed = await guard.canActivate(createHttpContext(req));

    // Assert
    expect(allowed).toBe(true);
    expect(req.authUser).toEqual({ userId: 'user-1', role: 'player' });
  });

  it('should_throw_unauthorized_error_when_authorization_header_is_missing', async () => {
    // Arrange
    const tokenService: ITokenService = {
      sign: () => Promise.resolve(''),
      verify: () => Promise.resolve(undefined),
    };
    const guard = new JwtAuthGuard(tokenService);
    const req: Partial<AuthenticatedRequest> = { headers: {} };

    // Act
    const attempt = guard.canActivate(createHttpContext(req));

    // Assert
    await expect(attempt).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it('should_throw_forbidden_error_when_non_admin_accesses_admin_route', () => {
    // Arrange
    const guard = new AdminRoleGuard();
    const req: Partial<AuthenticatedRequest> = {
      authUser: { userId: 'user-1', role: 'player' },
    };

    // Act
    const act = () => guard.canActivate(createHttpContext(req));

    // Assert
    expect(act).toThrow(ForbiddenError);
  });

  it('should_allow_access_when_admin_user_accesses_admin_route', () => {
    // Arrange
    const guard = new AdminRoleGuard();
    const req: Partial<AuthenticatedRequest> = {
      authUser: { userId: 'admin-1', role: 'admin' },
    };

    // Act
    const allowed = guard.canActivate(createHttpContext(req));

    // Assert
    expect(allowed).toBe(true);
  });
});
