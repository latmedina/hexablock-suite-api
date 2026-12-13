import type { GameId, LevelDefinition } from './entities';
import { ValidationError, type FieldValidationError } from './errors';

const GAME_ID_PATTERN = /^[a-z0-9-]+$/;
const MAX_ID_LENGTH = 64;
const SORT_CLEAR_THRESHOLD = 10;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function validateLevelGameId(raw: string | undefined): GameId {
  const value = (raw ?? '').trim();
  if (
    value.length === 0 ||
    value.length > MAX_ID_LENGTH ||
    !GAME_ID_PATTERN.test(value)
  ) {
    throw new ValidationError('Invalid gameId', [
      {
        field: 'gameId',
        message:
          'gameId must be 1-64 lowercase alphanumeric characters or hyphens',
      },
    ]);
  }
  return value;
}

export function validateLevelId(raw: string | undefined): string {
  const value = (raw ?? '').trim();
  if (value.length === 0 || value.length > MAX_ID_LENGTH) {
    throw new ValidationError('Invalid levelId', [
      {
        field: 'levelId',
        message: 'levelId must be a non-empty string up to 64 characters',
      },
    ]);
  }
  return value;
}

function parseHexCoord(
  value: unknown,
  field: string,
  errors: FieldValidationError[],
): { q: number; r: number } | undefined {
  if (
    !isRecord(value) ||
    typeof value.q !== 'number' ||
    typeof value.r !== 'number' ||
    !Number.isSafeInteger(value.q) ||
    !Number.isSafeInteger(value.r)
  ) {
    errors.push({
      field,
      message: `${field} must be an integer axial coordinate { q, r }`,
    });
    return undefined;
  }
  return { q: value.q, r: value.r };
}

function hexDistanceFromOrigin(coord: { q: number; r: number }): number {
  const s = -coord.q - coord.r;
  return Math.max(Math.abs(coord.q), Math.abs(coord.r), Math.abs(s));
}

function topRunLength(tiles: readonly string[]): number {
  if (tiles.length === 0) return 0;
  const top = tiles[tiles.length - 1];
  let count = 0;
  for (let i = tiles.length - 1; i >= 0 && tiles[i] === top; i -= 1) {
    count += 1;
  }
  return count;
}

/** Strategy interface for variant-specific level `spec` validation (OCP). */
export interface ILevelSpecValidator {
  validate(spec: unknown): void;
}

/**
 * Registry mapping gameId -> ILevelSpecValidator.
 * Adding a new game registers a validator here with zero switches or branches on gameId.
 */
export class LevelSpecValidatorRegistry {
  private readonly validators = new Map<string, ILevelSpecValidator>();

  register(gameId: GameId, validator: ILevelSpecValidator): this {
    this.validators.set(validateLevelGameId(gameId), validator);
    return this;
  }

  validate(gameId: GameId, spec: unknown): void {
    const validator = this.validators.get(gameId);
    if (!validator) {
      throw new ValidationError(
        `No level spec validator registered for ${gameId}`,
        [
          {
            field: 'gameId',
            message: `Unsupported level gameId "${gameId}"`,
          },
        ],
      );
    }
    validator.validate(spec);
  }
}

const FIT_ALLOWED_KEYS = new Set([
  'cells',
  'pieces',
  'solution',
  'timeLimitSec',
]);

/** Validates HexaFitSpec according to docs/specs/game-rules-v1.md. */
export class HexaFitSpecValidator implements ILevelSpecValidator {
  validate(spec: unknown): void {
    if (!isRecord(spec)) {
      throw new ValidationError('Invalid hexa-fit level spec', [
        { field: 'spec', message: 'spec must be an object' },
      ]);
    }

    const errors: FieldValidationError[] = [];
    for (const key of Object.keys(spec)) {
      if (!FIT_ALLOWED_KEYS.has(key)) {
        errors.push({
          field: `spec.${key}`,
          message: `Unexpected field "${key}" in hexa-fit spec`,
        });
      }
    }

    const figureKeys = new Set<string>();
    if (!Array.isArray(spec.cells) || spec.cells.length === 0) {
      errors.push({
        field: 'spec.cells',
        message: 'spec.cells must be a non-empty array of hex coordinates',
      });
    } else {
      spec.cells.forEach((raw, idx) => {
        const coord = parseHexCoord(raw, `spec.cells[${idx}]`, errors);
        if (coord) {
          const key = `${coord.q},${coord.r}`;
          if (figureKeys.has(key)) {
            errors.push({
              field: `spec.cells[${idx}]`,
              message: `Duplicate figure coordinate (${coord.q},${coord.r})`,
            });
          }
          figureKeys.add(key);
        }
      });
    }

    const pieceIds = new Set<string>();
    let totalPieceCells = 0;
    if (!Array.isArray(spec.pieces) || spec.pieces.length === 0) {
      errors.push({
        field: 'spec.pieces',
        message: 'spec.pieces must be a non-empty array of pieces',
      });
    } else {
      spec.pieces.forEach((piece, idx) => {
        if (!isRecord(piece)) {
          errors.push({
            field: `spec.pieces[${idx}]`,
            message: 'piece must be an object with id and cells',
          });
          return;
        }
        if (typeof piece.id !== 'string' || piece.id.trim().length === 0) {
          errors.push({
            field: `spec.pieces[${idx}].id`,
            message: 'piece id must be a non-empty string',
          });
        } else if (pieceIds.has(piece.id)) {
          errors.push({
            field: `spec.pieces[${idx}].id`,
            message: `Duplicate piece id "${piece.id}"`,
          });
        } else {
          pieceIds.add(piece.id);
        }

        if (!Array.isArray(piece.cells) || piece.cells.length === 0) {
          errors.push({
            field: `spec.pieces[${idx}].cells`,
            message: 'piece cells must be a non-empty array',
          });
        } else {
          const localKeys = new Set<string>();
          piece.cells.forEach((cell, cIdx) => {
            const coord = parseHexCoord(
              cell,
              `spec.pieces[${idx}].cells[${cIdx}]`,
              errors,
            );
            if (coord) {
              const key = `${coord.q},${coord.r}`;
              if (localKeys.has(key)) {
                errors.push({
                  field: `spec.pieces[${idx}].cells[${cIdx}]`,
                  message: `Duplicate cell (${coord.q},${coord.r}) in piece`,
                });
              }
              localKeys.add(key);
            }
          });
          totalPieceCells += piece.cells.length;
        }
      });
    }

    if (
      figureKeys.size > 0 &&
      totalPieceCells > 0 &&
      totalPieceCells !== figureKeys.size
    ) {
      errors.push({
        field: 'spec.pieces',
        message: `Total piece cells (${totalPieceCells}) must equal figure cells (${figureKeys.size})`,
      });
    }

    if (!Array.isArray(spec.solution) || spec.solution.length === 0) {
      errors.push({
        field: 'spec.solution',
        message: 'spec.solution must be a non-empty array of placements',
      });
    } else {
      const placedIds = new Set<string>();
      spec.solution.forEach((step, idx) => {
        if (!isRecord(step)) {
          errors.push({
            field: `spec.solution[${idx}]`,
            message: 'solution entry must be an object',
          });
          return;
        }
        if (typeof step.pieceId !== 'string' || !pieceIds.has(step.pieceId)) {
          errors.push({
            field: `spec.solution[${idx}].pieceId`,
            message: 'solution pieceId must reference a piece in spec.pieces',
          });
        } else {
          placedIds.add(step.pieceId);
        }
        if (
          typeof step.rotation !== 'number' ||
          !Number.isSafeInteger(step.rotation) ||
          step.rotation < 0 ||
          step.rotation > 5
        ) {
          errors.push({
            field: `spec.solution[${idx}].rotation`,
            message: 'rotation must be an integer between 0 and 5',
          });
        }
        parseHexCoord(step.anchor, `spec.solution[${idx}].anchor`, errors);
      });
      if (pieceIds.size > 0 && placedIds.size !== pieceIds.size) {
        errors.push({
          field: 'spec.solution',
          message: 'solution must place every piece declared in spec.pieces',
        });
      }
    }

    if (
      typeof spec.timeLimitSec !== 'number' ||
      !Number.isSafeInteger(spec.timeLimitSec) ||
      spec.timeLimitSec < 1
    ) {
      errors.push({
        field: 'spec.timeLimitSec',
        message: 'timeLimitSec must be an integer >= 1',
      });
    }

    if (errors.length > 0) {
      throw new ValidationError('Invalid hexa-fit level spec', errors);
    }
  }
}

const SORT_ALLOWED_KEYS = new Set([
  'radius',
  'colors',
  'goals',
  'seed',
  'blocked',
  'initialStacks',
]);

/** Validates HexaSortSpec according to docs/specs/game-rules-v1.md. */
export class HexaSortSpecValidator implements ILevelSpecValidator {
  validate(spec: unknown): void {
    if (!isRecord(spec)) {
      throw new ValidationError('Invalid hexa-sort level spec', [
        { field: 'spec', message: 'spec must be an object' },
      ]);
    }

    const errors: FieldValidationError[] = [];
    for (const key of Object.keys(spec)) {
      if (!SORT_ALLOWED_KEYS.has(key)) {
        errors.push({
          field: `spec.${key}`,
          message: `Unexpected field "${key}" in hexa-sort spec`,
        });
      }
    }

    const radius =
      typeof spec.radius === 'number' &&
      Number.isSafeInteger(spec.radius) &&
      spec.radius >= 1 &&
      spec.radius <= 4
        ? spec.radius
        : undefined;
    if (radius === undefined) {
      errors.push({
        field: 'spec.radius',
        message: 'radius must be an integer between 1 and 4',
      });
    }

    const palette = new Set<string>();
    if (!Array.isArray(spec.colors) || spec.colors.length < 2) {
      errors.push({
        field: 'spec.colors',
        message: 'colors must contain at least 2 unique colour strings',
      });
    } else {
      spec.colors.forEach((color, idx) => {
        if (typeof color !== 'string' || color.trim().length === 0) {
          errors.push({
            field: `spec.colors[${idx}]`,
            message: 'colour must be a non-empty string',
          });
        } else if (palette.has(color)) {
          errors.push({
            field: `spec.colors[${idx}]`,
            message: `Duplicate colour "${color}"`,
          });
        } else {
          palette.add(color);
        }
      });
    }

    if (
      typeof spec.goals !== 'number' ||
      !Number.isSafeInteger(spec.goals) ||
      spec.goals < 1
    ) {
      errors.push({
        field: 'spec.goals',
        message: 'goals must be an integer >= 1',
      });
    }

    if (typeof spec.seed !== 'number' || !Number.isSafeInteger(spec.seed)) {
      errors.push({
        field: 'spec.seed',
        message: 'seed must be a safe integer',
      });
    }

    const blockedKeys = new Set<string>();
    if (!Array.isArray(spec.blocked)) {
      errors.push({
        field: 'spec.blocked',
        message: 'blocked must be an array of coordinates',
      });
    } else {
      spec.blocked.forEach((raw, idx) => {
        const coord = parseHexCoord(raw, `spec.blocked[${idx}]`, errors);
        if (coord) {
          if (radius !== undefined && hexDistanceFromOrigin(coord) > radius) {
            errors.push({
              field: `spec.blocked[${idx}]`,
              message: `Coordinate (${coord.q},${coord.r}) is outside radius ${radius}`,
            });
          }
          const key = `${coord.q},${coord.r}`;
          if (blockedKeys.has(key)) {
            errors.push({
              field: `spec.blocked[${idx}]`,
              message: `Duplicate blocked coordinate (${coord.q},${coord.r})`,
            });
          }
          blockedKeys.add(key);
        }
      });
    }

    const occupiedKeys = new Set<string>();
    if (!Array.isArray(spec.initialStacks)) {
      errors.push({
        field: 'spec.initialStacks',
        message: 'initialStacks must be an array',
      });
    } else {
      spec.initialStacks.forEach((entry, idx) => {
        if (!isRecord(entry) || !Array.isArray(entry.tiles)) {
          errors.push({
            field: `spec.initialStacks[${idx}]`,
            message: 'initial stack must have at and tiles',
          });
          return;
        }
        const at = parseHexCoord(
          entry.at,
          `spec.initialStacks[${idx}].at`,
          errors,
        );
        if (at) {
          if (radius !== undefined && hexDistanceFromOrigin(at) > radius) {
            errors.push({
              field: `spec.initialStacks[${idx}].at`,
              message: `Coordinate (${at.q},${at.r}) is outside radius ${radius}`,
            });
          }
          const key = `${at.q},${at.r}`;
          if (blockedKeys.has(key)) {
            errors.push({
              field: `spec.initialStacks[${idx}].at`,
              message: `Initial stack (${at.q},${at.r}) overlaps a blocked cell`,
            });
          }
          if (occupiedKeys.has(key)) {
            errors.push({
              field: `spec.initialStacks[${idx}].at`,
              message: `Duplicate initial stack coordinate (${at.q},${at.r})`,
            });
          }
          occupiedKeys.add(key);
        }

        if (entry.tiles.length === 0) {
          errors.push({
            field: `spec.initialStacks[${idx}].tiles`,
            message: 'tiles must not be empty',
          });
        } else {
          const validTiles: string[] = [];
          entry.tiles.forEach((tile, tIdx) => {
            if (typeof tile !== 'string' || !palette.has(tile)) {
              errors.push({
                field: `spec.initialStacks[${idx}].tiles[${tIdx}]`,
                message: `tile colour "${String(tile)}" is not in spec.colors`,
              });
            } else {
              validTiles.push(tile);
            }
          });
          if (topRunLength(validTiles) >= SORT_CLEAR_THRESHOLD) {
            errors.push({
              field: `spec.initialStacks[${idx}].tiles`,
              message: `initial stack top run must be < ${SORT_CLEAR_THRESHOLD}`,
            });
          }
        }
      });
    }

    if (radius !== undefined) {
      const totalCells = 1 + 3 * radius * (radius + 1);
      if (totalCells - blockedKeys.size - occupiedKeys.size < 1) {
        errors.push({
          field: 'spec.initialStacks',
          message: 'level must leave at least one empty playable cell',
        });
      }
    }

    if (errors.length > 0) {
      throw new ValidationError('Invalid hexa-sort level spec', errors);
    }
  }
}

export function createDefaultLevelSpecRegistry(): LevelSpecValidatorRegistry {
  return new LevelSpecValidatorRegistry()
    .register('hexa-fit', new HexaFitSpecValidator())
    .register('hexa-sort', new HexaSortSpecValidator());
}

export function validateLevelDefinition(
  input: {
    readonly gameId: string;
    readonly levelId: string;
    readonly order: number;
    readonly version: number;
    readonly spec: unknown;
  },
  registry: LevelSpecValidatorRegistry,
): LevelDefinition {
  const gameId = validateLevelGameId(input.gameId);
  const levelId = validateLevelId(input.levelId);

  const headerErrors: FieldValidationError[] = [];
  if (!Number.isSafeInteger(input.order) || input.order < 1) {
    headerErrors.push({
      field: 'order',
      message: 'order must be an integer >= 1',
    });
  }
  if (!Number.isSafeInteger(input.version) || input.version < 1) {
    headerErrors.push({
      field: 'version',
      message: 'version must be an integer >= 1',
    });
  }
  if (headerErrors.length > 0) {
    throw new ValidationError('Invalid level header', headerErrors);
  }

  registry.validate(gameId, input.spec);

  return {
    gameId,
    levelId,
    order: input.order,
    version: input.version,
    spec: input.spec,
  };
}
