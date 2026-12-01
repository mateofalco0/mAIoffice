import type { PermissionPrompt } from "../domain/permission-prompt";

interface PermissionPromptsProps {
  readonly requests: readonly PermissionPrompt[];
  readonly onAnswer: (requestId: string, allowed: boolean) => void;
}

export function PermissionPrompts({ requests, onAnswer }: PermissionPromptsProps) {
  if (requests.length === 0) return null;
  return (
    <ul aria-label="Permission requests" className="permissions">
      {requests.map((request) => (
        <li key={request.requestId}>
          <strong>{request.agentId}</strong> wants to use <code>{request.toolName}</code>:{" "}
          <code>{request.summary}</code>{" "}
          <button type="button" onClick={() => { onAnswer(request.requestId, true); }}>
            Allow
          </button>{" "}
          <button type="button" onClick={() => { onAnswer(request.requestId, false); }}>
            Deny
          </button>
        </li>
      ))}
    </ul>
  );
}
