import { isHatColor, type GameOptions, type HatColor } from './engine';

/**
 * Where the game's settings come from: the page address, saved preferences and
 * the build. This is the only place the interface hands the engine anything
 * about rooms; the engine does the rest.
 *
 *   ?room=CODE   join a room (needs VITE_RELAY_URL at build time)
 *   ?name=NAME   the name other players see
 */

const HAT_KEY = 'dunesdayHat';

export function saveHat(hat: HatColor) {
  localStorage.setItem(HAT_KEY, hat);
}

export function gameOptions(): GameOptions {
  const params = new URLSearchParams(location.search);
  const hat = localStorage.getItem(HAT_KEY);
  return {
    profile: {
      name: params.get('name') ?? undefined,
      hat: isHatColor(hat) ? hat : undefined,
    },
    room: params.get('room'),
    relayUrl: import.meta.env.VITE_RELAY_URL || null,
  };
}
