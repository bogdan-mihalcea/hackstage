import * as SecureStore from "expo-secure-store";

import { SERVERS, type ServerId } from "@/config";

export type Server = (typeof SERVERS)[number];

const SERVER_KEY = "seed.api-server";
const defaultServer = SERVERS[0];
const listeners = new Set<(id: ServerId) => void>();

let selectedServer: Server = defaultServer;
let serverLoad: Promise<void> | undefined;
let serverWrites = Promise.resolve();

function selectServer(server: Server): void {
  if (selectedServer !== server) {
    selectedServer = server;
    for (const listener of listeners) listener(server.id);
  }
}

export function loadServer(): Promise<ServerId> {
  serverLoad ??= SecureStore.getItemAsync(SERVER_KEY)
    .catch(() => null)
    .then((id) => selectServer(SERVERS.find((server) => server.id === id) ?? defaultServer));
  return serverLoad.then(() => selectedServer.id);
}

export function getServer(): Server {
  return selectedServer;
}

export function getApiOrigin(): string {
  return selectedServer.origin;
}

export function setServer(id: ServerId): Promise<void> {
  const pending = serverWrites.then(async () => {
    await loadServer();
    const server = SERVERS.find((candidate) => candidate.id === id);
    if (!server || server === selectedServer) return;

    await SecureStore.setItemAsync(SERVER_KEY, id);
    selectServer(server);
  });
  serverWrites = pending.catch(() => undefined);
  return pending;
}

export function subscribe(listener: (id: ServerId) => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
