import { autocompletion } from '@codemirror/autocomplete';
import { cpp } from '@codemirror/lang-cpp';
import { lintGutter, linter, setDiagnostics, type Diagnostic } from '@codemirror/lint';
import { Annotation, EditorState, Prec, Transaction } from '@codemirror/state';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import { basicSetup } from 'codemirror';
import { BookOpen, Check, CircleAlert, Code2, Cpu, FileCode2, Play, RotateCcw, Workflow } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { compileSketch, SketchError } from '../engine/runtime';
import { useDesign } from '../state/DesignContext';
import { arduinoCompletionSource, arduinoReference } from './arduino';
import { wiringSignals } from './wiring';
import styles from './CodeEditor.module.css';

interface CodeEditorProps {
  source: string;
  onChange: (source: string) => void;
  onRun: () => void;
  starter: string;
}

interface SketchIssue {
  line: number;
  message: string;
}

const externalSource = Annotation.define<boolean>();

const editorTheme = EditorView.theme({
  '&': {
    height: '100%',
    color: '#e9ecf0',
    backgroundColor: '#111319',
    fontSize: '14px',
  },
  '&.cm-focused': { outline: 'none' },
  '.cm-scroller': { fontFamily: 'var(--mono)', lineHeight: '1.62' },
  '.cm-content': { padding: '12px 0 24px', caretColor: '#5ee8bd' },
  '.cm-line': { padding: '0 12px' },
  '.cm-gutters': { backgroundColor: '#15181e', color: '#969eae', borderRight: '1px solid #272c34' },
  '.cm-lineNumbers .cm-gutterElement': { padding: '0 8px 0 10px', minWidth: '20px' },
  '.cm-activeLine, .cm-activeLineGutter': { backgroundColor: '#1c222b' },
  '.cm-activeLineGutter': { color: '#e9ecf0' },
}, { dark: true });

function checkSketch(source: string): SketchIssue | null {
  try {
    compileSketch(source);
    return null;
  } catch (error) {
    return {
      line: error instanceof SketchError ? error.line : 1,
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

function diagnosticLine(state: EditorState, issue: SketchIssue) {
  return state.doc.line(Math.max(1, Math.min(issue.line, state.doc.lines)));
}

function diagnostics(state: EditorState, issue: SketchIssue | null): Diagnostic[] {
  if (!issue) return [];

  const line = diagnosticLine(state, issue);
  const indent = line.text.length - line.text.trimStart().length;
  return [{
    from: line.from + indent,
    to: line.to,
    severity: 'error',
    message: issue.message,
  }];
}

export function CodeEditor({ source, onChange, onRun, starter }: CodeEditorProps) {
  const { design } = useDesign();
  const pins = useMemo(() => wiringSignals(design), [design]);
  const host = useRef<HTMLDivElement>(null);
  const editor = useRef<EditorView | null>(null);
  const initialSource = useRef(source);
  const callbacks = useRef({ onChange, pins });
  const [checked, setChecked] = useState<{ source: string; issue: SketchIssue | null } | null>(null);
  const result = checked?.source === source ? checked : null;
  const issue = result?.issue;

  useEffect(() => {
    callbacks.current = { onChange, pins };
  }, [onChange, pins]);

  useEffect(() => {
    if (!host.current) return;
    const view = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: initialSource.current,
        extensions: [
          basicSetup,
          cpp(),
          oneDark,
          Prec.high(editorTheme),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({ 'aria-label': 'Arduino sketch' }),
          autocompletion({ override: [arduinoCompletionSource(() => callbacks.current.pins)] }),
          lintGutter(),
          linter(({ state }) => diagnostics(state, checkSketch(state.doc.toString()))),
          EditorView.updateListener.of((update) => {
            if (update.docChanged && !update.transactions.some((tr) => tr.annotation(externalSource))) {
              callbacks.current.onChange(update.state.doc.toString());
            }
          }),
        ],
      }),
    });
    editor.current = view;

    return () => {
      editor.current = null;
      view.destroy();
    };
  }, []);

  useEffect(() => {
    const view = editor.current;
    if (!view || view.state.doc.toString() === source) return;
    view.dispatch({
      changes: { from: 0, to: view.state.doc.length, insert: source },
      annotations: [externalSource.of(true), Transaction.addToHistory.of(false)],
    });
  }, [source]);

  function verify(run: boolean) {
    const view = editor.current;
    const currentSource = view?.state.doc.toString() ?? source;
    const issue = checkSketch(currentSource);
    setChecked({ source, issue });
    if (view) view.dispatch(setDiagnostics(view.state, diagnostics(view.state, issue)));
    if (run && !issue) onRun();
  }

  function goToIssue(issue: SketchIssue) {
    const view = editor.current;
    if (!view) return;
    view.dispatch({ selection: { anchor: diagnosticLine(view.state, issue).from }, scrollIntoView: true });
    view.focus();
  }

  function reset() {
    if (!window.confirm('Replace your sketch with the starter for your current wiring?')) return;
    const view = editor.current;
    if (view) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: starter }, selection: { anchor: 0 } });
      view.focus();
    } else {
      onChange(starter);
    }
    setChecked(null);
  }

  return (
    <section className={styles.workspace} aria-labelledby="sketch-title">
      <header className={styles.header}>
        <h1 id="sketch-title"><Code2 size={21} aria-hidden="true" /> Arduino sketch</h1>
        <div className={styles.actions}>
          <button type="button" className={styles.button} onClick={reset} disabled={source === starter}>
            <RotateCcw size={15} aria-hidden="true" /> Reset to starter
          </button>
          <button type="button" className={styles.button} onClick={() => verify(false)}>
            <Check size={16} aria-hidden="true" /> Verify
          </button>
          <button type="button" className={styles.run} onClick={() => verify(true)}>
            <Play size={15} fill="currentColor" aria-hidden="true" /> Run sketch
          </button>
        </div>
      </header>

      <div className={styles.grid}>
        <div className={styles.editorCard}>
          <div className={styles.fileBar}>
            <span className={styles.file}><FileCode2 size={16} aria-hidden="true" /> sketch.ino</span>
            <span className={styles.board}><Cpu size={15} aria-hidden="true" /> Arduino Uno R3</span>
          </div>
          <div ref={host} className={styles.editor} />
          <div className={styles.footer}>
            <div role="status" className={styles.status}>
              {issue ? (
                <div className={styles.issue}>
                  <CircleAlert size={16} aria-hidden="true" />
                  <button type="button" onClick={() => goToIssue(issue)}>
                    Line {issue.line}
                  </button>
                  <span>{issue.message}</span>
                </div>
              ) : result ? (
                <span className={styles.valid}><Check size={16} aria-hidden="true" /> Sketch verified</span>
              ) : (
                <span>Ready to verify</span>
              )}
            </div>
            <span className={styles.shortcut}><kbd>Ctrl</kbd> <kbd>Space</kbd> for suggestions</span>
          </div>
        </div>

        <aside className={styles.sidebar} aria-label="Sketch reference">
          <section className={styles.panel}>
            <h2><Workflow size={16} aria-hidden="true" /> Live wiring</h2>
            {pins.length ? (
              <>
                <dl className={styles.pins}>
                  {pins.map(({ name, label, pin }) => (
                    <div key={name} className={styles.pin}>
                      <dt>{label}</dt>
                      <dd><code>{pin}</code></dd>
                    </div>
                  ))}
                </dl>
                <p className={styles.note}>Use the number for digital pins, like <code>3</code> for D3. Use analog pin names like <code>A0</code>.</p>
              </>
            ) : (
              <p className={styles.note}>Place and wire motors or sensors in Build to see their pins here.</p>
            )}
          </section>

          <section className={styles.panel}>
            <h2><BookOpen size={16} aria-hidden="true" /> Quick reference</h2>
            <dl className={styles.reference}>
              {arduinoReference.map(({ signature, description }) => (
                <div key={signature}>
                  <dt><code>{signature}</code></dt>
                  <dd>{description}</dd>
                </div>
              ))}
            </dl>
          </section>
        </aside>
      </div>
    </section>
  );
}
