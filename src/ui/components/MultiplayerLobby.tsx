/**
 * Multiplayer room lobby overlay and session controller for creating, joining, sharing, and leaving rooms,
 * plus player username editing.
 * Functional specs: ui:multiplayer-rooms-ui, ui:player-username-input
 */

import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { Game, MAX_NAME_LENGTH, isValidRoomCode, randomHatColor, sanitizeName } from '../../engine';
import { COLORS } from '../constants';
import { Screen, type ScreenPrompts } from '../screen';
import { GameCanvas } from './GameCanvas';
import './MultiplayerLobby.css';

const NAME_STORAGE_KEY = 'dunesdayName';

// ui:multiplayer-rooms-ui - canonical shareable room URL excluding local query params
export function canonicalRoomUrl(
  roomCode: string,
  loc: Pick<Location, 'origin' | 'pathname'> = window.location,
): string {
  return `${loc.origin}${loc.pathname}?room=${encodeURIComponent(roomCode)}`;
}

// ui:multiplayer-rooms-ui - generate a valid lowercase alphanumeric room code
export function generateRoomCode(rand: () => number = Math.random): string {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(rand() * chars.length) % chars.length];
  }
  return code;
}

function readInitialRoom(search: string): string | null {
  const raw = new URLSearchParams(search).get('room');
  if (!raw) return null;
  const normalized = raw.trim().toLowerCase();
  return isValidRoomCode(normalized) ? normalized : null;
}

// ui:player-username-input - initialize username from ?name= query param or localStorage
function readInitialName(search: string): string | undefined {
  const raw = new URLSearchParams(search).get('name');
  if (raw) {
    const sanitized = sanitizeName(raw, '');
    if (sanitized) return sanitized;
  }
  try {
    const stored = localStorage.getItem(NAME_STORAGE_KEY);
    if (stored) {
      const sanitized = sanitizeName(stored, '');
      if (sanitized) return sanitized;
    }
  } catch {
    // ignore storage errors
  }
  return undefined;
}

export interface MultiplayerLobbyProps {
  relayUrl?: string | null;
  initialSearch?: string;
}

// ui:multiplayer-rooms-ui - room overlay and session controller in the React app shell
export function MultiplayerLobby({
  relayUrl = (import.meta.env.VITE_RELAY_URL as string | undefined) ?? null,
  initialSearch = typeof window !== 'undefined' ? window.location.search : '',
}: MultiplayerLobbyProps = {}): ReactNode {
  const { screen, game } = useMemo(() => {
    const initialRoom = readInitialRoom(initialSearch);
    const initialName = readInitialName(initialSearch);
    const g = new Game({
      profile: { name: initialName, hat: randomHatColor() },
      room: initialRoom,
      relayUrl,
    });
    const s = new Screen(g, (session) => {
      if (session.room) {
        return session.requestStart();
      }
      session.start();
      return true;
    });
    return { screen: s, game: g };
  }, [relayUrl, initialSearch]);

  const [room, setRoom] = useState<string | null>(() => game.room);
  const [connection, setConnection] = useState(() => game.connection);
  const [playerCount, setPlayerCount] = useState(() => game.playerCount);
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState<string>(() => game.profile.name);

  const syncState = useCallback(() => {
    setRoom((prev) => (prev === game.room ? prev : game.room));
    setConnection((prev) => (prev === game.connection ? prev : game.connection));
    setPlayerCount((prev) => (prev === game.playerCount ? prev : game.playerCount));
  }, [game]);

  const handleCreateRoom = () => {
    const code = generateRoomCode();
    if (game.joinRoom(code)) {
      window.history.replaceState(null, '', canonicalRoomUrl(code));
      syncState();
    }
  };

  const handleLeaveRoom = () => {
    game.leaveRoom();
    window.history.replaceState(null, '', `${window.location.origin}${window.location.pathname}`);
    setCopied(false);
    syncState();
  };

  const handleCopyLink = () => {
    if (!room) return;
    const url = canonicalRoomUrl(room);
    void navigator.clipboard?.writeText(url).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  const prompts = useCallback((s: Screen): ScreenPrompts | undefined => {
    if (!s.game.room) return undefined;
    if (!s.game.isHost) {
      const wait = { text: 'WAITING FOR HOST...', color: COLORS.metal };
      return { startPrompt: wait, gameOverPrompt: wait };
    }
    if (s.game.connection !== 'online') {
      const conn = { text: 'CONNECTING...', color: COLORS.metal };
      return { startPrompt: conn, gameOverPrompt: conn };
    }
    if (s.game.othersStillSkiing()) {
      const skiing = { text: 'WAITING FOR SKIERS...', color: COLORS.metal };
      return { startPrompt: skiing, gameOverPrompt: skiing };
    }
    return undefined;
  }, []);

  const stopProp = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
  };

  // ui:player-username-input - sanitize username, update GameSession, and persist to localStorage
  const handleNameChange = (raw: string) => {
    const cleaned = raw
      .toUpperCase()
      .replace(/[^A-Z0-9 -]/g, '')
      .slice(0, MAX_NAME_LENGTH);
    setName(cleaned);
    const sanitized = sanitizeName(cleaned, '');
    if (sanitized) {
      game.setProfile({ name: sanitized });
      try {
        localStorage.setItem(NAME_STORAGE_KEY, sanitized);
      } catch {
        // ignore storage errors
      }
    }
  };

  return (
    <GameCanvas screen={screen} prompts={prompts} onFrame={syncState}>
      <div className="lobby-bar" aria-label="Multiplayer lobby">
        <input
          type="text"
          className="lobby-name-input"
          aria-label="Player username"
          value={name}
          maxLength={MAX_NAME_LENGTH}
          onChange={(e) => handleNameChange(e.target.value)}
          onBlur={() => setName(game.profile.name)}
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === 'Enter') {
              e.currentTarget.blur();
            }
          }}
          onPointerDown={stopProp}
          onMouseDown={stopProp}
          onTouchStart={stopProp}
          onClick={stopProp}
        />
        {room ? (
          <div className="lobby-pill">
            <span className="lobby-room">ROOM {room.toUpperCase()}</span>
            <span className="lobby-meta">
              {playerCount} {playerCount === 1 ? 'SKIER' : 'SKIERS'} · {connection.toUpperCase()}
            </span>
            <button
              type="button"
              className="lobby-btn"
              onPointerDown={stopProp}
              onMouseDown={stopProp}
              onTouchStart={stopProp}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                handleCopyLink();
              }}
            >
              {copied ? 'COPIED!' : 'COPY LINK'}
            </button>
            <button
              type="button"
              className="lobby-btn lobby-btn-leave"
              onPointerDown={stopProp}
              onMouseDown={stopProp}
              onTouchStart={stopProp}
              onClick={(e) => {
                e.stopPropagation();
                e.currentTarget.blur();
                handleLeaveRoom();
              }}
            >
              LEAVE
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="lobby-btn"
            onPointerDown={stopProp}
            onMouseDown={stopProp}
            onTouchStart={stopProp}
            onClick={(e) => {
              e.stopPropagation();
              e.currentTarget.blur();
              handleCreateRoom();
            }}
          >
            CREATE ROOM
          </button>
        )}
      </div>
    </GameCanvas>
  );
}
