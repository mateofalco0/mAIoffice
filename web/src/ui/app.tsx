import { useEffect, useRef, useState, type ReactNode } from "react";
import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import { applyServerMessage, recordUserMessage } from "../domain/office-reducer";
import { initialOfficeState } from "../domain/office-state";
import { occupancyOf } from "../domain/sectors";
import { OfficeConnection, type ConnectionStatus } from "../transport/office-connection";
import type { SocketFactory } from "../transport/web-socket-like";
import { AgentList } from "./agent-list";
import type { BrowserMessage } from "../domain/browser-message";
import { ChatPanel } from "./chat-panel";
import { Dialog } from "./dialog";
import { OfficeCanvas } from "./office-canvas";
import { useReducedMotion } from "./use-reduced-motion";
import { CreateAgentForm } from "./create-agent-form";
import { PermissionPrompts } from "./permission-prompts";
import { SectorsPanel } from "./sectors-panel";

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

// Only one window is open at a time.
type OpenWindow = "new-agent" | "sectors" | null;

export function App({ serverUrl, onUnauthorized, account, socketFactory }: AppProps) {
  const [office, setOffice] = useState(initialOfficeState);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [recipient, setRecipient] = useState<string>(ORCHESTRATOR_ID);
  const [openWindow, setOpenWindow] = useState<OpenWindow>(null);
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
    setOpenWindow(null);
  }

  function renameSector(slot: number, name: string): void {
    connection.current?.send({ type: "sector_rename_requested", slot, name });
  }

  function answerPermission(requestId: string, allowed: boolean): void {
    connection.current?.send({ type: "permission_answered", request_id: requestId, allowed });
  }

  function dismissAgent(name: string): void {
    connection.current?.send({ type: "agent_dismiss_requested", name });
  }

  // Starting over with an agent usually means going on to talk to it, so it becomes the recipient.
  function startNewConversation(agentId: string): void {
    connection.current?.send({ type: "conversation_reset_requested", agent_id: agentId });
    setRecipient(agentId);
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
        <div className="topbar-actions">
          <button
            type="button"
            onClick={() => {
              setOpenWindow("new-agent");
            }}
          >
            New agent
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenWindow("sectors");
            }}
          >
            Sectors
          </button>
        </div>
        {account}
      </header>
      <section className="stage">
        <OfficeCanvas agents={office.agents} sectorNames={office.sectors} reducedMotion={reducedMotion} />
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
          sectors={office.sectors}
          canManage={canAct}
        />
      </footer>
      {openWindow === "new-agent" && (
        <Dialog
          title="New agent"
          onClose={() => {
            setOpenWindow(null);
          }}
        >
          <CreateAgentForm
            canCreate={canAct}
            onCreate={createAgent}
            sectors={office.sectors}
            occupancy={occupancyOf(office.agents)}
          />
        </Dialog>
      )}
      {openWindow === "sectors" && (
        <Dialog
          title="Sectors"
          onClose={() => {
            setOpenWindow(null);
          }}
        >
          <SectorsPanel names={office.sectors} canRename={canAct} onRename={renameSector} />
        </Dialog>
      )}
    </main>
  );
}
