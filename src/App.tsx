import { lazy, Suspense, useMemo, useState } from 'react';
import { DesignProvider, useDesign } from './state/DesignContext';
import { AppShell } from './shell/AppShell';
import { BuildHud } from './build/BuildHud';
import { readSketch, saveSketch, type Sketch } from './shell/project';
import { useScenario } from './race/useScenario';
import { starterSketch } from './engine/simulationHardware';

const Editor = lazy(() => import('./code/CodeEditor').then((m) => ({ default: m.CodeEditor })));
const Race = lazy(() => import('./race/Race').then((m) => ({ default: m.Race })));

function Studio() {
  const { mode, setMode, design } = useDesign();
  const scenario = useScenario();
  const [sketch, setSketch] = useState(readSketch);
  const [storageFailed, setStorageFailed] = useState(false);
  const [autoRun, setAutoRun] = useState(false);
  const starter = useMemo(() => starterSketch(design), [design]);
  const source = sketch.source ?? starter;

  function update(next: Sketch) {
    setSketch(next);
    setStorageFailed(!saveSketch(next));
  }
  function run() {
    setAutoRun(true);
    setMode('race');
  }
  return (
    <AppShell
      scenario={scenario}
      sketch={sketch}
      source={source}
      update={update}
      storageFailed={storageFailed}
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
            onChange={(text) => update({ ...sketch, source: text === starter ? null : text })}
          />
        )}
        {mode === 'race' && <Race scenario={scenario} source={source} autoRun={autoRun} />}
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
