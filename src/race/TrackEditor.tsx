import { useState } from 'react';
import {
  BrickWall, Eraser, Flag, FlagTriangleRight, Route, Save, Spline, Undo2,
} from 'lucide-react';
import { Circuit } from './Circuit';
import { edit, makeTrack, type Course, type Point, type Tool } from './track';

const tools = [
  { name: 'Line', Icon: Spline, hint: 'Select an empty cell to add a bend to the nearest line segment.' },
  { name: 'Wall', Icon: BrickWall, hint: 'Select a cell to add a barrier. Walls on the line can block the robot.' },
  { name: 'Start', Icon: FlagTriangleRight, hint: 'Select an empty cell for the starting gate.' },
  { name: 'Finish', Icon: Flag, hint: 'Select an empty cell for the finish line.' },
  { name: 'Erase', Icon: Eraser, hint: 'Select a wall or a bend marker to remove it.' },
] as const;

interface Props {
  course: Course;
  save: (course: Course) => void;
  cancel: () => void;
}

export function TrackEditor({ course, save, cancel }: Props) {
  const [history, setHistory] = useState([course]);
  const [tool, setTool] = useState<Tool>('Line');
  const [notice, setNotice] = useState('');
  const draft = history.at(-1)!;
  const track = makeTrack(draft);

  function apply(cell: Point) {
    const next = edit(draft, tool, cell);
    if (next === draft) {
      setNotice(tool === 'Erase' ? 'Only bends and walls can be erased.' : 'This cell is occupied.');
      return;
    }
    setNotice('');
    setHistory([...history.slice(-99), next]);
  }

  return (
    <section className="race-lab" aria-label="Track editor">
      <div className="race-workspace">
        <div className="race-toolbar">
          <Route size={18} />Track editor
          <button className="race-end" onClick={cancel}>Cancel</button>
          <button className="race-primary" onClick={() => save(draft)}><Save />Save track</button>
        </div>
        <Circuit track={track} editing={{ draft, apply }} />
        <div className="race-toolbar">
          <button disabled={history.length < 2} onClick={() => {
            setHistory(history.slice(0, -1));
            setNotice('');
          }}><Undo2 /> Undo</button>
          <button onClick={() => {
            setHistory([...history.slice(-99), { cells: [{ x: 2, y: 5 }, { x: 14, y: 5 }], walls: [] }]);
            setNotice('');
          }}>New straight track</button>
        </div>
      </div>
      <aside className="race-sidebar">
        <div className="race-section">
          <h2>Track tools</h2>
          <div className="race-tools">
            {tools.map(({ name, Icon }) => (
              <button key={name} aria-pressed={tool === name} onClick={() => {
                setTool(name);
                setNotice('');
              }}><Icon />{name}</button>
            ))}
          </div>
          <p role="status">{notice || tools.find(t => t.name === tool)!.hint}</p>
        </div>
        <div className="race-section">
          <h2>Editing the grid</h2>
          <p>Select a tool, then click a cell. On the keyboard, focus the map and use the arrow keys and Enter.</p>
          <p>Saving replaces the custom track on this device. Twin Bend stays available.</p>
        </div>
      </aside>
    </section>
  );
}
