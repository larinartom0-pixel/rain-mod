import { RainWorldMod } from '../types/mod';
import { buildLivingCyclesMod } from './mods/livingCycles/livingCyclesMod';

export function buildStarterMods(): RainWorldMod[] {
  return [buildLivingCyclesMod()];
}
