import { useEffect, useRef, useState, type ReactNode } from "react";
import { conversationWith } from "../domain/chat-entry";
import { ORCHESTRATOR_ID } from "../domain/orchestrator";
import { applyServerMessage, recordUserMessage } from "../domain/office-reducer";
import { initialOfficeState } from "../domain/office-state";
import { occupancyOf } from "../domain/sectors";
import { shouldChime, toggleAgentSound, toggleSound } from "../domain/sound-preferences";
import type { AgentStatus } from "../protocol/messages";
import { OfficeConnection, type ConnectionStatus } from "../transport/office-connection";
import type { SocketFactory } from "../transport/web-socket-like";
import { AgentList } from "./agent-list";
import type { BrowserMessage } from "../domain/browser-message";
import { ChatPanel } from "./chat-panel";
import { Dialog } from "./dialog";
import { OfficeCanvas } from "./office-canvas";
import { useReducedMotion } from "./use-reduced-motion";
import { playChime } from "./chime";
import { CreateAgentForm } from "./create-agent-form";
import { PermissionPrompts } from "./permission-prompts";
import { SectorsPanel } from "./sectors-panel";
import { TeachAgentForm } from "./teach-agent-form";
import { useSoundPreferences } from "./use-sound-preferences";

interface AppProps {
  readonly serverUrl: string;
  readonly onUnauthorized: () => void;
  readonly account: ReactNode;
  readonly socketFactory?: SocketFactory;
  // The sound played when an agent finishes. It is a parameter so a test can listen for it.
  readonly chime?: () => void;
}

const STATUS_LABELS: Record<ConnectionStatus, string> = {
  connecting: "Connecting…",
  open: "Connected",
  reconnecting: "Reconnecting…",
  unauthorized: "Your session ended. Sign in again.",
  closed: "Disconnected",
};

// Only one window is open at a time.
type OpenWindow =
  | { readonly kind: "new-agent" }
  | { readonly kind: "sectors" }
  | { readonly kind: "teach"; readonly agentId: string }
  | null;

export function App({ serverUrl, onUnauthorized, account, socketFactory, chime = playChime }: AppProps) {
  const [office, setOffice] = useState(initialOfficeState);
  const [status, setStatus] = useState<ConnectionStatus>("connecting");
  const [recipient, setRecipient] = useState<string>(ORCHESTRATOR_ID);
  const [openWindow, setOpenWindow] = useState<OpenWindow>(null);
  const connection = useRef<OfficeConnection | null>(null);
  const reducedMotion = useReducedMotion();
  const [sound, changeSound] = useSoundPreferences();
  const lastStatuses = useRef(new Map<string, AgentStatus>());

  // An agent that was working and is idle again has finished, which is worth a sound.
  useEffect(() => {
    for (const agent of office.agents) {
      const finished = lastStatuses.current.get(agent.id) === "working" && agent.status === "idle";
      if (finished && shouldChime(sound, agent.id)) chime();
    }
    lastStatuses.current = new Map(office.agents.map((agent) => [agent.id, agent.status]));
  }, [office.agents, sound, chime]);

  useEffect(() => {
    const url = `${serverUrl}/ws/browser`;
    const opened = new OfficeConnection(
      url,
      {
        onMessage: (message) => {
          setOffice((current) => applyServerMessage(current, message));
          // The page can connect before the connector does, and then nobody answered the first
          // request for the agents. When the connector shows up, they are asked for again.
          if (message.type === "connector_status_changed" && message.online) {
            connection.current?.send({ type: "agents_list_requested" });
          }
        },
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

  function teachAgent(request: BrowserMessage): void {
    connection.current?.send(request);
    setOpenWindow(null);
  }

  function renameSector(slot: number, name: string): void {
    connection.current?.send({ type: "sector_rename_requested", slot, name });
  }

  function moveAgent(name: string, sector: number): void {
    connection.current?.send({ type: "agent_move_requested", name, sector });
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

  // The window goes away with the agent if it is dismissed while the window is open.
  const teaching =
    openWindow?.kind === "teach" ? office.agents.find((agent) => agent.id === openWindow.agentId) : undefined;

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
              setOpenWindow({ kind: "new-agent" });
            }}
          >
            New agent
          </button>
          <button
            type="button"
            onClick={() => {
              setOpenWindow({ kind: "sectors" });
            }}
          >
            Sectors
          </button>
          <button
            type="button"
            aria-pressed={sound.enabled}
            aria-label={sound.enabled ? "Turn sound off" : "Turn sound on"}
            onClick={() => {
              changeSound(toggleSound);
            }}
          >
            {sound.enabled ? "Sound: on" : "Sound: off"}
          </button>
        </div>
        {account}
      </header>
      <section className="stage">
        <OfficeCanvas
          agents={office.agents}
          sectorNames={office.sectors}
          reducedMotion={reducedMotion}
          onMove={canAct ? moveAgent : undefined}
        />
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
          entries={conversationWith(office.chat, activeRecipient)}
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
          onTeach={(agentId) => {
            setOpenWindow({ kind: "teach", agentId });
          }}
          mutedAgents={sound.mutedAgents}
          onToggleSound={(agentId) => {
            changeSound((current) => toggleAgentSound(current, agentId));
          }}
          sectors={office.sectors}
          canManage={canAct}
        />
      </footer>
      {openWindow?.kind === "new-agent" && (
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
      {openWindow?.kind === "sectors" && (
        <Dialog
          title="Sectors"
          onClose={() => {
            setOpenWindow(null);
          }}
        >
          <SectorsPanel names={office.sectors} canRename={canAct} onRename={renameSector} />
        </Dialog>
      )}
      {teaching !== undefined && (
        <Dialog
          title={`Teach ${teaching.id}`}
          onClose={() => {
            setOpenWindow(null);
          }}
        >
          <TeachAgentForm
            agent={teaching}
            canTeach={canAct}
            onTeach={teachAgent}
            sectors={office.sectors}
            occupancy={occupancyOf(office.agents)}
          />
        </Dialog>
      )}
    </main>
  );
}
