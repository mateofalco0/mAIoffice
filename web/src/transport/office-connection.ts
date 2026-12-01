import type { BrowserMessage } from "../domain/browser-message";
import type { ServerMessage } from "../domain/server-message";
import { parseServerMessage } from "./parse-server-message";
import type { SocketFactory, WebSocketLike } from "./web-socket-like";

export type ConnectionStatus = "connecting" | "open" | "reconnecting" | "unauthorized" | "closed";

export interface ConnectionHandlers {
  onMessage(message: ServerMessage): void;
  onStatus(status: ConnectionStatus): void;
}

const SOCKET_OPEN = 1;
// The server closes with these when the session is not valid or the page comes from a site it
// does not know, and asking again would only get the same answer.
const REFUSED_CLOSE_CODES: readonly number[] = [4401, 4403];
const FIRST_RETRY_DELAY_MS = 1000;
const MAX_RETRY_DELAY_MS = 15000;

const browserSocket: SocketFactory = (url) => new WebSocket(url);

export class OfficeConnection {
  private socket: WebSocketLike;
  private failedAttempts = 0;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private stopped = false;

  constructor(
    private readonly url: string,
    private readonly handlers: ConnectionHandlers,
    private readonly socketFactory: SocketFactory = browserSocket,
  ) {
    handlers.onStatus("connecting");
    this.socket = this.openSocket();
  }

  // False means nothing was sent, so the caller must not show the message as delivered.
  send(message: BrowserMessage): boolean {
    if (this.socket.readyState !== SOCKET_OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  close(): void {
    this.stopped = true;
    if (this.retryTimer !== null) clearTimeout(this.retryTimer);
    this.socket.close();
  }

  private openSocket(): WebSocketLike {
    const socket = this.socketFactory(this.url);
    socket.onopen = () => {
      this.failedAttempts = 0;
      this.handlers.onStatus("open");
    };
    socket.onclose = (event) => {
      this.handleClosed(event.code);
    };
    socket.onmessage = (event) => {
      if (typeof event.data !== "string") return;
      const message = parseServerMessage(event.data);
      if (message !== null) this.handlers.onMessage(message);
    };
    return socket;
  }

  private handleClosed(code: number): void {
    if (this.stopped) {
      this.handlers.onStatus("closed");
      return;
    }
    if (REFUSED_CLOSE_CODES.includes(code)) {
      this.stopped = true;
      this.handlers.onStatus("unauthorized");
      return;
    }
    this.handlers.onStatus("reconnecting");
    const delay = Math.min(FIRST_RETRY_DELAY_MS * 2 ** this.failedAttempts, MAX_RETRY_DELAY_MS);
    this.failedAttempts += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      this.socket = this.openSocket();
    }, delay);
  }
}
