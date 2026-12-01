import type { WebSocketLike } from "../transport/web-socket-like";

export class FakeSocket implements WebSocketLike {
  readyState = 0;
  readonly sent: string[] = [];
  closeCalls = 0;
  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(readonly url: string) {}

  send(data: string): void {
    this.sent.push(data);
  }

  // What the page does on purpose: the browser still fires a close event afterwards.
  close(): void {
    this.closeCalls += 1;
    this.readyState = 3;
    this.onclose?.(new CloseEvent("close", { code: 1000 }));
  }

  // What happens when the other end goes away, with the code the server gave.
  drop(code = 1006): void {
    this.readyState = 3;
    this.onclose?.(new CloseEvent("close", { code }));
  }

  open(): void {
    this.readyState = 1;
    this.onopen?.(new Event("open"));
  }

  receive(data: unknown): void {
    this.onmessage?.(new MessageEvent("message", { data }));
  }
}
