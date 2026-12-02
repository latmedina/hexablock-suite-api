export interface AppConfig {
  readonly port: number;
  readonly nodeEnv: string;
  readonly jwtSecret: string;
  readonly jwtExpiresIn: string;
}

const DEFAULT_DEV_JWT_SECRET = 'dev-only-jwt-secret-do-not-use-in-prod';

export function loadAppConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const port = Number(env.PORT ?? 3000);
  const rawSecret = env.JWT_SECRET?.trim();

  if (
    nodeEnv === 'production' &&
    (!rawSecret || rawSecret === 'change-me' || rawSecret.length < 16)
  ) {
    throw new Error(
      'JWT_SECRET must be set to a strong value (>= 16 chars) in production',
    );
  }

  return {
    port: Number.isFinite(port) && port > 0 ? port : 3000,
    nodeEnv,
    jwtSecret:
      rawSecret && rawSecret.length > 0 ? rawSecret : DEFAULT_DEV_JWT_SECRET,
    jwtExpiresIn: env.JWT_EXPIRES_IN?.trim() || '15m',
  };
}
