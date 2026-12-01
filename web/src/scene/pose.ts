import type { AgentStatus } from "../protocol/messages";
import type { Pose } from "./sprites";

export function poseFor(moving: boolean, status: AgentStatus): Pose {
  if (moving) return "walking";
  if (status === "working") return "working";
  return status === "waiting_for_input" ? "waiting" : "idle";
}

// Which of the two animation frames to show, flipping every `periodMs`.
export function frameAt(timeMs: number, periodMs: number): 0 | 1 {
  return Math.floor(timeMs / periodMs) % 2 === 0 ? 0 : 1;
}
