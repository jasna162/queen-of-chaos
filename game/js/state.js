// Central, inspectable game state shared by the engine and interface.
export const gameState = {
  started: false, paused: true, health: 100, enemyHealth: 100,
  currentLevel: 0, secretMode: false, muted: false,
};
export function syncGameState(values) { Object.assign(gameState, values); }
