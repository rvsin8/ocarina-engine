import type { SceneBuild } from '@gameplay/game';
import { lohri } from './ch1';
import { evening, then } from './ch2';
export const papaScenes: Record<string, SceneBuild> = { 'k-lohri': lohri, 'k-then': then, 'k-then-eve': evening };
