export type ChatAuthor = "user" | "agent";

export interface ChatEntry {
  readonly author: ChatAuthor;
  readonly agentId: string;
  readonly text: string;
}
