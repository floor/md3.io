// Draws data/rome-map.json, the center of Rome under the bottom sheet's restaurants (src/server/town-map.ts), from
// OpenStreetMap: © OpenStreetMap contributors, under the Open Database License (openstreetmap.org/copyright), which the
// map credits. The site never asks OpenStreetMap for anything: run this by hand to draw the map again.
//   bun scripts/rome-map.ts [an Overpass answer saved before]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

type Point = [number, number];
interface Way { type: string; tags?: Record<string, string>; geometry?: { lat: number; lon: number }[]; members?: { type: string; role: string; geometry?: { lat: number; lon: number }[] }[] }

const WIDTH = 800, HEIGHT = 900, METERS = 1.5, CENTER = { lat: 41.894, lon: 12.471 };
const BOX = '41.8870,12.4620,41.9010,12.4800';
const QUERY = `[out:json][timeout:50];(way[highway~"^(primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|primary_link|secondary_link|tertiary_link)$"](${BOX});way[natural=water](${BOX});relation[natural=water](${BOX});way[waterway=river](${BOX});way[leisure~"^(park|garden)$"](${BOX});relation[leisure~"^(park|garden)$"](${BOX});way[landuse=grass](${BOX}););out geom;`;

const saved = process.argv[2];
const answer = saved ? readFileSync(saved, 'utf8') : await (await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'map-example/1.0' }, body: new URLSearchParams({ data: QUERY }) })).text();
const elements = (JSON.parse(answer) as { elements: Way[] }).elements;

const place = ({ lat, lon }: { lat: number; lon: number }): Point => [
  WIDTH / 2 + (lon - CENTER.lon) * 111320 * Math.cos(CENTER.lat * Math.PI / 180) / METERS, HEIGHT / 2 - (lat - CENTER.lat) * 111132 / METERS];
const same = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 0.05;

/** Lines that meet end to end, as one. */
function join(lines: Point[][]): Point[][] {
  const left = lines.filter(line => line.length > 1).map(line => [...line]), out: Point[][] = [];
  while (left.length) {
    let line = left.pop()!;
    for (let grown = true; grown;) {
      grown = false;
      for (let i = 0; i < left.length; i++) {
        const next = left[i]!, start = line[0]!, end = line.at(-1)!;
        if (same(start, end)) break;
        const joined = same(end, next[0]!) ? [...line, ...next.slice(1)] : same(end, next.at(-1)!) ? [...line, ...next.reverse().slice(1)]
          : same(start, next.at(-1)!) ? [...next, ...line.slice(1)] : same(start, next[0]!) ? [...next.reverse(), ...line.slice(1)] : null;
        if (joined) { line = joined; left.splice(i, 1); grown = true; break; }
      }
    }
    out.push(line);
  }
  return out;
}
/** Fewer points, none further than `off` from the line they leave (Douglas and Peucker's). */
function simplify(line: Point[], off: number): Point[] {
  if (line.length < 3) return line;
  const a = line[0]!, b = line.at(-1)!, long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  let far = 0, at = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const p = line[i]!, d = long < 0.01 ? Math.hypot(p[0] - a[0], p[1] - a[1]) : Math.abs((b[0] - a[0]) * (a[1] - p[1]) - (a[0] - p[0]) * (b[1] - a[1])) / long;
    if (d > far) { far = d; at = i; }
  }
  return far <= off ? [a, b] : [...simplify(line.slice(0, at + 1), off).slice(0, -1), ...simplify(line.slice(at), off)];
}
const EDGE = 24, inside = ([x, y]: Point) => x > -EDGE && x < WIDTH + EDGE && y > -EDGE && y < HEIGHT + EDGE;
/** The parts of a line on the map, each with the point before and after it. */
function cut(line: Point[]): Point[][] {
  const out: Point[][] = []; let part: Point[] = [];
  line.forEach((point, i) => {
    if (inside(point)) { if (!part.length && i) part.push(line[i - 1]!); part.push(point); }
    else if (part.length) { part.push(point); out.push(part); part = []; }
  });
  if (part.length > 1) out.push(part);
  return out;
}
/** A shape cut to the map (Sutherland and Hodgman's). */
function crop(shape: Point[]): Point[] {
  const sides: [(p: Point) => boolean, (a: Point, b: Point) => Point][] = [
    [p => p[0] >= -EDGE, (a, b) => [-EDGE, a[1] + (b[1] - a[1]) * (-EDGE - a[0]) / (b[0] - a[0])]], [p => p[0] <= WIDTH + EDGE, (a, b) => [WIDTH + EDGE, a[1] + (b[1] - a[1]) * (WIDTH + EDGE - a[0]) / (b[0] - a[0])]],
    [p => p[1] >= -EDGE, (a, b) => [a[0] + (b[0] - a[0]) * (-EDGE - a[1]) / (b[1] - a[1]), -EDGE]], [p => p[1] <= HEIGHT + EDGE, (a, b) => [a[0] + (b[0] - a[0]) * (HEIGHT + EDGE - a[1]) / (b[1] - a[1]), HEIGHT + EDGE]]];
  let points = shape;
  for (const [keeps, meet] of sides) {
    const next: Point[] = [];
    points.forEach((p, i) => { const before = points.at(i - 1)!; if (keeps(p) !== keeps(before)) next.push(meet(before, p)); if (keeps(p)) next.push(p); });
    points = next;
  }
  return points;
}
const area = (shape: Point[]) => Math.abs(shape.reduce((sum, [x, y], i) => { const [u, v] = shape[(i + 1) % shape.length]!; return sum + x * v - u * y; }, 0) / 2);
/** Lines or shapes as one path, each point from the one before it. */
function path(lines: Point[][], closed = false): string {
  let last: Point = [0, 0], out = '';
  for (const line of lines) {
    let start: Point = last, wrote = 0;
    for (const point of line) {
      const [x, y] = point.map(Math.round) as Point, dx = x - last[0], dy = y - last[1];
      if (wrote && !dx && !dy) continue;
      out += `${wrote === 0 ? 'm' : wrote === 1 ? 'l' : dx < 0 ? '' : ' '}${dx}${dy < 0 ? '' : ' '}${dy}`;
      last = [x, y]; if (!wrote) start = last; wrote++;
    }
    if (closed) { out += 'z'; last = start; }
  }
  return out;
}

const ways = elements.filter(e => e.type === 'way' && e.geometry && e.tags?.tunnel !== 'yes' && e.tags?.layer !== '-1');
const lineOf = (way: Way) => way.geometry!.map(place);
const isRing = (line: Point[]) => line.length > 3 && same(line[0]!, line.at(-1)!);
const shapes = (is: (tags: Record<string, string>) => boolean, least: number, off = 0.9) => elements.filter(e => e.tags && is(e.tags)).flatMap(e => e.type === 'way'
  ? [lineOf(e)] : join((e.members ?? []).filter(member => member.geometry).map(member => member.geometry!.map(place))))
  .filter(isRing).map(ring => simplify(crop(ring.slice(0, -1)), off)).filter(ring => ring.length > 2 && area(ring) > least);
const roads = (...kinds: string[]) => ways.filter(way => kinds.includes(way.tags?.highway ?? '') && !(way.tags?.area === 'yes' && isRing(lineOf(way))));
const drawn = (list: Way[], least = 0) => join(list.map(lineOf)).flatMap(cut).map(line => simplify(line, 0.9)).filter(line => line.slice(1).reduce((sum, p, i) => sum + Math.hypot(p[0] - line[i]![0], p[1] - line[i]![1]), 0) > least);

// A street's name on its longest straight part, where it fits and meets no other name.
const major = roads('primary', 'secondary', 'primary_link', 'secondary_link'), middle = roads('tertiary', 'tertiary_link'), minor = roads('residential', 'unclassified', 'living_street'), walks = roads('pedestrian');
const taken: { x: number; y: number; r: number }[] = [], names: [string, number, number, number][] = [];
const named = new Map<string, Way[]>();
for (const way of [...major, ...middle, ...minor, ...walks]) { const name = way.tags?.name; if (name && /^(Via|Corso|Viale|Vicolo|Lungotevere|Ponte)\b/.test(name)) named.set(name, [...named.get(name) ?? [], way]); }
for (const [name, list] of named) {
  const width = name.length * 5.1; let best: { x: number; y: number; turn: number; long: number } | null = null;
  for (const line of join(list.map(lineOf)).map(line => simplify(line, 3.2))) for (let i = 1; i < line.length; i++) {
    const [a, b] = [line[i - 1]!, line[i]!], long = Math.hypot(b[0] - a[0], b[1] - a[1]), x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2;
    let turn = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; if (turn > 90) turn -= 180; if (turn <= -90) turn += 180;
    if (long > width + 6 && x > 30 && x < WIDTH - 30 && y > 20 && y < HEIGHT - 20 && (!best || long > best.long)) best = { x, y, turn, long };
  }
  if (!best) continue;
  const rad = best.turn * Math.PI / 180, dots = [-0.5, -0.25, 0, 0.25, 0.5].map(f => ({ x: best.x + Math.cos(rad) * width * f, y: best.y + Math.sin(rad) * width * f, r: 13 }));
  if (dots.some(d => taken.some(t => Math.hypot(d.x - t.x, d.y - t.y) < d.r + t.r))) continue;
  taken.push(...dots); names.push([name.replace(' Secondo', ' II'), Math.round(best.x), Math.round(best.y), Math.round(best.turn)]);
}

const map = {
  credit: '© OpenStreetMap contributors', license: 'Open Database License, openstreetmap.org/copyright', width: WIDTH, height: HEIGHT, center: CENTER, metersPerUnit: METERS,
  water: path(shapes(tags => tags.natural === 'water', 400), true),
  parks: path(shapes(tags => /^(park|garden)$/.test(tags.leisure ?? '') || tags.landuse === 'grass', 160, 1.3), true),
  squares: path(ways.filter(way => way.tags?.highway === 'pedestrian' && way.tags.area === 'yes').map(lineOf).filter(isRing).map(ring => simplify(crop(ring.slice(0, -1)), 1)).filter(ring => ring.length > 2 && area(ring) > 60), true),
  major: path(drawn(major)), middle: path(drawn(middle)), minor: path(drawn(minor, 12)), walks: path(drawn(walks, 14)), names,
};
const file = process.env.ROME_MAP_OUT ?? resolve(import.meta.dir, '../data/rome-map.json');
writeFileSync(file, `${JSON.stringify(map, null, 1)}\n`);
console.log(Object.entries(map).map(([key, value]) => `${key} ${typeof value === 'string' ? value.length : Array.isArray(value) ? value.length : value}`).join('\n'));
