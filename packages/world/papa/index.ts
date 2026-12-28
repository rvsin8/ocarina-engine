import type { SceneBuild } from '@gameplay/game';
import { lohri } from './ch1';
import { evening, morning } from './ch2';
import './ch3';
import { mela4 } from './ch4';
import { leave5 } from './ch5';
import { away6 } from './ch6';
export const papaScenes: Record<string, SceneBuild> = { 'k-lohri': lohri, 'k-then': morning, 'k-then-eve': evening, ...mela4, ...leave5, ...away6 };
