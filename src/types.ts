export interface PlayerStats {
  str: number;
  int: number;
  vit: number;
  agi: number;
  per: number;
}

export interface PlayerState {
  level: number;
  xp: number;
  nextLevelXp: number;
  skillPoints: number;
  disciplineScore: number;
  stats: PlayerStats;
  readiness: number;
  fatigue: number;
  buffs: string[];
}

export interface Quest {
  id: string;
  title: string;
  category: string;
  xp: number;
  completed: boolean;
  completedAt?: string;
}

export interface Subject {
  id: string;
  name: string;
  level: number;
  xp: number;
}

export interface VaultEntry {
  id: string;
  tag: string;
  content: string;
  timestamp: string;
}

export interface Habit {
  id: string;
  name: string;
  streak: number;
  completedToday: boolean;
}

export interface Shadow {
  id: string;
  name: string;
  classType: 'Infantry' | 'Knight' | 'Mage';
  level: number;
  summonedAt: string;
}

export type TerminalLogType =
  | 'normal'
  | 'muted'
  | 'emphasis'
  | 'error'
  | 'system'
  | 'success'
  | 'emerald'
  | 'amber'
  | 'info';

export interface TerminalLog {
  id: string;
  text: string;
  timestamp: string;
  type: TerminalLogType;
}

export type ActiveView = 'quests' | 'study' | 'schedule' | 'shadows' | 'vault' | 'habits';

export interface PomoState {
  timeRemaining: number;
  isActive: boolean;
  mode: 'work' | 'break';
}

export type InterfaceMode = 'cli' | 'dashboard';
export type FontSizeOption = 'sm' | 'md' | 'lg';
export type SuggestionMode = 'typing' | 'always' | 'off';
export type DensityOption = 'compact' | 'comfortable';

export interface DashboardModules {
  stats: boolean;
  pomo: boolean;
  quests: boolean;
  habits: boolean;
  study: boolean;
  vault: boolean;
  shadows: boolean;
}

export interface CliSettings {
  userName: string;
  prompt: string;
  fontSize: FontSizeOption;
  suggestions: SuggestionMode;
  timestamps: boolean;
  pomoWork: number;
  pomoBreak: number;
  pomoPrompt: boolean;
  density: DensityOption;
  dashboardModules: DashboardModules;
  aliases: Record<string, string>;
}

export interface AppState {
  interfaceMode: InterfaceMode;
  player: PlayerState;
  quests: Quest[];
  subjects: Subject[];
  vault: VaultEntry[];
  habits: Habit[];
  shadowArmy: Shadow[];
  terminalLogs: TerminalLog[];
  currentView: ActiveView;
  pomo: PomoState;
  settings: CliSettings;
  commandHistory: string[];
}
