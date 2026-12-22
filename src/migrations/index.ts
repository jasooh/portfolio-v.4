import * as migration_20261222_082307_initial from './20261222_082307_initial';

export const migrations = [
  {
    up: migration_20261222_082307_initial.up,
    down: migration_20261222_082307_initial.down,
    name: '20261222_082307_initial'
  },
];
