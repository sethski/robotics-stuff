import { starterSketch } from '../engine/simulationHardware';
import { parseCourse, type TrackSelection } from '../race/track';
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

interface Project {
  design: RobotDesign;
  sketch: Sketch;
  scenario?: TrackSelection;
}

export function serializeProject(design: RobotDesign, sketch: Sketch, selection: TrackSelection) {
  const { custom, saved, fault } = selection;
  // Store the actual program even for a generated sketch. Don't share a dormant course.
  return JSON.stringify(
    {
      format: 'roboarena-1',
      design,
      sketch: { name: sketch.name, source: sketch.source ?? starterSketch(design) },
      scenario: { version: 1, course: custom ? saved : null, fault: fault ?? 'none' },
    },
    null,
    2,
  );
}

export function parseProject(text: string): Project {
  const data = JSON.parse(text);
  if (data?.format === 'roboarena-1') {
    if (!isSketch(data.sketch)) throw new Error('Invalid project title or sketch.');
    const design = parseDesign(JSON.stringify(data.design));
    const { name, source } = data.sketch;
    const project: Project = {
      design,
      sketch: { name, source: source === starterSketch(design) ? null : source },
    };
    if (data.scenario !== undefined) {
      const { version, course, fault } = data.scenario ?? {};
      if (version !== 1 || !['none', 'left', 'right'].includes(fault)) {
        throw new Error('Unsupported race scenario.');
      }
      project.scenario =
        course === null ? { custom: false, fault } : { custom: true, saved: parseCourse(course), fault };
    }
    return project;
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
