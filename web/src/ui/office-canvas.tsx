import { useEffect, useRef, type PointerEvent } from "react";
import type { AgentView } from "../domain/agent-view";
import { CanvasDrawing } from "../scene/canvas-drawing";
import { SCENE_HEIGHT, SCENE_WIDTH, sectorAt, type Point } from "../scene/layout";
import { toScenePoint } from "../scene/pointer";
import { renderScene, type Held } from "../scene/renderer";
import { advance, characterAt, emptyScene, settle, syncScene } from "../scene/scene";

interface OfficeCanvasProps {
  readonly agents: readonly AgentView[];
  // The name written on each of the four rooms.
  readonly sectorNames: readonly string[];
  readonly reducedMotion: boolean;
  // Called when an agent is dropped on another room. Without it nobody can be picked up.
  readonly onMove?: ((agentId: string, sector: number) => void) | undefined;
}

// The agent being dragged, and the room it was picked up from.
interface Drag extends Held {
  readonly from: number;
}

function pointOf(event: PointerEvent<HTMLCanvasElement>): Point | null {
  const element = event.currentTarget;
  const outer = element.getBoundingClientRect();
  return toScenePoint(event.clientX, event.clientY, {
    left: outer.left + element.clientLeft,
    top: outer.top + element.clientTop,
    width: element.clientWidth,
    height: element.clientHeight,
  });
}

export function OfficeCanvas({ agents, sectorNames, reducedMotion, onMove }: OfficeCanvasProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // The painting loop outlives any one render, so it reads the agents from here.
  const latest = useRef({ agents, sectorNames });

  // What is on the screen, which is what the pointer is over.
  const shown = useRef(emptyScene());
  const drag = useRef<Drag | null>(null);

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
      scene = syncScene(
        scene,
        current.map((agent) => ({ id: agent.id, sector: agent.sector ?? 0, resting: agent.status === "idle" })),
      );
      scene = reducedMotion ? settle(scene) : advance(scene, previous === null ? 0 : now - previous);
      previous = now;
      const statuses = new Map(current.map((agent) => [agent.id, agent.status] as const));
      // With less motion the picture is still: everyone seated, and no animation frames.
      shown.current = scene;
      renderScene(drawing, scene, statuses, reducedMotion ? 0 : now, names, drag.current ?? undefined);
      frame = requestAnimationFrame(paint);
    };

    frame = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(frame);
    };
  }, [reducedMotion]);

  function pickUp(event: PointerEvent<HTMLCanvasElement>): void {
    const point = pointOf(event);
    if (onMove === undefined || point === null) return;
    const character = characterAt(shown.current, point);
    if (character !== null) drag.current = { id: character.id, from: character.sector, ...point };
  }

  function carry(event: PointerEvent<HTMLCanvasElement>): void {
    const point = pointOf(event);
    if (point === null) return;
    if (drag.current !== null) drag.current = { ...drag.current, ...point };
    const overSomeone = onMove !== undefined && characterAt(shown.current, point) !== null;
    event.currentTarget.style.cursor = drag.current !== null ? "grabbing" : overSomeone ? "grab" : "default";
  }

  function drop(event: PointerEvent<HTMLCanvasElement>): void {
    const dragged = drag.current;
    drag.current = null;
    const point = pointOf(event);
    if (dragged === null || point === null) return;
    const sector = sectorAt(point);
    if (sector !== null && sector !== dragged.from) onMove?.(dragged.id, sector);
  }

  return (
    <canvas
      ref={canvas}
      className="office-scene"
      width={SCENE_WIDTH}
      height={SCENE_HEIGHT}
      role="img"
      aria-label="The office, with the busy agents at their desks and the rest playing or walking about"
      title={onMove === undefined ? undefined : "Drag an agent to another sector to move it"}
      onPointerDown={pickUp}
      onPointerMove={carry}
      onPointerUp={drop}
      onPointerLeave={() => {
        drag.current = null;
      }}
    />
  );
}
