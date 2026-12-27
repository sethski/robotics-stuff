import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Box,
  Braces,
  Flag,
  ChevronDown,
  CircleHelp,
  Download,
  FileJson,
  FileCode2,
  Play,
  Plus,
  RotateCcw,
  X,
  Upload,
  Cable,
  ListChecks,
  TriangleAlert,
  Pencil,
} from 'lucide-react';
import { seedPlacedStarter } from '../design/seedPlacedStarter';
import { createEmptyDesign } from '../design/createDesign';
import { useDesign } from '../state/DesignContext';
import type { AppMode } from '../design/types';
import { download, initialSketch, parseProject, serializeProject } from './project';
import { recoveryCopy } from '../state/workspace';
import './shell.css';

const modes = [
  ['build', 'Build', Box],
  ['code', 'Code', Braces],
  ['race', 'Race', Flag],
] as const;

interface ShellProps {
  source: string;
  navigate: (next: AppMode) => void;
  run: () => void;
  children: ReactNode;
}

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = ref.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      className="studio-modal"
      ref={ref}
      aria-label={title}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div>
        <header>
          <h2>{title}</h2>
          <button className="icon" aria-label="Close" onClick={close}>
            <X size={18} />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function AppShell({ source, children, navigate, run }: ShellProps) {
  const { mode, design, openProject, error, clearError, unsaved, sketch, updateSketch, selection } =
    useDesign();
  const [panel, setPanel] = useState<'project' | 'export' | 'help' | 'starter' | 'new' | null>(null);
  const [notice, setNotice] = useState('');
  const [title, setTitle] = useState('');
  const close = () => setPanel(null);
  const recovery = panel === 'project' ? recoveryCopy() : null;
  const basename = sketch.name.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'RoboArena';
  useEffect(() => {
    if (!notice && !error) return;
    const id = setTimeout(() => {
      setNotice('');
      clearError();
    }, 5500);
    return () => clearTimeout(id);
  }, [notice, error, clearError]);
  useEffect(() => {
    function show(e: Event) {
      setNotice((e as CustomEvent<string>).detail);
    }
    window.addEventListener('robo-drop-error', show);
    return () => window.removeEventListener('robo-drop-error', show);
  }, []);

  async function importFile(file: File) {
    try {
      if (file.size > 2 * 1024 * 1024) throw new Error('Choose a project under 2 MB.');
      const project = parseProject(await file.text());
      const contents = project.scenario?.custom
        ? 'robot, sketch and saved custom track'
        : 'robot and sketch';
      if (!window.confirm('Replace the current ' + contents + ' with the imported project?')) return;
      if (!openProject(project.design, project.sketch, project.scenario)) {
        close();
        return;
      }
      navigate('build');
      close();
    } catch (e) {
      close();
      setNotice(
        e instanceof Error && !(e instanceof SyntaxError)
          ? e.message
          : 'Invalid project. Choose a RoboArena JSON file.',
      );
    }
  }
  async function exportFile(kind: 'project' | 'ino' | 'svg' | 'csv') {
    try {
      if (kind === 'project')
        download(basename + '.json', serializeProject(design, sketch, selection), 'application/json');
      else if (kind === 'ino') download(basename + '.ino', source, 'text/plain');
      else {
        const { wiringSvg, partsCsv } = await import('../export/files');
        if (kind === 'svg') download(basename + '-wiring.svg', wiringSvg(design), 'image/svg+xml');
        else download(basename + '-parts.csv', partsCsv(design), 'text/csv');
      }
    } catch {
      setNotice('Export failed. Check your connection and try again.');
    }
    close();
  }
  return (
    <div className="studio-shell">
      <header className="studio-header">
        <div className="studio-brand">
          <div className="wordmark">
            <img width="33" height="33" src="/favicon.svg" alt="" />
            RoboArena
          </div>
          <button
            className="studio-name"
            title="Project options"
            aria-label={'Project options, ' + sketch.name}
            onClick={() => {
              setTitle(sketch.name);
              setPanel('project');
            }}
          >
            <span>{sketch.name}</span>
            <ChevronDown size={15} />
          </button>
        </div>
        <nav aria-label="App mode">
          {modes.map(([id, label, Icon]) => (
            <button
              key={id}
              aria-current={mode === id ? 'page' : undefined}
              onClick={() => {
                if (mode !== id) navigate(id);
              }}
            >
              <Icon size={18} />
              {label}
            </button>
          ))}
        </nav>
        <div className="studio-actions">
          <button
            className="icon help"
            title="Quick guide"
            aria-label="Quick guide"
            onClick={() => setPanel('help')}
          >
            <CircleHelp size={19} />
          </button>
          <button
            className="action"
            title="Export"
            aria-label="Export"
            onClick={() => setPanel('export')}
          >
            <Download size={16} />
            <span>Export</span>
          </button>
          {mode === 'build' && (
            <button onClick={run} className="primary" aria-label="Run simulation">
              <Play size={15} fill="currentColor" />
              Run<span> simulation</span>
            </button>
          )}
        </div>
      </header>
      <main className="studio-main">{children}</main>
      {(notice || error || unsaved) && (
        <div role="alert" className="studio-alert">
          <TriangleAlert size={18} />
          {notice || error || 'Unsaved changes. Export your project before leaving.'}
          {(notice || error) && (
            <button
              className="icon"
              aria-label="Dismiss"
              onClick={() => {
                clearError();
                setNotice('');
              }}
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}
      {panel === 'project' && (
        <Modal title="Project" close={close}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (title.trim()) {
                updateSketch({ ...sketch, name: title.trim() });
                close();
              }
            }}
          >
            <input
              maxLength={60}
              required
              aria-label="Project name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <button className="action" disabled={!title.trim()}>
              <Pencil size={14} />
              Rename
            </button>
          </form>
          <p>
            Changes save in this browser. Export a project to keep your robot, sketch and active race
            settings.
          </p>
          {recovery !== null && (
            <button
              className="studio-option"
              onClick={() => download('recovery.json', recovery, 'application/json')}
            >
              <Download /> Download recovery copy
            </button>
          )}
          <button className="studio-option" onClick={() => setPanel('new')}>
            <Plus />
            New empty project
          </button>
          <button className="studio-option" onClick={() => setPanel('starter')}>
            <RotateCcw />
            Load starter robot
          </button>
          <label className="studio-option">
            <Upload />
            Import project or design
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void importFile(file);
              }}
            />
          </label>
          <button className="studio-option" onClick={() => setPanel('export')}>
            <Download />
            Export files
          </button>
          <button className="studio-option" onClick={() => setPanel('help')}>
            <CircleHelp />
            Quick guide
          </button>
        </Modal>
      )}
      {(panel === 'new' || panel === 'starter') && (
        <Modal
          title={panel === 'new' ? 'Start a new project?' : 'Load the starter robot?'}
          close={close}
        >
          <p>
            This replaces your robot and sketch. Export the current project first if you want to keep it.
          </p>
          <footer>
            <button className="action" onClick={close}>
              Cancel
            </button>
            <button
              className="primary"
              onClick={() => {
                if (panel === 'starter') {
                  if (!openProject(seedPlacedStarter(), initialSketch)) return;
                } else {
                  if (!openProject(createEmptyDesign(), { name: 'Untitled robot', source: null }))
                    return;
                }
                navigate('build');
                close();
              }}
            >
              Replace project
            </button>
          </footer>
        </Modal>
      )}
      {panel === 'export' && (
        <Modal title="Export files" close={close}>
          <button className="studio-option" onClick={() => exportFile('project')}>
            <FileJson />
            Robot and sketch + race settings <code>.json</code>
          </button>
          <button className="studio-option" onClick={() => exportFile('ino')}>
            <FileCode2 />
            Arduino sketch <code>.ino</code>
          </button>
          <button className="studio-option" onClick={() => exportFile('svg')}>
            <Cable />
            Wiring diagram <code>.svg</code>
          </button>
          <button className="studio-option" onClick={() => exportFile('csv')}>
            <ListChecks />
            Parts list <code>.csv</code>
          </button>
          <p>
            These are simulation files. Real motors need a motor driver and a separate power supply.
            Check pin limits before wiring hardware.
          </p>
        </Modal>
      )}
      {panel === 'help' && (
        <Modal title="Your first line follower" close={close}>
          <h3>1. Explore the robot</h3>
          <p>
            Drag to orbit and scroll or pinch to zoom. Select a part to inspect its wiring. Add new parts
            from the library, then click a mount or use Auto-place.
          </p>
          <h3>2. Try a sketch</h3>
          <p>
            Open Code. The two infrared sensors read the dark line and the sketch steers by slowing one
            wheel. Try changing SPEED from 180 to 120.
          </p>
          <h3>3. Test your changes</h3>
          <p>
            Run the sketch. In Race, pause and step through the sensor readings or edit the track to try
            a sharper turn. Try a stuck IR sensor and rewind to the first steering correction. The
            simulation approximates motion and timing. Test on hardware before relying on a result.
          </p>
          <footer>
            <button className="primary" onClick={close}>
              Got it
            </button>
          </footer>
        </Modal>
      )}
    </div>
  );
}
