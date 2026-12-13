import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LevelDefinition } from '../src/domain/entities';
import {
  createDefaultLevelSpecRegistry,
  validateLevelDefinition,
} from '../src/domain/levels';

const SEED_ROOT = join(__dirname, 'seed-levels');
const SEED_FOLDERS = ['hexa-fit', 'hexa-sort'] as const;

/** Loads and validates all bundled seed levels (15 Hexa Fit + 10 Hexa Sort). */
export function loadValidatedSeedLevels(): readonly LevelDefinition[] {
  const registry = createDefaultLevelSpecRegistry();
  const levels: LevelDefinition[] = [];

  for (const folder of SEED_FOLDERS) {
    const dir = join(SEED_ROOT, folder);
    const files = readdirSync(dir)
      .filter((name) => name.endsWith('.json'))
      .sort();

    for (const file of files) {
      const raw = JSON.parse(
        readFileSync(join(dir, file), 'utf8'),
      ) as LevelDefinition;
      levels.push(validateLevelDefinition(raw, registry));
    }
  }

  return levels;
}
