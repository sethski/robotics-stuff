import { lazy, Suspense, useMemo, useState } from 'react';
import { DesignProvider, useDesign } from './state/DesignContext';
import { AppShell } from './shell/AppShell';
import { BuildHud } from './build/BuildHud';
import { starterSketch } from './engine/simulationHardware';

const Editor = lazy(() => import('./code/CodeEditor').then((m) => ({ default: m.CodeEditor })));
const Race = lazy(() => import('./race/Race').then((m) => ({ default: m.Race })));

function Studio() {
  const { mode, setMode, design, sketch, updateSketch } = useDesign();
  const [autoRun, setAutoRun] = useState(false);
  const starter = useMemo(() => starterSketch(design), [design]);
  const source = sketch.source ?? starter;

  function run() {
    setAutoRun(true);
    setMode('race');
  }
  return (
    <AppShell
      source={source}
      navigate={(next) => {
        setAutoRun(false);
        setMode(next);
      }}
      run={run}
    >
      <Suspense
        fallback={
          <div className="loading" role="status">
            Loading {mode}…
          </div>
        }
      >
        {mode === 'build' && <BuildHud />}
        {mode === 'code' && (
          <Editor
            starter={starter}
            source={source}
            onRun={run}
            onChange={(text) => updateSketch({ ...sketch, source: text === starter ? null : text })}
          />
        )}
        {mode === 'race' && <Race source={source} autoRun={autoRun} />}
      </Suspense>
    </AppShell>
  );
}

export default function App() {
  return (
    <DesignProvider>
      <Studio />
    </DesignProvider>
  );
}
