import jwt, { type JwtPayload, type SignOptions } from 'jsonwebtoken';
import type { ITokenService, TokenPayload } from '../../application/ports';
import type { UserRole } from '../../domain/entities';

interface RawTokenClaims extends JwtPayload {
  sub: string;
  role?: string;
}

/** Adapter implementing ITokenService over HS256 JWT (jsonwebtoken). */
export class JwtTokenService implements ITokenService {
  constructor(
    private readonly secret: string,
    private readonly expiresIn: string = '15m',
  ) {}

  sign(payload: TokenPayload): Promise<string> {
    const options: SignOptions = {
      algorithm: 'HS256',
      subject: payload.userId,
      expiresIn: this.expiresIn as SignOptions['expiresIn'],
    };
    const token = jwt.sign({ role: payload.role }, this.secret, options);
    return Promise.resolve(token);
  }

  verify(token: string): Promise<TokenPayload | undefined> {
    try {
      const decoded = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
      }) as RawTokenClaims;

      if (typeof decoded === 'string' || typeof decoded.sub !== 'string') {
        return Promise.resolve(undefined);
      }

      const role: UserRole = decoded.role === 'admin' ? 'admin' : 'player';
      return Promise.resolve({ userId: decoded.sub, role });
    } catch {
      return Promise.resolve(undefined);
    }
  }
}
