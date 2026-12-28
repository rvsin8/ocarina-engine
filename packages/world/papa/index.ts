import type { SceneBuild } from '@gameplay/game';
import { lohri } from './ch1';
import { evening, morning } from './ch2';
export const papaScenes: Record<string, SceneBuild> = { 'k-lohri': lohri, 'k-then': morning, 'k-then-eve': evening };
