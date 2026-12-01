// "system" is the office itself telling the user something, such as an agent being created.
export type ChatAuthor = "user" | "agent" | "system";

export interface ChatEntry {
  readonly author: ChatAuthor;
  readonly agentId: string;
  readonly text: string;
}
