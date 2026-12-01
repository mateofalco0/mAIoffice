// "system" is the office itself telling the user something, such as an agent being created.
export type ChatAuthor = "user" | "agent" | "system";

export interface ChatEntry {
  readonly author: ChatAuthor;
  readonly agentId: string;
  readonly text: string;
  // A notice about something that has no conversation to be shown in, such as an agent that could
  // not be created, so it is shown in all of them.
  readonly everywhere?: true;
}

// What the user sees when they talk to one agent: its own messages, not everyone's mixed together.
export function conversationWith(entries: readonly ChatEntry[], agentId: string): ChatEntry[] {
  return entries.filter((entry) => entry.agentId === agentId || entry.everywhere === true);
}
