import { walkingLines, type Point } from "./layout";

interface Junction {
  readonly point: Point;
  readonly next: Junction[];
}

interface Way {
  readonly length: number;
  readonly points: readonly Point[];
}

const TOLERANCE = 0.01;

function distance(a: Point, b: Point): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

function isBetween(value: number, one: number, other: number): boolean {
  return value >= Math.min(one, other) - TOLERANCE && value <= Math.max(one, other) + TOLERANCE;
}

// Every stretch runs straight across or straight down, so being within both its spans is being on it.
function isOn(point: Point, from: Point, to: Point): boolean {
  return isBetween(point.x, from.x, to.x) && isBetween(point.y, from.y, to.y);
}

// The lines people walk along, cut wherever one of them meets another.
function buildJunctions(): Junction[] {
  const lines = walkingLines();
  const byPlace = new Map<string, Junction>();
  for (const point of lines.flat()) byPlace.set(`${String(point.x)},${String(point.y)}`, { point, next: [] });
  const junctions = [...byPlace.values()];
  for (const line of lines) {
    line.slice(1).forEach((to, index) => {
      for (const from of line.slice(index, index + 1)) join(junctions, from, to);
    });
  }
  return junctions;
}

function join(junctions: readonly Junction[], from: Point, to: Point): void {
  const along = junctions
    .filter((junction) => isOn(junction.point, from, to))
    .sort((a, b) => distance(from, a.point) - distance(from, b.point));
  let previous: Junction | null = null;
  for (const junction of along) {
    if (previous !== null && !previous.next.includes(junction)) {
      previous.next.push(junction);
      junction.next.push(previous);
    }
    previous = junction;
  }
}

const JUNCTIONS = buildJunctions();

function found<T>(value: T | undefined): T {
  if (value === undefined) throw new Error("no walkway goes through that place");
  return value;
}

function junctionAt(point: Point): Junction | undefined {
  return JUNCTIONS.find((junction) => distance(junction.point, point) < TOLERANCE);
}

function shortestWay(start: Junction, goal: Junction): Way {
  const first: Way = { length: 0, points: [start.point] };
  const best = new Map<Junction, Way>([[start, first]]);
  const queue: [Junction, Way][] = [[start, first]];
  // The queue grows while it is read: a junction is looked at again whenever a shorter way to it
  // turns up.
  for (const [junction, way] of queue) {
    for (const next of junction.next) {
      const length = way.length + distance(junction.point, next.point);
      if (length < (best.get(next)?.length ?? Infinity)) {
        const longer: Way = { length, points: [...way.points, next.point] };
        best.set(next, longer);
        queue.push([next, longer]);
      }
    }
  }
  return found(best.get(goal));
}

// The two junctions around somebody who is in the middle of a stretch.
function endsAround(point: Point): Junction[] {
  const ends = JUNCTIONS.flatMap((from) =>
    from.next.filter((to) => isOn(point, from.point, to.point)).map((to) => [from, to]),
  );
  return found(ends[0]);
}

// The points to walk through, along the walkways, from wherever somebody is to a place.
export function routeFrom(position: Point, to: Point): Point[] {
  const goal = found(junctionAt(to));
  const here = junctionAt(position);
  const starts = here === undefined ? endsAround(position) : [here];
  const ways = starts.map((start) => {
    const way = shortestWay(start, goal);
    return { points: way.points, total: distance(position, start.point) + way.length };
  });
  const shortest = ways.sort((a, b) => a.total - b.total).slice(0, 1);
  return shortest.flatMap((way) => way.points.map(({ x, y }) => ({ x, y })));
}
