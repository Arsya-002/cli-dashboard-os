import { AppState, CliSettings, DashboardModules } from './types';

export const getDefaultDashboardModules = (): DashboardModules => ({
  stats: true,
  pomo: true,
  quests: true,
  habits: true,
  study: true,
  vault: true,
  shadows: true,
});

export const getDefaultSettings = (): CliSettings => ({
  userName: 'User',
  prompt: '>',
  fontSize: 'md',
  suggestions: 'typing',
  timestamps: false,
  pomoWork: 25,
  pomoBreak: 5,
  pomoPrompt: true,
  density: 'comfortable',
  dashboardModules: getDefaultDashboardModules(),
  aliases: {},
});

export const getInitialState = (): AppState => {
  const settings = getDefaultSettings();
  return {
    interfaceMode: 'cli',
    player: {
      level: 1,
      xp: 0,
      nextLevelXp: 100,
      skillPoints: 5,
      disciplineScore: 50,
      stats: {
        str: 10,
        int: 10,
        vit: 10,
        agi: 10,
        per: 10,
      },
      readiness: 100,
      fatigue: 0,
      buffs: ['Well Rested'],
    },
    quests: [
      {
        id: 'Q1',
        title: 'Complete your first daily deep work session',
        category: 'study',
        xp: 100,
        completed: false,
      },
    ],
    subjects: [],
    vault: [],
    habits: [
      { id: 'H1', name: 'Code for at least 1 hour', streak: 0, completedToday: false },
    ],
    shadowArmy: [],
    terminalLogs: [
      {
        id: 'L1',
        text: 'OS ready',
        timestamp: new Date().toISOString(),
        type: 'emphasis',
      },
      {
        id: 'L2',
        text: `${settings.userName} synchronized. Type 'help' for commands, 'dashboard' for UI, 'config' to customize.`,
        timestamp: new Date().toISOString(),
        type: 'muted',
      },
    ],
    currentView: 'quests',
    pomo: {
      timeRemaining: settings.pomoWork * 60,
      isActive: false,
      mode: 'work',
    },
    settings,
    commandHistory: [],
  };
};

const migrateLogText = (text: string): string =>
  text
    .replace(/MONARCH LEVELING OS/gi, 'OS')
    .replace(/monarch-cli/gi, 'OS')
    .replace(/HUNTER_SYS_CLI/g, 'USER_CLI')
    .replace(/\bHunter\b/g, 'User')
    .replace(/\bhunter\b/g, 'user');

const mergeModules = (raw: Partial<DashboardModules> | undefined): DashboardModules => {
  const defaults = getDefaultDashboardModules();
  if (!raw || typeof raw !== 'object') return defaults;
  return {
    stats: typeof raw.stats === 'boolean' ? raw.stats : defaults.stats,
    pomo: typeof raw.pomo === 'boolean' ? raw.pomo : defaults.pomo,
    quests: typeof raw.quests === 'boolean' ? raw.quests : defaults.quests,
    habits: typeof raw.habits === 'boolean' ? raw.habits : defaults.habits,
    study: typeof raw.study === 'boolean' ? raw.study : defaults.study,
    vault: typeof raw.vault === 'boolean' ? raw.vault : defaults.vault,
    shadows: typeof raw.shadows === 'boolean' ? raw.shadows : defaults.shadows,
  };
};

const mergeSettings = (raw: Partial<CliSettings> | undefined): CliSettings => {
  const defaults = getDefaultSettings();
  if (!raw || typeof raw !== 'object') return defaults;

  const fontSize =
    raw.fontSize === 'sm' || raw.fontSize === 'md' || raw.fontSize === 'lg'
      ? raw.fontSize
      : defaults.fontSize;
  const suggestions =
    raw.suggestions === 'typing' || raw.suggestions === 'always' || raw.suggestions === 'off'
      ? raw.suggestions
      : defaults.suggestions;
  const density =
    raw.density === 'compact' || raw.density === 'comfortable' ? raw.density : defaults.density;

  return {
    userName: typeof raw.userName === 'string' && raw.userName.trim() ? raw.userName : defaults.userName,
    prompt: typeof raw.prompt === 'string' && raw.prompt.trim() ? raw.prompt : defaults.prompt,
    fontSize,
    suggestions,
    timestamps: typeof raw.timestamps === 'boolean' ? raw.timestamps : defaults.timestamps,
    pomoWork:
      typeof raw.pomoWork === 'number' && raw.pomoWork >= 1 && raw.pomoWork <= 180
        ? raw.pomoWork
        : defaults.pomoWork,
    pomoBreak:
      typeof raw.pomoBreak === 'number' && raw.pomoBreak >= 1 && raw.pomoBreak <= 60
        ? raw.pomoBreak
        : defaults.pomoBreak,
    pomoPrompt: typeof raw.pomoPrompt === 'boolean' ? raw.pomoPrompt : defaults.pomoPrompt,
    density,
    dashboardModules: mergeModules(raw.dashboardModules),
    aliases:
      raw.aliases && typeof raw.aliases === 'object' && !Array.isArray(raw.aliases)
        ? { ...raw.aliases }
        : {},
  };
};

export const loadState = (): AppState => {
  if (typeof window === 'undefined') return getInitialState();
  try {
    const saved = localStorage.getItem('shadow_leveling_state');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (
        parsed.player &&
        Array.isArray(parsed.quests) &&
        Array.isArray(parsed.subjects) &&
        Array.isArray(parsed.vault) &&
        Array.isArray(parsed.habits) &&
        Array.isArray(parsed.shadowArmy) &&
        Array.isArray(parsed.terminalLogs)
      ) {
        const interfaceMode = parsed.interfaceMode === 'dashboard' ? 'dashboard' : 'cli';
        return {
          ...parsed,
          interfaceMode,
          settings: mergeSettings(parsed.settings),
          commandHistory: Array.isArray(parsed.commandHistory)
            ? parsed.commandHistory.slice(0, 100)
            : [],
          terminalLogs: parsed.terminalLogs.map((log: AppState['terminalLogs'][number]) => ({
            ...log,
            text: typeof log.text === 'string' ? migrateLogText(log.text) : log.text,
          })),
        } as AppState;
      }
    }
  } catch (e) {
    console.error('Error loading state from localStorage:', e);
  }
  return getInitialState();
};

export const saveState = (state: AppState) => {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem('shadow_leveling_state', JSON.stringify(state));
  } catch (e) {
    console.error('Error saving state to localStorage:', e);
  }
};
