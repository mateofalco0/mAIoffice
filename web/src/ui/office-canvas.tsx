import { useEffect, useRef } from "react";
import type { AgentView } from "../domain/agent-view";
import { CanvasDrawing } from "../scene/canvas-drawing";
import { SCENE_HEIGHT, SCENE_WIDTH } from "../scene/layout";
import { renderScene } from "../scene/renderer";
import { advance, emptyScene, settle, syncScene } from "../scene/scene";

interface OfficeCanvasProps {
  readonly agents: readonly AgentView[];
  // The name written on each of the four rooms.
  readonly sectorNames: readonly string[];
  readonly reducedMotion: boolean;
}

export function OfficeCanvas({ agents, sectorNames, reducedMotion }: OfficeCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // The painting loop outlives any one render, so it reads the agents from here.
  const latest = useRef({ agents, sectorNames });

  useEffect(() => {
    latest.current = { agents, sectorNames };
  });

  useEffect(() => {
    const context = canvas.current?.getContext("2d") ?? null;
    if (context === null) return;
    const drawing = new CanvasDrawing(context);
    let scene = emptyScene();
    let previous: number | null = null;
    let frame = 0;

    const paint = (now: number): void => {
      const { agents: current, sectorNames: names } = latest.current;
      // An agent nobody placed in a room works in the first one.
      scene = syncScene(scene, current.map((agent) => ({ id: agent.id, sector: agent.sector ?? 0 })));
      scene = reducedMotion ? settle(scene) : advance(scene, previous === null ? 0 : now - previous);
      previous = now;
      const statuses = new Map(current.map((agent) => [agent.id, agent.status] as const));
      // With less motion the picture is still: everyone seated, and no animation frames.
      renderScene(drawing, scene, statuses, reducedMotion ? 0 : now, names);
      frame = requestAnimationFrame(paint);
    };

    frame = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  return (
    <canvas
      ref={canvas}
      className="office-scene"
      width={SCENE_WIDTH}
      height={SCENE_HEIGHT}
      role="img"
      aria-label="The office, with each agent at its desk"
    />
  );
}
