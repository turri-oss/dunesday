/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** WebSocket address of the multiplayer relay, e.g. wss://relay.example.com */
  readonly VITE_RELAY_URL?: string;
}
