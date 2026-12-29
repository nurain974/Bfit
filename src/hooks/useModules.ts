import { useState } from 'react';

export type OptionalModuleKey = 'combatSports' | 'injuryLog' | 'contentJourney';

export interface EnabledModules {
  combatSports: boolean;
  injuryLog: boolean;
  contentJourney: boolean;
}

const MODULES_STORAGE_KEY = 'bfit-enabled-modules';

// All optional modules are hidden/off by default so Bfit stays focused
// on everyday gym-goers unless the user switches a module on in Settings.
const DEFAULT_MODULES: EnabledModules = {
  combatSports: false,
  injuryLog: false,
  contentJourney: false,
};

function readStoredModules(): EnabledModules {
  try {
    const raw = window.localStorage.getItem(MODULES_STORAGE_KEY);
    if (!raw) return DEFAULT_MODULES;
    const parsed = JSON.parse(raw) as Partial<EnabledModules>;
    return {
      combatSports: Boolean(parsed.combatSports),
      injuryLog: Boolean(parsed.injuryLog),
      contentJourney: Boolean(parsed.contentJourney),
    };
  } catch {
    return DEFAULT_MODULES;
  }
}

export function useModules() {
  const [modules, setModules] = useState<EnabledModules>(readStoredModules);

  const toggleModule = (key: OptionalModuleKey) => {
    setModules((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      window.localStorage.setItem(MODULES_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  return { modules, toggleModule };
}
