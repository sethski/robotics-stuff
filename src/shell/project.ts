import { parseDesign } from '../design/persist';
import type { RobotDesign } from '../design/types';

export interface Sketch {
  name: string;
  source: string | null;
}

export const initialSketch: Sketch = { name: 'Line Follower', source: null };

function isSketch(value: unknown): value is Sketch {
  if (!value || typeof value !== 'object') return false;
  const { name, source } = value as Partial<Sketch>;
  return (
    typeof name === 'string' &&
    !!name.trim() &&
    name.length <= 60 &&
    (source === null || typeof source === 'string')
  );
}

const STORAGE = 'roboarena.sketch.v1';

export function readSketch(): Sketch {
  try {
    const value = JSON.parse(localStorage.getItem(STORAGE) ?? 'null');
    if (isSketch(value)) return value;
  } catch {
    /* Storage is optional, edits still work in memory. */
  }
  return initialSketch;
}

export function saveSketch(sketch: Sketch) {
  try {
    localStorage.setItem(STORAGE, JSON.stringify(sketch));
    return true;
  } catch {
    return false;
  }
}

export function parseProject(text: string): { design: RobotDesign; sketch: Sketch } {
  const data = JSON.parse(text);
  if (data?.format === 'roboarena-1') {
    if (!isSketch(data.sketch)) throw new Error('Invalid project title or sketch.');
    return { design: parseDesign(JSON.stringify(data.design)), sketch: data.sketch };
  }
  return { design: parseDesign(text), sketch: { name: 'Imported robot', source: null } };
}

export function download(name: string, data: string, type: string) {
  const url = URL.createObjectURL(new Blob([data], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
}
