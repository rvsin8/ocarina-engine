import { gateScenes } from './gate';
import { papaScenes } from '../papa';
import type { SceneBuild } from '@gameplay/game';
import { buildField } from './field';
import { buildHollow } from './hollow';
import { buildLab } from './lab';
import { buildLonghouse, buildVillage } from './village';
/** Every scene the game can enter. Adding one is one builder function and one line here. */
export const SCENES: Record<string, SceneBuild> = { village: buildVillage, longhouse: buildLonghouse, field: buildField, hollow: buildHollow, lab: buildLab, ...gateScenes, ...papaScenes };
