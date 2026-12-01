import { useEffect, useRef } from "react";
import type { AgentView } from "../domain/agent-view";
import { CanvasDrawing } from "../scene/canvas-drawing";
import { SCENE_HEIGHT, SCENE_WIDTH } from "../scene/layout";
import { renderScene } from "../scene/renderer";
import { advance, emptyScene, settle, syncScene } from "../scene/scene";

interface OfficeCanvasProps {
  readonly agents: readonly AgentView[];
  readonly reducedMotion: boolean;
}

export function OfficeCanvas({ agents, reducedMotion }: OfficeCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // The painting loop outlives any one render, so it reads the agents from here.
  const latest = useRef(agents);

  useEffect(() => {
    latest.current = agents;
  });

  useEffect(() => {
    const context = canvas.current?.getContext("2d") ?? null;
    if (context === null) return;
    const drawing = new CanvasDrawing(context);
    let scene = emptyScene();
    let previous: number | null = null;
    let frame = 0;

    const paint = (now: number): void => {
      const current = latest.current;
      scene = syncScene(scene, current.map((agent) => agent.id));
      scene = reducedMotion ? settle(scene) : advance(scene, previous === null ? 0 : now - previous);
      previous = now;
      const statuses = new Map(current.map((agent) => [agent.id, agent.status] as const));
      // With less motion the picture is still: everyone seated, and no animation frames.
      renderScene(drawing, scene, statuses, reducedMotion ? 0 : now);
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
