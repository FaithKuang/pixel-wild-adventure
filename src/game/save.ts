export type GearId = 'sword' | 'shield' | 'bow' | 'cloak';

export type Inventory = Record<GearId, boolean>;

export type SaveData = {
  version: 2;
  hearts: number;
  maxHearts: number;
  stamina: number;
  maxStamina: number;
  rupees: number;
  shards: number;
  bestCombo: number;
  highestWave: number;
  inventory: Inventory;
};

export const SAVE_KEY = 'pixel-wild-adventure-save-v2';

export const defaultSave = (): SaveData => ({
  version: 2,
  hearts: 5,
  maxHearts: 5,
  stamina: 100,
  maxStamina: 100,
  rupees: 0,
  shards: 0,
  bestCombo: 0,
  highestWave: 1,
  inventory: {
    sword: true,
    shield: false,
    bow: false,
    cloak: false,
  },
});

export const loadSave = (): SaveData => {
  const fallback = defaultSave();

  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 2) {
      return fallback;
    }

    return {
      ...fallback,
      ...parsed,
      inventory: { ...fallback.inventory, ...parsed.inventory },
    };
  } catch {
    return fallback;
  }
};

export const writeSave = (save: SaveData): void => {
  localStorage.setItem(SAVE_KEY, JSON.stringify(save));
};

export const resetSave = (): SaveData => {
  localStorage.removeItem(SAVE_KEY);
  return defaultSave();
};
