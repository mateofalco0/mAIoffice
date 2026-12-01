import { useEffect, useRef, useState } from "react";
import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import { applyServerMessage, recordUserMessage } from "../domain/office-reducer";
import { initialOfficeState } from "../domain/office-state";
import { OfficeConnection, type ConnectionStatus } from "../transport/office-connection";
import type { SocketFactory } from "../transport/web-socket-like";
import { AgentList } from "./agent-list";
import type { BrowserMessage } from "../domain/browser-message";
import { ChatPanel } from "./chat-panel";
import { CreateAgentForm } from "./create-agent-form";

interface AppProps {
  readonly serverUrl: string;
  readonly pairingCode: string | null;
  readonly socketFactory?: SocketFactory;
}

const STATUS_LABELS: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  open: "Connected",
  closed: "Disconnected",
};

export function App({ serverUrl, pairingCode, socketFactory }: AppProps) {
  const [office, setOffice] = useState(initialOfficeState);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const connection = useRef<OfficeConnection | null>(null);

  useEffect(() => {
    if (pairingCode === null) return;
    const url = `${serverUrl}/ws/browser/${encodeURIComponent(pairingCode)}`;
    const opened = new OfficeConnection(
      url,
      {
        onMessage: (message) => { setOffice((current) => applyServerMessage(current, message)); },
        onStatus: (next) => {
          setStatus(next);
          // The connector reads the agents from disk, so the list is asked for on every connection.
          if (next === "open") connection.current?.send({ type: "agents_list_requested" });
        },
      },
      socketFactory,
    );
    connection.current = opened;
    return () => {
      opened.close();
      connection.current = null;
    };
  }, [serverUrl, pairingCode, socketFactory]);

  function createAgent(request: BrowserMessage): void {
    connection.current?.send(request);
  }

  function sendToOrchestrator(text: string): void {
    const delivered = connection.current?.send({
      type: "chat_message_sent",
      agent_id: ORCHESTRATOR_ID,
      text,
    });
    if (delivered === true) setOffice((current) => recordUserMessage(current, ORCHESTRATOR_ID, text));
  }

  return (
    <main>
      <h1>Office</h1>
      {pairingCode === null ? (
        <p>Open this page with the pairing code your connector printed, as ?code=…</p>
      ) : (
        <p>{STATUS_LABELS[status]}</p>
      )}
      <AgentList agents={office.agents} />
      <CreateAgentForm canCreate={status === "open"} onCreate={createAgent} />
      <ChatPanel entries={office.chat} canSend={status === "open"} onSend={sendToOrchestrator} />
    </main>
  );
}
