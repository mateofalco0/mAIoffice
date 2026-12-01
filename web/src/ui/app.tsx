import { useEffect, useRef, useState, type ReactNode } from "react";
import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import { applyServerMessage, recordUserMessage } from "../domain/office-reducer";
import { initialOfficeState } from "../domain/office-state";
import { OfficeConnection, type ConnectionStatus } from "../transport/office-connection";
import type { SocketFactory } from "../transport/web-socket-like";
import { AgentList } from "./agent-list";
import type { BrowserMessage } from "../domain/browser-message";
import { ChatPanel } from "./chat-panel";
import { OfficeCanvas } from "./office-canvas";
import { useReducedMotion } from "./use-reduced-motion";
import { CreateAgentForm } from "./create-agent-form";
import { SectorForm } from "./sector-form";
import type { AgentCreateRequested } from "../protocol/messages";
import { PermissionPrompts } from "./permission-prompts";

interface AppProps {
  readonly serverUrl: string;
  readonly onUnauthorized: () => void;
  readonly account: ReactNode;
  readonly socketFactory?: SocketFactory;
}

const STATUS_LABELS: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  open: "Connected",
  reconnecting: "Reconnecting…",
  unauthorized: "Your session ended. Sign in again.",
  closed: "Disconnected",
};

export function App({ serverUrl, onUnauthorized, account, socketFactory }: AppProps) {
  const [office, setOffice] = useState(initialOfficeState);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [recipient, setRecipient] = useState<string>(ORCHESTRATOR_ID);
  const [formOpen, setFormOpen] = useState(false);
  const [sectorFormOpen, setSectorFormOpen] = useState(false);
  const connection = useRef<OfficeConnection | null>(null);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const url = `${serverUrl}/ws/browser`;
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
  }, [serverUrl, socketFactory]);

  useEffect(() => {
    if (status === "unauthorized") onUnauthorized();
  }, [status, onUnauthorized]);

  function createAgent(request: BrowserMessage): void {
    connection.current?.send(request);
    setFormOpen(false);
  }

  function createSector(requests: AgentCreateRequested[]): void {
    for (const request of requests) connection.current?.send(request);
    setSectorFormOpen(false);
  }

  function answerPermission(requestId: string, allowed: boolean): void {
    connection.current?.send({ type: "permission_answered", request_id: requestId, allowed });
  }

  function dismissAgent(name: string): void {
    connection.current?.send({ type: "agent_dismiss_requested", name });
  }

  function startNewConversation(agentId: string): void {
    connection.current?.send({ type: "conversation_reset_requested", agent_id: agentId });
  }

  // A dismissed agent leaves the roster, so what the user was writing to goes back to chelo.
  const activeRecipient = office.agents.some((agent) => agent.id === recipient)
    ? recipient
    : ORCHESTRATOR_ID;

  function sendToRecipient(text: string): void {
    const delivered = connection.current?.send({
      type: "chat_message_sent",
      agent_id: activeRecipient,
      text,
    });
    if (delivered === true) setOffice((current) => recordUserMessage(current, activeRecipient, text));
  }

  // The page can be connected to the server while the connector it talks to is away.
  const canAct = status === "open" && office.connectorOnline !== false;

  return (
    <main className="office">
      <header className="topbar">
        <h1>Office</h1>
        <p className="connection" data-state={status}>
          {STATUS_LABELS[status]}
        </p>
        {account}
      </header>
      <section className="stage">
        <OfficeCanvas agents={office.agents} reducedMotion={reducedMotion} />
      </section>
      <aside className="side">
        {office.connectorOnline === false && (
          <p role="status" className="notice">
            Your connector is offline. Start it again and this page will pick up where it left off.
          </p>
        )}
        <PermissionPrompts requests={office.permissions} onAnswer={answerPermission} />
        <ChatPanel
          recipient={activeRecipient}
          entries={office.chat}
          canSend={canAct}
          onSend={sendToRecipient}
        />
      </aside>
      <footer className="roster">
        <AgentList
          agents={office.agents}
          selectedId={activeRecipient}
          onSelect={setRecipient}
          onDismiss={dismissAgent}
          onNewConversation={startNewConversation}
          canManage={canAct}
        />
        <div className="new-agent">
          <button
            type="button"
            aria-expanded={formOpen}
            onClick={() => {
              setFormOpen((open) => !open);
            }}
          >
            New agent
          </button>
          {formOpen && <CreateAgentForm canCreate={canAct} onCreate={createAgent} />}
        </div>
        <div className="new-agent">
          <button
            type="button"
            aria-expanded={sectorFormOpen}
            onClick={() => {
              setSectorFormOpen((open) => !open);
            }}
          >
            New sector
          </button>
          {sectorFormOpen && <SectorForm canCreate={canAct} onCreate={createSector} />}
        </div>
      </footer>
    </main>
  );
}
