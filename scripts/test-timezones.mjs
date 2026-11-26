// Rejoue toute la suite de tests dans plusieurs fuseaux horaires, avec et sans changement d'heure.
import { spawnSync } from 'node:child_process';

const zones = [
  'Africa/Abidjan', // UTC+0, pas de changement d'heure
  'Africa/Douala', // UTC+1, pas de changement d'heure
  'Europe/Paris', // UTC+1/+2, changements en mars et octobre (Brest)
  'America/New_York', // UTC-5/-4, changements à d'autres dates
  'Pacific/Auckland', // UTC+12/+13, hémisphère sud
];

let failed = false;
for (const zone of zones) {
  const result = spawnSync('npx', ['vitest', 'run', '--silent'], {
    env: { ...process.env, TEST_TZ: zone },
    stdio: ['ignore', 'pipe', 'pipe'],
    shell: true,
    encoding: 'utf8',
  });
  const summary = (result.stdout + result.stderr).split('\n').find(line => line.includes('Tests '));
  console.log(`${zone.padEnd(18)} ${result.status === 0 ? 'OK ' : 'ÉCHEC'} ${summary?.replace(/\x1b\[[0-9;]*m/g, '').trim() ?? ''}`);
  if (result.status !== 0) failed = true;
}
process.exit(failed ? 1 : 0);
