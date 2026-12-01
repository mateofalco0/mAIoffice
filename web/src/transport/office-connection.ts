import type { BrowserMessage } from "../domain/browser-message";
import type { ServerMessage } from "../domain/server-message";
import { parseServerMessage } from "./parse-server-message";
import type { SocketFactory, WebSocketLike } from "./web-socket-like";

export type ConnectionStatus = "connecting" | "open" | "closed";

export interface ConnectionHandlers {
  onMessage(message: ServerMessage): void;
  onStatus(status: ConnectionStatus): void;
}

const SOCKET_OPEN = 1;

const browserSocket: SocketFactory = (url) => new WebSocket(url);

export class OfficeConnection {
  private readonly socket: WebSocketLike;

  constructor(url: string, handlers: ConnectionHandlers, socketFactory: SocketFactory = browserSocket) {
    this.socket = socketFactory(url);
    handlers.onStatus("connecting");
    this.socket.onopen = () => { handlers.onStatus("open"); };
    this.socket.onclose = () => { handlers.onStatus("closed"); };
    this.socket.onmessage = (event) => {
      if (typeof event.data !== "string") return;
      const message = parseServerMessage(event.data);
      if (message !== null) handlers.onMessage(message);
    };
  }

  // False means nothing was sent, so the caller must not show the message as delivered.
  send(message: BrowserMessage): boolean {
    if (this.socket.readyState !== SOCKET_OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  close(): void {
    this.socket.close();
  }
}
