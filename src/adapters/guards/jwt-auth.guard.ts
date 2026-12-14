import {
  CanActivate,
  ExecutionContext,
  Inject,
  Injectable,
} from '@nestjs/common';
import type { Request } from 'express';
import type { ITokenService, TokenPayload } from '../../application/ports';
import { ForbiddenError, UnauthorizedError } from '../../domain/errors';
import { TOKEN_SERVICE } from '../tokens';

export interface AuthenticatedRequest extends Request {
  authUser?: TokenPayload;
}

/** Extracts the authenticated token payload from a guarded request or throws UnauthorizedError. */
export function requireAuthUser(request: AuthenticatedRequest): TokenPayload {
  if (!request.authUser) {
    throw new UnauthorizedError('Authentication is required');
  }
  return request.authUser;
}

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    @Inject(TOKEN_SERVICE)
    private readonly tokens: ITokenService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new UnauthorizedError('Missing or invalid bearer token');
    }

    const token = header.slice('Bearer '.length).trim();
    if (token.length === 0) {
      throw new UnauthorizedError('Missing or invalid bearer token');
    }

    const payload = await this.tokens.verify(token);
    if (!payload) {
      throw new UnauthorizedError('Invalid or expired token');
    }

    request.authUser = payload;
    return true;
  }
}

@Injectable()
export class AdminRoleGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    if (!request.authUser) {
      throw new UnauthorizedError('Authentication is required');
    }
    if (request.authUser.role !== 'admin') {
      throw new ForbiddenError('Admin privileges are required');
    }
    return true;
  }
}
