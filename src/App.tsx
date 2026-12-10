import type { ComponentType } from 'react';
import { GameCanvas } from './sp_ui';

const mpUi = import.meta.glob<{ MultiplayerGame?: ComponentType }>('./mp_ui/index.ts', {
  eager: true,
});
const MultiplayerGame = Object.values(mpUi)[0]?.MultiplayerGame;

export default function App() {
  return MultiplayerGame ? <MultiplayerGame /> : <GameCanvas />;
}
