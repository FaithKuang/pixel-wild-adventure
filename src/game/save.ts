export type QuestId = 'sword' | 'camp' | 'bow' | 'cave' | 'glider';

export type Inventory = {
  sword: boolean;
  bow: boolean;
  shield: boolean;
  glider: boolean;
};

export type SaveData = {
  version: 1;
  x: number;
  y: number;
  hearts: number;
  maxHearts: number;
  stamina: number;
  maxStamina: number;
  rupees: number;
  inventory: Inventory;
  quests: Record<QuestId, boolean>;
  collected: string[];
  defeated: string[];
};

export const SAVE_KEY = 'pixel-wild-adventure-save-v1';

export const defaultSave = (): SaveData => ({
  version: 1,
  x: 290,
  y: 430,
  hearts: 3,
  maxHearts: 3,
  stamina: 80,
  maxStamina: 80,
  rupees: 0,
  inventory: {
    sword: false,
    bow: false,
    shield: false,
    glider: false,
  },
  quests: {
    sword: false,
    camp: false,
    bow: false,
    cave: false,
    glider: false,
  },
  collected: [],
  defeated: [],
});

export const loadSave = (): SaveData => {
  const fallback = defaultSave();

  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) {
      return fallback;
    }

    const parsed = JSON.parse(raw) as Partial<SaveData>;
    if (parsed.version !== 1) {
      return fallback;
    }

    return {
      ...fallback,
      ...parsed,
      inventory: { ...fallback.inventory, ...parsed.inventory },
      quests: { ...fallback.quests, ...parsed.quests },
      collected: Array.isArray(parsed.collected) ? parsed.collected : [],
      defeated: Array.isArray(parsed.defeated) ? parsed.defeated : [],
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
