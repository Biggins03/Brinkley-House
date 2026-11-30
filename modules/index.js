import shellAt from './shell-at.js';
import lightPrims from './light-prims.js';
import gardenCompass from './garden-compass.js';
import atticV from './attic-v.js';

// Install order matters: shell first, then light, yard, attic.
export const modules = [
  { id: 'shell-at', install: shellAt },
  { id: 'light-prims', install: lightPrims },
  { id: 'garden-compass', install: gardenCompass },
  { id: 'attic-v', install: atticV },
];

export default modules;
