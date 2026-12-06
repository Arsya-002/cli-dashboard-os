import {
  AppState,
  TerminalLog,
  TerminalLogType,
  Shadow,
  Quest,
  Habit,
  Subject,
  FontSizeOption,
  SuggestionMode,
  DensityOption,
} from './types';
import { getInitialState, getDefaultSettings } from './initialState';

export const formatPomoTime = (secs: number): string => {
  const m = Math.floor(secs / 60).toString().padStart(2, '0');
  const s = (secs % 60).toString().padStart(2, '0');
  return `${m}:${s}`;
};

const makeLog = (text: string, type: TerminalLogType = 'normal'): TerminalLog => ({
  id: `L_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
  text,
  timestamp: new Date().toISOString(),
  type,
});

const nextSequentialId = (prefix: string, existingIds: string[]): string => {
  const maxNum = existingIds.reduce((max, id) => {
    const match = id.toUpperCase().match(new RegExp(`^${prefix}(\\d+)$`));
    if (!match) return max;
    const num = parseInt(match[1], 10);
    return num > max ? num : max;
  }, 0);
  return `${prefix}${maxNum + 1}`;
};

const parseToggle = (val?: string): boolean | null => {
  if (!val) return null;
  const lower = val.toLowerCase();
  if (lower === 'on' || lower === 'true' || lower === '1') return true;
  if (lower === 'off' || lower === 'false' || lower === '0') return false;
  return null;
};

export const addPlayerXp = (state: AppState, amount: number, logs: TerminalLog[]): AppState => {
  const player = {
    ...state.player,
    stats: { ...state.player.stats },
    buffs: [...state.player.buffs],
  };
  let currentXp = player.xp + amount;
  let currentLevel = player.level;
  let nextLevelXp = player.nextLevelXp;
  let levelsGained = 0;

  while (currentXp >= nextLevelXp) {
    currentXp -= nextLevelXp;
    currentLevel += 1;
    nextLevelXp = currentLevel * 100;
    player.skillPoints += 5;
    levelsGained += 1;
  }

  player.xp = currentXp;
  player.level = currentLevel;
  player.nextLevelXp = nextLevelXp;

  if (levelsGained > 0) {
    logs.push(
      makeLog(
        `level up: lvl ${currentLevel} (+${levelsGained * 5} sp, total ${player.skillPoints} sp)`,
        'emphasis'
      )
    );
  }

  return { ...state, player };
};

export const calculateDisciplineScore = (quests: Quest[], habits: Habit[], fatigue: number): number => {
  const completedQuests = quests.filter((q) => q.completed).length;
  const totalQuests = quests.length;
  const questRatio = totalQuests > 0 ? completedQuests / totalQuests : 1;

  const totalStreak = habits.reduce((acc, h) => acc + h.streak, 0);
  const avgStreakScore = habits.length > 0 ? Math.min(30, totalStreak / habits.length) / 30 : 1;

  const baseScore = Math.round(questRatio * 70 + avgStreakScore * 30);
  const scoreWithFatigue = baseScore - Math.round(fatigue * 0.1);

  return Math.min(100, Math.max(0, scoreWithFatigue));
};

const appendStatusLines = (state: AppState, logs: TerminalLog[]) => {
  const { player, settings } = state;
  const isSleepDeprived = player.buffs.includes('Sleep Deprived');
  const str = isSleepDeprived ? Math.max(1, player.stats.str - 2) : player.stats.str;
  const int = isSleepDeprived ? Math.max(1, player.stats.int - 2) : player.stats.int;
  const strLabel = isSleepDeprived ? `${str}(-2)` : `${str}`;
  const intLabel = isSleepDeprived ? `${int}(-2)` : `${int}`;
  const buffsLabel = player.buffs.length > 0 ? player.buffs.join(', ') : 'none';

  logs.push(
    makeLog(
      `${settings.userName}  lvl ${player.level}  xp ${player.xp}/${player.nextLevelXp}  sp ${player.skillPoints}  discipline ${player.disciplineScore}%`,
      'emphasis'
    )
  );
  logs.push(
    makeLog(
      `str ${strLabel}  int ${intLabel}  vit ${player.stats.vit}  agi ${player.stats.agi}  per ${player.stats.per}`,
      'normal'
    )
  );
  logs.push(
    makeLog(
      `readiness ${player.readiness}%  fatigue ${player.fatigue}/100  buffs: ${buffsLabel}`,
      'muted'
    )
  );
};

const appendQuestsLines = (state: AppState, logs: TerminalLog[]) => {
  if (state.quests.length === 0) {
    logs.push(makeLog('no quests (add with: addquest <category> <xp> <title>)', 'muted'));
    return;
  }
  state.quests.forEach((q) => {
    const mark = q.completed ? '[x]' : '[ ]';
    logs.push(
      makeLog(
        `${q.id.padEnd(4)} ${mark}  ${q.category.padEnd(8)} +${String(q.xp).padEnd(4)}xp  ${q.title}`,
        q.completed ? 'muted' : 'normal'
      )
    );
  });
};

const appendStudyLines = (state: AppState, logs: TerminalLog[]) => {
  if (state.subjects.length === 0) {
    logs.push(makeLog('no subjects (log with: studyxp <subject> <xp>)', 'muted'));
    return;
  }
  state.subjects.forEach((s) => {
    logs.push(
      makeLog(
        `${s.id.padEnd(5)} lvl ${String(s.level).padEnd(3)} ${String(s.xp).padStart(2)}/100xp  ${s.name}`,
        'normal'
      )
    );
  });
};

const appendHabitsLines = (state: AppState, logs: TerminalLog[]) => {
  if (state.habits.length === 0) {
    logs.push(makeLog('no habits (add with: addhabit <name>)', 'muted'));
    return;
  }
  state.habits.forEach((h) => {
    const mark = h.completedToday ? '[x]' : '[ ]';
    const ready = h.streak >= 30 ? `  (ready: arise ${h.id})` : '';
    logs.push(
      makeLog(
        `${h.id.padEnd(4)} ${mark}  ${String(h.streak).padStart(2)}d  ${h.name}${ready}`,
        h.streak >= 30 ? 'emphasis' : h.completedToday ? 'muted' : 'normal'
      )
    );
  });
};

const appendShadowsLines = (state: AppState, logs: TerminalLog[]) => {
  if (state.shadowArmy.length === 0) {
    logs.push(makeLog('no shadows summoned (requires 30d habit streak + arise <id>)', 'muted'));
    return;
  }
  state.shadowArmy.forEach((sh) => {
    const date = sh.summonedAt.slice(0, 10);
    logs.push(
      makeLog(
        `${sh.id.padEnd(6)} lvl ${String(sh.level).padEnd(3)} ${sh.classType.padEnd(9)} ${sh.name}  (${date})`,
        'normal'
      )
    );
  });
};

const appendVaultLines = (state: AppState, logs: TerminalLog[], filter?: string) => {
  if (state.vault.length === 0) {
    logs.push(makeLog('vault empty (store with: note <tag> <content>)', 'muted'));
    return;
  }

  const query = filter?.trim().toLowerCase();
  const indexed = state.vault.map((v, idx) => ({ entry: v, num: idx + 1 }));
  const filtered = query
    ? indexed.filter(
        ({ entry }) =>
          entry.tag.toLowerCase().includes(query) || entry.content.toLowerCase().includes(query)
      )
    : indexed;

  if (filtered.length === 0) {
    logs.push(makeLog(`no vault notes matching '${filter}'`, 'muted'));
    return;
  }

  filtered.forEach(({ entry, num }) => {
    const date = entry.timestamp.slice(0, 10);
    const time = entry.timestamp.slice(11, 16);
    logs.push(
      makeLog(`#${String(num).padEnd(3)} ${date} ${time}  [${entry.tag}]  ${entry.content}`, 'normal')
    );
  });
};

const appendPomoStatus = (state: AppState, logs: TerminalLog[]) => {
  const statusLabel = state.pomo.isActive ? 'running' : 'paused';
  logs.push(
    makeLog(
      `pomo: ${state.pomo.mode}  ${formatPomoTime(state.pomo.timeRemaining)}  ${statusLabel}  (defaults ${state.settings.pomoWork}m/${state.settings.pomoBreak}m)`,
      state.pomo.isActive ? 'emphasis' : 'normal'
    )
  );
};

const appendConfigLines = (state: AppState, logs: TerminalLog[]) => {
  const s = state.settings;
  logs.push(makeLog('config:', 'emphasis'));
  logs.push(makeLog(`  user          ${s.userName}`, 'normal'));
  logs.push(makeLog(`  prompt        ${s.prompt}`, 'normal'));
  logs.push(makeLog(`  font          ${s.fontSize}  (sm | md | lg)`, 'normal'));
  logs.push(makeLog(`  suggestions   ${s.suggestions}  (typing | always | off)`, 'normal'));
  logs.push(makeLog(`  timestamps    ${s.timestamps ? 'on' : 'off'}  (on | off)`, 'normal'));
  logs.push(makeLog(`  pomo_work     ${s.pomoWork}m  (1-180)`, 'normal'));
  logs.push(makeLog(`  pomo_break    ${s.pomoBreak}m  (1-60)`, 'normal'));
  logs.push(makeLog(`  pomo_prompt   ${s.pomoPrompt ? 'on' : 'off'}  (on | off)`, 'normal'));
  logs.push(makeLog(`  density       ${s.density}  (compact | comfortable)`, 'normal'));
  logs.push(makeLog("usage: config <key> <value> | config reset", 'muted'));
};

export const parseAndExecuteCommand = (rawInput: string, state: AppState): AppState => {
  const trimmed = rawInput.trim();
  if (!trimmed) return state;

  // Expand custom alias on first token (single-pass to avoid recursion loops)
  let effectiveInput = trimmed;
  const initialParts = trimmed.split(/\s+/);
  const initialCmdRaw = initialParts[0].toLowerCase();
  const initialCmd = initialCmdRaw.startsWith('/') ? initialCmdRaw.slice(1) : initialCmdRaw;
  const aliasTarget = state.settings.aliases[initialCmd];
  if (aliasTarget) {
    const rest = initialParts.slice(1).join(' ');
    effectiveInput = rest ? `${aliasTarget} ${rest}` : aliasTarget;
  }

  const parts = effectiveInput.split(/\s+/);
  const rawCommand = parts[0].toLowerCase();
  const command = rawCommand.startsWith('/') ? rawCommand.slice(1) : rawCommand;
  const args = parts.slice(1);

  const nextHistory = [trimmed, ...state.commandHistory.filter((h) => h !== trimmed)].slice(0, 100);

  if (command === 'clear') {
    return {
      ...state,
      commandHistory: nextHistory,
      terminalLogs: [],
    };
  }

  if (command === 'reset') {
    const fresh = getInitialState();
    return {
      ...fresh,
      terminalLogs: [
        makeLog(`${state.settings.prompt} ${trimmed}`, 'muted'),
        makeLog('ok: state reset to defaults', 'normal'),
      ],
    };
  }

  const logs: TerminalLog[] = [makeLog(`${state.settings.prompt} ${trimmed}`, 'muted')];

  let nextState: AppState = {
    ...state,
    commandHistory: nextHistory,
    player: {
      ...state.player,
      stats: { ...state.player.stats },
      buffs: [...state.player.buffs],
    },
    pomo: { ...state.pomo },
    settings: {
      ...state.settings,
      dashboardModules: { ...state.settings.dashboardModules },
      aliases: { ...state.settings.aliases },
    },
  };

  switch (command) {
    case 'help': {
      const lines = [
        'inspect:',
        '  status                        stats, xp, sp, readiness, fatigue, buffs',
        '  quests                        list quests',
        '  study                         list study subjects',
        '  habits                        list daily habits and streaks',
        '  shadows                       list summoned shadow army',
        '  vault [query]                 list or filter stored notes',
        '  pomo [start [m]|pause|reset]  inspect or control focus timer',
        'actions:',
        '  complete <quest_id>           complete quest and claim xp',
        '  addquest <cat> <xp> <title>   create a new quest',
        '  rmquest <quest_id>            delete a quest',
        '  train <str|int|vit|agi|per>   spend 1 sp to upgrade attribute',
        '  studyxp <subject> <xp>        log study xp (+1 int per subject level)',
        '  note <tag> <content>          save note to vault',
        '  rmnote <#index>               delete note from vault',
        '  sleep <hours>                 log sleep (updates readiness, fatigue, buffs)',
        '  workout <type> <minutes>      log workout (+50 xp, +1 vit, +20 fatigue)',
        '  habit <habit_id>              mark habit done (+1 streak, +10 xp)',
        '  addhabit <name>               add a new daily habit',
        '  rmhabit <habit_id>            delete a habit',
        '  newday                        reset today checkmarks (keeps streaks)',
        '  arise <habit_id>              extract shadow at 30+ streak (+500 xp)',
        'customize:',
        '  config [key] [value]          view or change OS settings',
        '  alias [name] [command...]     list or create command shortcuts',
        '  unalias <name>                remove a command shortcut',
        'session:',
        '  dashboard                     switch to monochrome dashboard (or alt+d)',
        '  clear                         clear screen (or ctrl+l)',
        '  reset                         reset all data to defaults',
      ];
      lines.forEach((line) => {
        const isHeading = line.endsWith(':');
        logs.push(makeLog(line, isHeading ? 'emphasis' : 'normal'));
      });
      break;
    }

    case 'status': {
      appendStatusLines(nextState, logs);
      break;
    }

    case 'quests': {
      appendQuestsLines(nextState, logs);
      break;
    }

    case 'study': {
      appendStudyLines(nextState, logs);
      break;
    }

    case 'habits': {
      appendHabitsLines(nextState, logs);
      break;
    }

    case 'shadows': {
      appendShadowsLines(nextState, logs);
      break;
    }

    case 'vault': {
      appendVaultLines(nextState, logs, args.join(' ') || undefined);
      break;
    }

    case 'dashboard':
    case 'ui': {
      nextState.interfaceMode = 'dashboard';
      logs.push(makeLog('ok: switched to dashboard', 'normal'));
      break;
    }

    case 'cli': {
      nextState.interfaceMode = 'cli';
      logs.push(makeLog('ok: switched to cli', 'normal'));
      break;
    }

    case 'mode': {
      const target = args[0]?.toLowerCase();
      if (!target) {
        nextState.interfaceMode = nextState.interfaceMode === 'cli' ? 'dashboard' : 'cli';
        logs.push(makeLog(`ok: switched to ${nextState.interfaceMode}`, 'normal'));
      } else if (target === 'cli' || target === 'dashboard') {
        nextState.interfaceMode = target;
        logs.push(makeLog(`ok: switched to ${target}`, 'normal'));
      } else {
        logs.push(makeLog('error: usage: mode <cli|dashboard>', 'error'));
      }
      break;
    }

    case 'view': {
      const section = args[0]?.toLowerCase();
      switch (section) {
        case 'status':
          appendStatusLines(nextState, logs);
          break;
        case 'quests':
          nextState.currentView = 'quests';
          appendQuestsLines(nextState, logs);
          break;
        case 'study':
          nextState.currentView = 'study';
          appendStudyLines(nextState, logs);
          break;
        case 'schedule':
        case 'pomo':
          nextState.currentView = 'schedule';
          appendPomoStatus(nextState, logs);
          break;
        case 'shadows':
          nextState.currentView = 'shadows';
          appendShadowsLines(nextState, logs);
          break;
        case 'vault':
          nextState.currentView = 'vault';
          appendVaultLines(nextState, logs);
          break;
        case 'habits':
          nextState.currentView = 'habits';
          appendHabitsLines(nextState, logs);
          break;
        default:
          logs.push(
            makeLog(
              'error: usage: view <status|quests|study|pomo|shadows|vault|habits>',
              'error'
            )
          );
          break;
      }
      break;
    }

    case 'config': {
      const key = args[0]?.toLowerCase();
      if (!key) {
        appendConfigLines(nextState, logs);
        break;
      }

      if (key === 'reset') {
        const defaults = getDefaultSettings();
        nextState.settings = { ...defaults, aliases: nextState.settings.aliases };
        if (!nextState.pomo.isActive) {
          nextState.pomo.timeRemaining =
            nextState.pomo.mode === 'work' ? defaults.pomoWork * 60 : defaults.pomoBreak * 60;
        }
        logs.push(makeLog('ok: config reset to defaults (aliases preserved)', 'normal'));
        break;
      }

      const rawValue = args.slice(1).join(' ').trim();
      if (!rawValue) {
        logs.push(makeLog(`error: usage: config ${key} <value>`, 'error'));
        break;
      }

      switch (key) {
        case 'user': {
          nextState.settings.userName = rawValue.slice(0, 24);
          logs.push(makeLog(`ok: user -> ${nextState.settings.userName}`, 'normal'));
          break;
        }
        case 'prompt': {
          nextState.settings.prompt = rawValue.slice(0, 12);
          logs.push(makeLog(`ok: prompt -> ${nextState.settings.prompt}`, 'normal'));
          break;
        }
        case 'font': {
          const val = rawValue.toLowerCase() as FontSizeOption;
          if (!['sm', 'md', 'lg'].includes(val)) {
            logs.push(makeLog('error: font must be sm, md, or lg', 'error'));
            break;
          }
          nextState.settings.fontSize = val;
          logs.push(makeLog(`ok: font -> ${val}`, 'normal'));
          break;
        }
        case 'suggestions': {
          const val = rawValue.toLowerCase() as SuggestionMode;
          if (!['typing', 'always', 'off'].includes(val)) {
            logs.push(makeLog('error: suggestions must be typing, always, or off', 'error'));
            break;
          }
          nextState.settings.suggestions = val;
          logs.push(makeLog(`ok: suggestions -> ${val}`, 'normal'));
          break;
        }
        case 'timestamps': {
          const parsed = parseToggle(rawValue);
          if (parsed === null) {
            logs.push(makeLog('error: timestamps must be on or off', 'error'));
            break;
          }
          nextState.settings.timestamps = parsed;
          logs.push(makeLog(`ok: timestamps -> ${parsed ? 'on' : 'off'}`, 'normal'));
          break;
        }
        case 'pomo_work': {
          const mins = parseInt(rawValue, 10);
          if (isNaN(mins) || mins < 1 || mins > 180) {
            logs.push(makeLog('error: pomo_work must be 1-180 minutes', 'error'));
            break;
          }
          nextState.settings.pomoWork = mins;
          if (!nextState.pomo.isActive && nextState.pomo.mode === 'work') {
            nextState.pomo.timeRemaining = mins * 60;
          }
          logs.push(makeLog(`ok: pomo_work -> ${mins}m`, 'normal'));
          break;
        }
        case 'pomo_break': {
          const mins = parseInt(rawValue, 10);
          if (isNaN(mins) || mins < 1 || mins > 60) {
            logs.push(makeLog('error: pomo_break must be 1-60 minutes', 'error'));
            break;
          }
          nextState.settings.pomoBreak = mins;
          if (!nextState.pomo.isActive && nextState.pomo.mode === 'break') {
            nextState.pomo.timeRemaining = mins * 60;
          }
          logs.push(makeLog(`ok: pomo_break -> ${mins}m`, 'normal'));
          break;
        }
        case 'pomo_prompt': {
          const parsed = parseToggle(rawValue);
          if (parsed === null) {
            logs.push(makeLog('error: pomo_prompt must be on or off', 'error'));
            break;
          }
          nextState.settings.pomoPrompt = parsed;
          logs.push(makeLog(`ok: pomo_prompt -> ${parsed ? 'on' : 'off'}`, 'normal'));
          break;
        }
        case 'density': {
          const val = rawValue.toLowerCase() as DensityOption;
          if (!['compact', 'comfortable'].includes(val)) {
            logs.push(makeLog('error: density must be compact or comfortable', 'error'));
            break;
          }
          nextState.settings.density = val;
          logs.push(makeLog(`ok: density -> ${val}`, 'normal'));
          break;
        }
        default: {
          logs.push(
            makeLog(
              'error: unknown config key (valid: user, prompt, font, suggestions, timestamps, pomo_work, pomo_break, pomo_prompt, density, reset)',
              'error'
            )
          );
          break;
        }
      }
      break;
    }

    case 'alias': {
      if (args.length === 0) {
        const entries = Object.entries(nextState.settings.aliases);
        if (entries.length === 0) {
          logs.push(makeLog('no aliases (create with: alias <name> <command...>)', 'muted'));
        } else {
          entries.forEach(([k, v]) => {
            logs.push(makeLog(`${k.padEnd(10)} -> ${v}`, 'normal'));
          });
        }
        break;
      }

      if (args.length < 2) {
        logs.push(makeLog('error: usage: alias <name> <command...>', 'error'));
        break;
      }

      const name = args[0].toLowerCase().replace(/^\//, '');
      const reserved = ['alias', 'unalias', 'config', 'help', 'reset'];
      if (!/^[a-z0-9_-]+$/.test(name) || reserved.includes(name)) {
        logs.push(makeLog(`error: cannot create alias '${name}'`, 'error'));
        break;
      }

      const target = args.slice(1).join(' ');
      nextState.settings.aliases[name] = target;
      logs.push(makeLog(`ok: alias ${name} -> ${target}`, 'normal'));
      break;
    }

    case 'unalias': {
      const name = args[0]?.toLowerCase().replace(/^\//, '');
      if (!name) {
        logs.push(makeLog('error: usage: unalias <name>', 'error'));
        break;
      }
      if (!nextState.settings.aliases[name]) {
        logs.push(makeLog(`error: alias '${name}' not found`, 'error'));
        break;
      }
      delete nextState.settings.aliases[name];
      logs.push(makeLog(`ok: removed alias '${name}'`, 'normal'));
      break;
    }

    case 'complete': {
      const questId = args[0]?.toUpperCase();
      if (!questId) {
        logs.push(makeLog('error: usage: complete <quest_id>', 'error'));
        break;
      }

      const questIndex = nextState.quests.findIndex((q) => q.id.toUpperCase() === questId);
      if (questIndex === -1) {
        logs.push(makeLog(`error: quest '${questId}' not found`, 'error'));
        break;
      }

      if (nextState.quests[questIndex].completed) {
        logs.push(makeLog(`warn: quest '${questId}' already completed`, 'muted'));
        break;
      }

      const updatedQuests = [...nextState.quests];
      const target = updatedQuests[questIndex];
      updatedQuests[questIndex] = {
        ...target,
        completed: true,
        completedAt: new Date().toISOString(),
      };
      nextState.quests = updatedQuests;

      logs.push(makeLog(`ok: completed ${target.id} "${target.title}" (+${target.xp} xp)`, 'normal'));

      nextState.player.disciplineScore = calculateDisciplineScore(
        updatedQuests,
        nextState.habits,
        nextState.player.fatigue
      );
      nextState = addPlayerXp(nextState, target.xp, logs);
      break;
    }

    case 'addquest': {
      if (args.length < 3) {
        logs.push(makeLog('error: usage: addquest <category> <xp> <title...>', 'error'));
        break;
      }

      const category = args[0].toLowerCase();
      const xpVal = parseInt(args[1], 10);
      const title = args.slice(2).join(' ');

      if (isNaN(xpVal) || xpVal <= 0) {
        logs.push(makeLog(`error: xp must be a positive integer (got '${args[1]}')`, 'error'));
        break;
      }

      const newId = nextSequentialId(
        'Q',
        nextState.quests.map((q) => q.id)
      );
      const newQuest: Quest = {
        id: newId,
        title,
        category,
        xp: xpVal,
        completed: false,
      };

      nextState.quests = [...nextState.quests, newQuest];
      nextState.player.disciplineScore = calculateDisciplineScore(
        nextState.quests,
        nextState.habits,
        nextState.player.fatigue
      );
      logs.push(makeLog(`ok: added quest ${newId} [${category}] +${xpVal}xp "${title}"`, 'normal'));
      break;
    }

    case 'rmquest': {
      const questId = args[0]?.toUpperCase();
      if (!questId) {
        logs.push(makeLog('error: usage: rmquest <quest_id>', 'error'));
        break;
      }
      const target = nextState.quests.find((q) => q.id.toUpperCase() === questId);
      if (!target) {
        logs.push(makeLog(`error: quest '${questId}' not found`, 'error'));
        break;
      }
      nextState.quests = nextState.quests.filter((q) => q.id.toUpperCase() !== questId);
      nextState.player.disciplineScore = calculateDisciplineScore(
        nextState.quests,
        nextState.habits,
        nextState.player.fatigue
      );
      logs.push(makeLog(`ok: removed quest ${target.id} "${target.title}"`, 'normal'));
      break;
    }

    case 'train': {
      const attribute = args[0]?.toLowerCase() as keyof AppState['player']['stats'] | undefined;
      const validAttributes: Array<keyof AppState['player']['stats']> = [
        'str',
        'int',
        'vit',
        'agi',
        'per',
      ];

      if (!attribute || !validAttributes.includes(attribute)) {
        logs.push(makeLog('error: usage: train <str|int|vit|agi|per>', 'error'));
        break;
      }

      if (nextState.player.skillPoints <= 0) {
        logs.push(makeLog('warn: 0 skill points remaining', 'muted'));
        break;
      }

      nextState.player.skillPoints -= 1;
      nextState.player.stats[attribute] += 1;
      logs.push(
        makeLog(
          `ok: ${attribute} -> ${nextState.player.stats[attribute]} (${nextState.player.skillPoints} sp left)`,
          'normal'
        )
      );
      break;
    }

    case 'pomo': {
      const action = args[0]?.toLowerCase();
      if (!action || action === 'status') {
        appendPomoStatus(nextState, logs);
        break;
      }

      if (!['start', 'pause', 'reset'].includes(action)) {
        logs.push(makeLog('error: usage: pomo [start [minutes]|pause|reset|status]', 'error'));
        break;
      }

      if (action === 'start') {
        const customMins = args[1] ? parseInt(args[1], 10) : null;
        if (customMins !== null) {
          if (isNaN(customMins) || customMins < 1 || customMins > 180) {
            logs.push(makeLog('error: duration must be 1-180 minutes', 'error'));
            break;
          }
          nextState.pomo = {
            mode: 'work',
            timeRemaining: customMins * 60,
            isActive: true,
          };
        } else {
          nextState.pomo.isActive = true;
        }
        logs.push(
          makeLog(
            `pomo: started ${nextState.pomo.mode} (${formatPomoTime(nextState.pomo.timeRemaining)})`,
            'normal'
          )
        );
      } else if (action === 'pause') {
        nextState.pomo.isActive = false;
        logs.push(
          makeLog(`pomo: paused at ${formatPomoTime(nextState.pomo.timeRemaining)}`, 'muted')
        );
      } else {
        nextState.pomo = {
          timeRemaining: nextState.settings.pomoWork * 60,
          isActive: false,
          mode: 'work',
        };
        logs.push(
          makeLog(
            `pomo: reset to ${formatPomoTime(nextState.pomo.timeRemaining)} (work)`,
            'muted'
          )
        );
      }
      break;
    }

    case 'studyxp': {
      if (args.length < 2) {
        logs.push(makeLog('error: usage: studyxp <subject> <xp>', 'error'));
        break;
      }

      const xpVal = parseInt(args[args.length - 1], 10);
      const subjectName = args.slice(0, args.length - 1).join(' ');

      if (isNaN(xpVal) || xpVal <= 0) {
        logs.push(
          makeLog(`error: xp must be a positive integer (got '${args[args.length - 1]}')`, 'error')
        );
        break;
      }

      const subjectsCopy = nextState.subjects.map((s) => ({ ...s }));
      let subIndex = subjectsCopy.findIndex(
        (s) => s.name.toLowerCase() === subjectName.toLowerCase()
      );

      if (subIndex === -1) {
        const newSub: Subject = {
          id: nextSequentialId(
            'SUB',
            subjectsCopy.map((s) => s.id)
          ),
          name: subjectName,
          level: 1,
          xp: 0,
        };
        subjectsCopy.push(newSub);
        subIndex = subjectsCopy.length - 1;
      }

      const subject = subjectsCopy[subIndex];
      let remainingXp = subject.xp + xpVal;
      let levelsGained = 0;

      while (remainingXp >= 100) {
        remainingXp -= 100;
        subject.level += 1;
        levelsGained += 1;
      }
      subject.xp = remainingXp;
      nextState.subjects = subjectsCopy;

      logs.push(
        makeLog(
          `ok: ${subject.name} +${xpVal}xp (lvl ${subject.level}, ${subject.xp}/100xp)`,
          'normal'
        )
      );

      if (levelsGained > 0) {
        nextState.player.stats.int += levelsGained;
        logs.push(
          makeLog(
            `level up: ${subject.name} reached lvl ${subject.level} (+${levelsGained} int -> ${nextState.player.stats.int})`,
            'emphasis'
          )
        );
      }
      break;
    }

    case 'note': {
      if (args.length < 2) {
        logs.push(makeLog('error: usage: note <tag> <content...>', 'error'));
        break;
      }

      const tag = args[0].toUpperCase();
      const content = args.slice(1).join(' ');

      nextState.vault = [
        ...nextState.vault,
        {
          id: `N_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          tag,
          content,
          timestamp: new Date().toISOString(),
        },
      ];

      logs.push(makeLog(`ok: stored #${nextState.vault.length} [${tag}] note`, 'normal'));
      break;
    }

    case 'rmnote': {
      const rawRef = args[0]?.replace(/^#/, '');
      if (!rawRef) {
        logs.push(makeLog('error: usage: rmnote <#index>', 'error'));
        break;
      }
      const idx = parseInt(rawRef, 10) - 1;
      if (isNaN(idx) || idx < 0 || idx >= nextState.vault.length) {
        logs.push(makeLog(`error: note '#${rawRef}' not found`, 'error'));
        break;
      }
      const removed = nextState.vault[idx];
      nextState.vault = nextState.vault.filter((_, i) => i !== idx);
      logs.push(makeLog(`ok: removed note [${removed.tag}] "${removed.content}"`, 'normal'));
      break;
    }

    case 'sleep': {
      const hours = parseFloat(args[0]);
      if (isNaN(hours) || hours <= 0) {
        logs.push(makeLog('error: usage: sleep <hours>', 'error'));
        break;
      }

      if (hours >= 7) {
        nextState.player.readiness = 100;
        nextState.player.fatigue = 0;
        const cleanBuffs = nextState.player.buffs.filter((b) => b !== 'Sleep Deprived');
        if (!cleanBuffs.includes('Well Rested')) cleanBuffs.push('Well Rested');
        nextState.player.buffs = cleanBuffs;

        logs.push(
          makeLog(
            `ok: sleep ${hours}h -> buff: Well Rested (readiness 100%, fatigue 0)`,
            'normal'
          )
        );
      } else if (hours < 6) {
        nextState.player.fatigue = Math.min(100, nextState.player.fatigue + 30);
        nextState.player.readiness = Math.max(0, Math.round(hours * 12));
        const cleanBuffs = nextState.player.buffs.filter((b) => b !== 'Well Rested');
        if (!cleanBuffs.includes('Sleep Deprived')) cleanBuffs.push('Sleep Deprived');
        nextState.player.buffs = cleanBuffs;

        logs.push(
          makeLog(
            `warn: sleep ${hours}h -> debuff: Sleep Deprived (-2 str/int, fatigue ${nextState.player.fatigue}/100, readiness ${nextState.player.readiness}%)`,
            'error'
          )
        );
      } else {
        nextState.player.readiness = Math.min(100, Math.round(hours * 13));
        nextState.player.fatigue = Math.max(0, nextState.player.fatigue - 15);
        nextState.player.buffs = nextState.player.buffs.filter(
          (b) => b !== 'Sleep Deprived' && b !== 'Well Rested'
        );

        logs.push(
          makeLog(
            `ok: sleep ${hours}h (readiness ${nextState.player.readiness}%, fatigue ${nextState.player.fatigue}/100)`,
            'normal'
          )
        );
      }

      nextState.player.disciplineScore = calculateDisciplineScore(
        nextState.quests,
        nextState.habits,
        nextState.player.fatigue
      );
      break;
    }

    case 'workout': {
      if (args.length < 2) {
        logs.push(makeLog('error: usage: workout <type> <minutes>', 'error'));
        break;
      }

      const duration = parseInt(args[args.length - 1], 10);
      const exType = args.slice(0, args.length - 1).join(' ');

      if (isNaN(duration) || duration <= 0) {
        logs.push(
          makeLog(
            `error: duration must be a positive integer (got '${args[args.length - 1]}')`,
            'error'
          )
        );
        break;
      }

      nextState.player.stats.vit += 1;
      nextState.player.fatigue = Math.min(100, nextState.player.fatigue + 20);

      logs.push(
        makeLog(
          `ok: workout "${exType}" ${duration}m (+50 xp, vit -> ${nextState.player.stats.vit}, fatigue ${nextState.player.fatigue}/100)`,
          'normal'
        )
      );

      nextState = addPlayerXp(nextState, 50, logs);
      nextState.player.disciplineScore = calculateDisciplineScore(
        nextState.quests,
        nextState.habits,
        nextState.player.fatigue
      );
      break;
    }

    case 'addhabit': {
      if (args.length < 1) {
        logs.push(makeLog('error: usage: addhabit <name...>', 'error'));
        break;
      }

      const name = args.join(' ');
      const newId = nextSequentialId(
        'H',
        nextState.habits.map((h) => h.id)
      );
      const newHabit: Habit = {
        id: newId,
        name,
        streak: 0,
        completedToday: false,
      };

      nextState.habits = [...nextState.habits, newHabit];
      nextState.player.disciplineScore = calculateDisciplineScore(
        nextState.quests,
        nextState.habits,
        nextState.player.fatigue
      );
      logs.push(makeLog(`ok: added habit ${newId} "${name}"`, 'normal'));
      break;
    }

    case 'rmhabit': {
      const habitId = args[0]?.toUpperCase();
      if (!habitId) {
        logs.push(makeLog('error: usage: rmhabit <habit_id>', 'error'));
        break;
      }
      const target = nextState.habits.find((h) => h.id.toUpperCase() === habitId);
      if (!target) {
        logs.push(makeLog(`error: habit '${habitId}' not found`, 'error'));
        break;
      }
      nextState.habits = nextState.habits.filter((h) => h.id.toUpperCase() !== habitId);
      nextState.player.disciplineScore = calculateDisciplineScore(
        nextState.quests,
        nextState.habits,
        nextState.player.fatigue
      );
      logs.push(makeLog(`ok: removed habit ${target.id} "${target.name}"`, 'normal'));
      break;
    }

    case 'newday': {
      nextState.habits = nextState.habits.map((h) => ({ ...h, completedToday: false }));
      logs.push(makeLog(`ok: new day started (${nextState.habits.length} habits reset for today)`, 'normal'));
      break;
    }

    case 'habit': {
      const habitId = args[0]?.toUpperCase();
      if (!habitId) {
        logs.push(makeLog('error: usage: habit <habit_id>', 'error'));
        break;
      }

      const habitsCopy = nextState.habits.map((h) => ({ ...h }));
      const habIndex = habitsCopy.findIndex((h) => h.id.toUpperCase() === habitId);

      if (habIndex === -1) {
        const available = nextState.habits.map((h) => h.id).join(', ') || 'none';
        logs.push(makeLog(`error: habit '${habitId}' not found (available: ${available})`, 'error'));
        break;
      }

      const habit = habitsCopy[habIndex];
      habit.streak += 1;
      habit.completedToday = true;
      nextState.habits = habitsCopy;

      logs.push(
        makeLog(`ok: ${habit.id} "${habit.name}" streak ${habit.streak}d (+10 xp)`, 'normal')
      );

      nextState = addPlayerXp(nextState, 10, logs);
      nextState.player.disciplineScore = calculateDisciplineScore(
        nextState.quests,
        nextState.habits,
        nextState.player.fatigue
      );
      break;
    }

    case 'arise': {
      const habitId = args[0]?.toUpperCase();
      if (!habitId) {
        logs.push(makeLog('error: usage: arise <habit_id>', 'error'));
        break;
      }

      const targetHabit = nextState.habits.find((h) => h.id.toUpperCase() === habitId);
      if (!targetHabit) {
        logs.push(makeLog(`error: habit '${habitId}' not found`, 'error'));
        break;
      }

      if (targetHabit.streak >= 30) {
        nextState.habits = nextState.habits.filter((h) => h.id.toUpperCase() !== habitId);

        const classes: Array<'Infantry' | 'Knight' | 'Mage'> = ['Infantry', 'Knight', 'Mage'];
        const randomClass = classes[Math.floor(Math.random() * classes.length)];

        const newShadow: Shadow = {
          id: `S_${targetHabit.id}`,
          name: targetHabit.name,
          classType: randomClass,
          level: 1,
          summonedAt: new Date().toISOString(),
        };

        nextState.shadowArmy = [...nextState.shadowArmy, newShadow];

        logs.push(
          makeLog(
            `arise: "${targetHabit.name}" summoned as ${randomClass} (+500 xp)`,
            'emphasis'
          )
        );

        nextState = addPlayerXp(nextState, 500, logs);
        nextState.player.disciplineScore = calculateDisciplineScore(
          nextState.quests,
          nextState.habits,
          nextState.player.fatigue
        );
      } else {
        logs.push(
          makeLog(
            `warn: streak too low for arise (${targetHabit.streak}/30d required)`,
            'muted'
          )
        );
      }
      break;
    }

    default: {
      logs.push(makeLog(`error: unknown command '${command}' (type 'help')`, 'error'));
      break;
    }
  }

  nextState.terminalLogs = [...nextState.terminalLogs, ...logs];
  return nextState;
};
