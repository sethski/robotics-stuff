import { useState } from 'react';
import { loadCourse, saveCourse, type TrackSelection } from './track';

export function useScenario() {
  const [selection, setSelection] = useState(loadCourse);
  const [unsaved, setUnsaved] = useState(false);

  function change(next: TrackSelection) {
    setSelection(next);
    setUnsaved(!saveCourse(next.saved, next.custom, next.fault));
  }

  function open(next?: TrackSelection) {
    change({ saved: selection.saved, custom: false, ...next });
  }

  return { selection, change, open, unsaved };
}

export type Scenario = ReturnType<typeof useScenario>;
