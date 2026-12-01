import type { AgentCreateRequested } from "../protocol/messages";
import { AGENT_NAME_PATTERN } from "./agent-draft";

export type SectorTemplateKey = "development" | "email" | "documents";

interface SectorTemplate {
  readonly label: string;
  // What it makes and what it needs, in the words the user will read next to the choice.
  readonly summary: string;
  readonly build: (sector: string) => AgentCreateRequested[];
}

const MODEL = "sonnet";
const LEAD_MAX_TURNS = 30;
const WORKER_MAX_TURNS = 20;

function request(
  fields: Pick<AgentCreateRequested, "name" | "description" | "tools" | "instructions"> &
    Partial<Pick<AgentCreateRequested, "max_turns">>,
): AgentCreateRequested {
  return { type: "agent_create_requested", model: MODEL, max_turns: WORKER_MAX_TURNS, ...fields };
}

function developmentTeam(sector: string): AgentCreateRequested[] {
  const builder = `${sector}-builder`;
  const reviewer = `${sector}-reviewer`;
  return [
    request({
      name: `${sector}-lead`,
      description: `Leads the ${sector} development team: give it any coding task and it has the builder write and the reviewer check until it passes.`,
      // Agent is what lets a lead hand work to its team.
      tools: ["Agent", "Read"],
      max_turns: LEAD_MAX_TURNS,
      instructions: [
        `You lead the ${sector} development team. You never write or change files yourself.`,
        "Loop, at most 3 rounds:",
        `1. Ask the agent ${builder} to do the work, giving it the task and any reviewer feedback.`,
        `2. Ask the agent ${reviewer} to check what the builder did. It answers PASS or CHANGES with reasons.`,
        "3. If PASS, stop. If CHANGES, go back to step 1 with the feedback.",
        "The reviewer's verdict is authoritative: you do not judge the rules yourself. When it says CHANGES, pass its reasons to the builder word for word.",
        "At the end report what changed, PASS or FAIL, and how many rounds it took. Keep it short.",
      ].join("\n"),
    }),
    request({
      name: builder,
      description: `Does the ${sector} team's coding work, applying reviewer feedback.`,
      tools: ["Read", "Grep", "Glob", "Edit", "Write", "Bash"],
      instructions:
        "You do the coding work you are asked for, in small steps, and run the tests when there are any. When you get reviewer feedback, fix exactly what it says. Reply with what you changed.",
    }),
    request({
      name: reviewer,
      description: `Reviews the ${sector} team's work and answers PASS or CHANGES.`,
      tools: ["Read", "Grep", "Glob", "Bash"],
      instructions:
        "You review the work you are pointed at and never change files. Check that it does what was asked, that the tests pass, and that nothing outside the task changed. Answer PASS, or CHANGES followed by each problem and where it is.",
    }),
  ];
}

function inbox(sector: string): AgentCreateRequested[] {
  return [
    request({
      name: `${sector}-inbox`,
      description: `Looks through the ${sector} mailbox, says which emails matter and which do not, and drafts replies.`,
      // No tools listed means every tool, which includes the apps connected in claude.ai.
      tools: [],
      instructions:
        "You help with email. Read the mailbox, sort messages into important and not important, and say why in a line each. When asked, write a draft reply. You never send anything, and you never delete or archive anything: leave drafts for the user to send.",
    }),
  ];
}

function documentsDesk(sector: string): AgentCreateRequested[] {
  return [
    request({
      name: `${sector}-docs`,
      description: `Creates and edits the ${sector} Google Docs and Sheets in Drive.`,
      tools: [],
      instructions:
        "You create and edit documents and spreadsheets in the user's Google Drive. Say what you are about to create before you create it, name files clearly, and never delete or share a file unless the user asked for exactly that.",
    }),
  ];
}

export const SECTOR_TEMPLATES: Record<SectorTemplateKey, SectorTemplate> = {
  development: {
    label: "Development team",
    summary: "A lead, a builder and a reviewer. The lead repeats build and review, up to 3 rounds, until the reviewer passes it.",
    build: developmentTeam,
  },
  email: {
    label: "Inbox",
    summary: "Reads your mail, tells you what matters and drafts replies without sending. Needs Gmail connected in claude.ai.",
    build: inbox,
  },
  documents: {
    label: "Documents desk",
    summary: "Creates Google Docs and Sheets in Drive. Needs Google Drive connected in claude.ai.",
    build: documentsDesk,
  },
};

export const SECTOR_TEMPLATE_KEYS = Object.keys(SECTOR_TEMPLATES) as SectorTemplateKey[];

export const DEFAULT_SECTOR_TEMPLATE: SectorTemplateKey = "development";

export function parseSectorTemplate(value: string): SectorTemplateKey {
  return SECTOR_TEMPLATE_KEYS.find((key) => key === value) ?? DEFAULT_SECTOR_TEMPLATE;
}

export function validateSectorName(name: string): string[] {
  return AGENT_NAME_PATTERN.test(name.trim())
    ? []
    : ["Sector name must be lowercase words joined by hyphens, like online-shop."];
}
