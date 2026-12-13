/** Dependency Injection tokens owned by the adapters layer (never imports infrastructure). */

export const USER_REPOSITORY = Symbol('USER_REPOSITORY');
export const PROGRESS_REPOSITORY = Symbol('PROGRESS_REPOSITORY');
export const LEADERBOARD_REPOSITORY = Symbol('LEADERBOARD_REPOSITORY');
export const LEVEL_REPOSITORY = Symbol('LEVEL_REPOSITORY');
export const PASSWORD_HASHER = Symbol('PASSWORD_HASHER');
export const TOKEN_SERVICE = Symbol('TOKEN_SERVICE');
export const LOGGER_PORT = Symbol('LOGGER_PORT');
export const CLOCK_PORT = Symbol('CLOCK_PORT');
export const PRISMA_CLIENT = Symbol('PRISMA_CLIENT');

export const REGISTER_USER_USE_CASE = Symbol('REGISTER_USER_USE_CASE');
export const LOGIN_USER_USE_CASE = Symbol('LOGIN_USER_USE_CASE');
export const LEVEL_SPEC_REGISTRY = Symbol('LEVEL_SPEC_REGISTRY');
export const LIST_LEVELS_USE_CASE = Symbol('LIST_LEVELS_USE_CASE');
export const GET_LEVEL_USE_CASE = Symbol('GET_LEVEL_USE_CASE');
export const UPSERT_LEVEL_USE_CASE = Symbol('UPSERT_LEVEL_USE_CASE');
export const SUBMIT_SCORE_USE_CASE = Symbol('SUBMIT_SCORE_USE_CASE');
export const GET_LEADERBOARD_USE_CASE = Symbol('GET_LEADERBOARD_USE_CASE');
export const GET_PROGRESS_USE_CASE = Symbol('GET_PROGRESS_USE_CASE');
export const SYNC_PROGRESS_USE_CASE = Symbol('SYNC_PROGRESS_USE_CASE');
