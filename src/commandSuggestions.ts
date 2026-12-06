import { AppState } from './types';

export interface SuggestionItem {
  label: string;
  hint: string;
  insertValue: string;
}

export interface SuggestionResult {
  items: SuggestionItem[];
  ghostText: string;
}

interface CommandSpec {
  name: string;
  usage: string;
  description: string;
  hasArgs: boolean;
}

const COMMAND_SPECS: CommandSpec[] = [
  { name: 'status', usage: '', description: 'stats, xp, sp, buffs', hasArgs: false },
  { name: 'quests', usage: '', description: 'list quests', hasArgs: false },
  { name: 'complete', usage: '<quest_id>', description: 'complete quest', hasArgs: true },
  { name: 'addquest', usage: '<category> <xp> <title>', description: 'add quest', hasArgs: true },
  { name: 'rmquest', usage: '<quest_id>', description: 'remove quest', hasArgs: true },
  { name: 'train', usage: '<str|int|vit|agi|per>', description: 'spend 1 sp on stat', hasArgs: true },
  { name: 'study', usage: '', description: 'list subjects', hasArgs: false },
  { name: 'studyxp', usage: '<subject> <xp>', description: 'log study xp', hasArgs: true },
  { name: 'habits', usage: '', description: 'list habits', hasArgs: false },
  { name: 'habit', usage: '<habit_id>', description: 'check off habit', hasArgs: true },
  { name: 'addhabit', usage: '<name>', description: 'add habit', hasArgs: true },
  { name: 'rmhabit', usage: '<habit_id>', description: 'remove habit', hasArgs: true },
  { name: 'newday', usage: '', description: 'reset daily checkmarks', hasArgs: false },
  { name: 'arise', usage: '<habit_id>', description: 'extract shadow (30d+)', hasArgs: true },
  { name: 'shadows', usage: '', description: 'list shadow army', hasArgs: false },
  { name: 'pomo', usage: '[start [m]|pause|reset|status]', description: 'focus timer', hasArgs: true },
  { name: 'sleep', usage: '<hours>', description: 'log sleep', hasArgs: true },
  { name: 'workout', usage: '<type> <minutes>', description: 'log workout', hasArgs: true },
  { name: 'vault', usage: '[query]', description: 'list or filter notes', hasArgs: true },
  { name: 'note', usage: '<tag> <content>', description: 'save note', hasArgs: true },
  { name: 'rmnote', usage: '<#index>', description: 'remove note', hasArgs: true },
  { name: 'config', usage: '[key] [value]', description: 'customize OS', hasArgs: true },
  { name: 'alias', usage: '[name] [command]', description: 'command shortcuts', hasArgs: true },
  { name: 'unalias', usage: '<name>', description: 'remove shortcut', hasArgs: true },
  { name: 'dashboard', usage: '', description: 'switch to dashboard', hasArgs: false },
  { name: 'mode', usage: '<cli|dashboard>', description: 'switch interface mode', hasArgs: true },
  { name: 'view', usage: '<section>', description: 'inspect section', hasArgs: true },
  { name: 'help', usage: '', description: 'command list', hasArgs: false },
  { name: 'clear', usage: '', description: 'clear screen', hasArgs: false },
  { name: 'reset', usage: '', description: 'reset all state', hasArgs: false },
];

const QUEST_CATEGORIES = ['study', 'fitness', 'focus', 'routine', 'vault'];
const VIEW_SECTIONS = ['status', 'quests', 'study', 'pomo', 'shadows', 'vault', 'habits'];
const POMO_ACTIONS = ['start', 'pause', 'reset', 'status'];
const ATTRIBUTES: Array<keyof AppState['player']['stats']> = ['str', 'int', 'vit', 'agi', 'per'];
const DEFAULT_TAGS = ['INTEL', 'CODE', 'REF', 'TODO'];
const WORKOUT_TYPES = ['run', 'pushups', 'weights', 'cardio'];
const SLEEP_PRESETS = ['8', '7', '6', '5'];
const XP_PRESETS = ['50', '100', '150', '200'];
const STUDY_XP_PRESETS = ['25', '50', '100'];
const DURATION_PRESETS = ['15', '30', '45', '60'];
const POMO_WORK_PRESETS = ['25', '45', '50', '60'];
const POMO_BREAK_PRESETS = ['5', '10', '15'];
const PROMPT_PRESETS = ['>', '$', 'os>', '~>'];
const FONT_OPTIONS = ['sm', 'md', 'lg'];
const SUGGESTION_MODES = ['typing', 'always', 'off'];
const TOGGLE_OPTIONS = ['on', 'off'];
const DENSITY_OPTIONS = ['compact', 'comfortable'];
const INTERFACE_MODES = ['cli', 'dashboard'];

const matchSmart = <T,>(items: T[], getText: (item: T) => string, query: string): T[] => {
  const lower = query.toLowerCase();
  if (!lower) return items;
  const prefixMatches: T[] = [];
  const containsMatches: T[] = [];
  for (const item of items) {
    const text = getText(item).toLowerCase();
    if (text.startsWith(lower)) {
      prefixMatches.push(item);
    } else if (text.includes(lower)) {
      containsMatches.push(item);
    }
  }
  return [...prefixMatches, ...containsMatches];
};

const computeGhostText = (
  rawInput: string,
  topItem?: SuggestionItem,
  fallbackUsage?: string
): string => {
  if (!rawInput) return '';

  if (topItem && topItem.insertValue.toLowerCase().startsWith(rawInput.toLowerCase())) {
    const completion = topItem.insertValue.slice(rawInput.length);
    if (completion.length > 0) return completion;
  }

  if (fallbackUsage && rawInput.endsWith(' ')) {
    return fallbackUsage;
  }

  return '';
};

export const getCommandSuggestions = (rawInput: string, state: AppState): SuggestionResult => {
  const leadingSlash = rawInput.startsWith('/') ? '/' : '';
  const body = leadingSlash ? rawInput.slice(1) : rawInput;
  const hasTrailingSpace = /\s$/.test(body);
  const tokens = body.trim().length > 0 ? body.trim().split(/\s+/) : [];

  const aliasSpecs: CommandSpec[] = Object.entries(state.settings.aliases).map(([name, target]) => ({
    name,
    usage: '',
    description: `alias -> ${target}`,
    hasArgs: false,
  }));
  const allCommands = [...aliasSpecs, ...COMMAND_SPECS];

  // Stage 1: Command name suggestions
  if (tokens.length === 0 || (tokens.length === 1 && !hasTrailingSpace)) {
    const partial = tokens[0] ?? '';
    const matches = matchSmart(allCommands, (c) => c.name, partial);

    // If user typed a complete unique no-arg command, keep the interface uncluttered
    if (
      partial.length > 0 &&
      matches.length === 1 &&
      matches[0].name === partial.toLowerCase() &&
      !matches[0].hasArgs
    ) {
      return { items: [], ghostText: '' };
    }

    const items: SuggestionItem[] = matches.map((spec) => ({
      label: `${leadingSlash}${spec.name}${spec.usage ? ` ${spec.usage}` : ''}`,
      hint: spec.description,
      insertValue: `${leadingSlash}${spec.name}${spec.hasArgs ? ' ' : ''}`,
    }));

    const exactMatch = matches.find((m) => m.name === partial.toLowerCase());
    let ghostText = '';
    if (exactMatch && exactMatch.usage) {
      ghostText = ` ${exactMatch.usage}`;
    } else if (partial.length > 0 && matches.length > 0) {
      const first = matches[0];
      if (first.name.startsWith(partial.toLowerCase())) {
        ghostText = `${first.name.slice(partial.length)}${first.usage ? ` ${first.usage}` : ''}`;
      }
    }

    return { items, ghostText };
  }

  // Stage 2: Contextual argument suggestions
  const cmdName = tokens[0].toLowerCase();
  const cmdSpec = COMMAND_SPECS.find((c) => c.name === cmdName);
  if (!cmdSpec || !cmdSpec.hasArgs) {
    return { items: [], ghostText: '' };
  }

  const argTokens = tokens.slice(1);
  const activeArgIndex = hasTrailingSpace ? argTokens.length : Math.max(0, argTokens.length - 1);
  const currentArgPrefix = hasTrailingSpace ? '' : (argTokens[activeArgIndex] ?? '');
  const committedArgs = hasTrailingSpace ? argTokens : argTokens.slice(0, activeArgIndex);
  const basePrefix = `${leadingSlash}${cmdName}${
    committedArgs.length > 0 ? ` ${committedArgs.join(' ')}` : ''
  } `;

  let items: SuggestionItem[] = [];
  let fallbackUsage = '';

  switch (cmdName) {
    case 'complete': {
      if (activeArgIndex === 0) {
        const openQuests = state.quests.filter((q) => !q.completed);
        const matched = matchSmart(openQuests, (q) => `${q.id} ${q.title}`, currentArgPrefix);
        items = matched.map((q) => ({
          label: q.id,
          hint: `+${q.xp}xp ${q.title}`,
          insertValue: `${basePrefix}${q.id}`,
        }));
        fallbackUsage = openQuests.length === 0 ? '(no open quests)' : '<quest_id>';
      }
      break;
    }

    case 'rmquest': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(state.quests, (q) => `${q.id} ${q.title}`, currentArgPrefix);
        items = matched.map((q) => ({
          label: q.id,
          hint: q.title,
          insertValue: `${basePrefix}${q.id}`,
        }));
        fallbackUsage = state.quests.length === 0 ? '(no quests)' : '<quest_id>';
      }
      break;
    }

    case 'train': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(ATTRIBUTES, (a) => a, currentArgPrefix);
        items = matched.map((attr) => ({
          label: attr,
          hint: `current ${state.player.stats[attr]} (${state.player.skillPoints} sp)`,
          insertValue: `${basePrefix}${attr}`,
        }));
        fallbackUsage = '<str|int|vit|agi|per>';
      }
      break;
    }

    case 'pomo': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(POMO_ACTIONS, (a) => a, currentArgPrefix);
        items = matched.map((action) => ({
          label: action,
          hint:
            action === 'start'
              ? `begin (${state.settings.pomoWork}m or custom)`
              : action === 'pause'
              ? 'pause timer'
              : action === 'reset'
              ? `reset to ${state.settings.pomoWork}:00`
              : 'show timer',
          insertValue: `${basePrefix}${action}`,
        }));
        fallbackUsage = '<start|pause|reset|status>';
      } else if (activeArgIndex === 1 && committedArgs[0]?.toLowerCase() === 'start') {
        const matched = matchSmart(POMO_WORK_PRESETS, (m) => m, currentArgPrefix);
        items = matched.map((m) => ({
          label: m,
          hint: `${m} min focus`,
          insertValue: `${basePrefix}${m}`,
        }));
        fallbackUsage = '[minutes]';
      }
      break;
    }

    case 'view': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(VIEW_SECTIONS, (s) => s, currentArgPrefix);
        items = matched.map((sec) => ({
          label: sec,
          hint: `inspect ${sec}`,
          insertValue: `${basePrefix}${sec}`,
        }));
        fallbackUsage = '<section>';
      }
      break;
    }

    case 'mode': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(INTERFACE_MODES, (m) => m, currentArgPrefix);
        items = matched.map((m) => ({
          label: m,
          hint: m === 'cli' ? 'command line' : 'monochrome dashboard',
          insertValue: `${basePrefix}${m}`,
        }));
        fallbackUsage = '<cli|dashboard>';
      }
      break;
    }

    case 'config': {
      const s = state.settings;
      if (activeArgIndex === 0) {
        const keys = [
          { key: 'user', hint: `currently '${s.userName}'`, needsVal: true },
          { key: 'prompt', hint: `currently '${s.prompt}'`, needsVal: true },
          { key: 'font', hint: `currently ${s.fontSize} (sm|md|lg)`, needsVal: true },
          { key: 'suggestions', hint: `currently ${s.suggestions} (typing|always|off)`, needsVal: true },
          { key: 'timestamps', hint: `currently ${s.timestamps ? 'on' : 'off'}`, needsVal: true },
          { key: 'pomo_work', hint: `currently ${s.pomoWork}m`, needsVal: true },
          { key: 'pomo_break', hint: `currently ${s.pomoBreak}m`, needsVal: true },
          { key: 'pomo_prompt', hint: `currently ${s.pomoPrompt ? 'on' : 'off'}`, needsVal: true },
          { key: 'density', hint: `currently ${s.density} (compact|comfortable)`, needsVal: true },
          { key: 'reset', hint: 'restore default settings', needsVal: false },
        ];
        const matched = matchSmart(keys, (k) => k.key, currentArgPrefix);
        items = matched.map((k) => ({
          label: k.key,
          hint: k.hint,
          insertValue: `${basePrefix}${k.key}${k.needsVal ? ' ' : ''}`,
        }));
        fallbackUsage = '<key> <value>';
      } else if (activeArgIndex === 1) {
        const cfgKey = committedArgs[0]?.toLowerCase();
        if (cfgKey === 'font') {
          items = matchSmart(FONT_OPTIONS, (f) => f, currentArgPrefix).map((f) => ({
            label: f,
            hint: f === 'sm' ? 'compact 12px' : f === 'md' ? 'default 14px' : 'large 16px',
            insertValue: `${basePrefix}${f}`,
          }));
          fallbackUsage = '<sm|md|lg>';
        } else if (cfgKey === 'suggestions') {
          items = matchSmart(SUGGESTION_MODES, (m) => m, currentArgPrefix).map((m) => ({
            label: m,
            hint:
              m === 'typing'
                ? 'only while typing'
                : m === 'always'
                ? 'always visible'
                : 'disabled',
            insertValue: `${basePrefix}${m}`,
          }));
          fallbackUsage = '<typing|always|off>';
        } else if (cfgKey === 'timestamps' || cfgKey === 'pomo_prompt') {
          items = matchSmart(TOGGLE_OPTIONS, (t) => t, currentArgPrefix).map((t) => ({
            label: t,
            hint: t === 'on' ? 'enable' : 'disable',
            insertValue: `${basePrefix}${t}`,
          }));
          fallbackUsage = '<on|off>';
        } else if (cfgKey === 'prompt') {
          items = matchSmart(PROMPT_PRESETS, (p) => p, currentArgPrefix).map((p) => ({
            label: p,
            hint: 'prompt prefix',
            insertValue: `${basePrefix}${p}`,
          }));
          fallbackUsage = '<symbol>';
        } else if (cfgKey === 'pomo_work') {
          items = matchSmart(POMO_WORK_PRESETS, (m) => m, currentArgPrefix).map((m) => ({
            label: m,
            hint: `${m} minutes`,
            insertValue: `${basePrefix}${m}`,
          }));
          fallbackUsage = '<1-180>';
        } else if (cfgKey === 'pomo_break') {
          items = matchSmart(POMO_BREAK_PRESETS, (m) => m, currentArgPrefix).map((m) => ({
            label: m,
            hint: `${m} minutes`,
            insertValue: `${basePrefix}${m}`,
          }));
          fallbackUsage = '<1-60>';
        } else if (cfgKey === 'density') {
          items = matchSmart(DENSITY_OPTIONS, (d) => d, currentArgPrefix).map((d) => ({
            label: d,
            hint: d === 'compact' ? 'tighter spacing' : 'default spacing',
            insertValue: `${basePrefix}${d}`,
          }));
          fallbackUsage = '<compact|comfortable>';
        } else if (cfgKey === 'user') {
          fallbackUsage = '<name>';
        }
      }
      break;
    }

    case 'alias': {
      if (activeArgIndex === 0) {
        fallbackUsage = '<shortcut> <command...>';
      } else if (activeArgIndex === 1) {
        const matched = matchSmart(COMMAND_SPECS, (c) => c.name, currentArgPrefix);
        items = matched.map((c) => ({
          label: c.name,
          hint: c.description,
          insertValue: `${basePrefix}${c.name}${c.hasArgs ? ' ' : ''}`,
        }));
        fallbackUsage = '<command...>';
      }
      break;
    }

    case 'unalias': {
      if (activeArgIndex === 0) {
        const entries = Object.entries(state.settings.aliases);
        const matched = matchSmart(entries, ([k]) => k, currentArgPrefix);
        items = matched.map(([k, v]) => ({
          label: k,
          hint: `-> ${v}`,
          insertValue: `${basePrefix}${k}`,
        }));
        fallbackUsage = entries.length === 0 ? '(no aliases)' : '<name>';
      }
      break;
    }

    case 'addquest': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(QUEST_CATEGORIES, (c) => c, currentArgPrefix);
        items = matched.map((cat) => ({
          label: cat,
          hint: 'category',
          insertValue: `${basePrefix}${cat} `,
        }));
        fallbackUsage = '<category> <xp> <title>';
      } else if (activeArgIndex === 1) {
        const matched = matchSmart(XP_PRESETS, (x) => x, currentArgPrefix);
        items = matched.map((xp) => ({
          label: xp,
          hint: 'xp reward',
          insertValue: `${basePrefix}${xp} `,
        }));
        fallbackUsage = '<xp> <title>';
      } else {
        fallbackUsage = '<title>';
      }
      break;
    }

    case 'studyxp': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(state.subjects, (s) => s.name, currentArgPrefix);
        items = matched.map((s) => ({
          label: s.name,
          hint: `lvl ${s.level} (${s.xp}/100xp)`,
          insertValue: `${basePrefix}${s.name} `,
        }));
        fallbackUsage = '<subject> <xp>';
      } else {
        const matched = matchSmart(STUDY_XP_PRESETS, (x) => x, currentArgPrefix);
        items = matched.map((xp) => ({
          label: xp,
          hint: 'study xp',
          insertValue: `${basePrefix}${xp}`,
        }));
        fallbackUsage = '<xp>';
      }
      break;
    }

    case 'vault': {
      if (activeArgIndex === 0) {
        const tags = Array.from(new Set(state.vault.map((v) => v.tag)));
        const matched = matchSmart(tags, (t) => t, currentArgPrefix);
        items = matched.map((tag) => ({
          label: tag,
          hint: 'filter by tag',
          insertValue: `${basePrefix}${tag}`,
        }));
        fallbackUsage = '[tag or search]';
      }
      break;
    }

    case 'note': {
      if (activeArgIndex === 0) {
        const existingTags = Array.from(
          new Set([...state.vault.map((v) => v.tag), ...DEFAULT_TAGS])
        );
        const matched = matchSmart(existingTags, (t) => t, currentArgPrefix);
        items = matched.map((tag) => ({
          label: tag,
          hint: 'vault tag',
          insertValue: `${basePrefix}${tag} `,
        }));
        fallbackUsage = '<tag> <content>';
      } else {
        fallbackUsage = '<content>';
      }
      break;
    }

    case 'rmnote': {
      if (activeArgIndex === 0) {
        const indexed = state.vault.map((v, i) => ({
          num: `#${i + 1}`,
          preview: `[${v.tag}] ${v.content}`,
        }));
        const matched = matchSmart(
          indexed,
          (n) => `${n.num} ${n.preview}`,
          currentArgPrefix.replace(/^#/, '')
        );
        items = matched.map((n) => ({
          label: n.num,
          hint: n.preview,
          insertValue: `${basePrefix}${n.num}`,
        }));
        fallbackUsage = state.vault.length === 0 ? '(vault empty)' : '<#index>';
      }
      break;
    }

    case 'sleep': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(SLEEP_PRESETS, (h) => h, currentArgPrefix);
        items = matched.map((h) => ({
          label: h,
          hint:
            Number(h) >= 7
              ? 'Well Rested'
              : Number(h) < 6
              ? 'Sleep Deprived'
              : 'partial recovery',
          insertValue: `${basePrefix}${h}`,
        }));
        fallbackUsage = '<hours>';
      }
      break;
    }

    case 'workout': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(WORKOUT_TYPES, (w) => w, currentArgPrefix);
        items = matched.map((w) => ({
          label: w,
          hint: 'workout type',
          insertValue: `${basePrefix}${w} `,
        }));
        fallbackUsage = '<type> <minutes>';
      } else if (activeArgIndex === 1) {
        const matched = matchSmart(DURATION_PRESETS, (d) => d, currentArgPrefix);
        items = matched.map((d) => ({
          label: d,
          hint: 'minutes',
          insertValue: `${basePrefix}${d}`,
        }));
        fallbackUsage = '<minutes>';
      }
      break;
    }

    case 'habit':
    case 'rmhabit': {
      if (activeArgIndex === 0) {
        const matched = matchSmart(state.habits, (h) => `${h.id} ${h.name}`, currentArgPrefix);
        items = matched.map((h) => ({
          label: h.id,
          hint: `${h.streak}d ${h.name}`,
          insertValue: `${basePrefix}${h.id}`,
        }));
        fallbackUsage = state.habits.length === 0 ? '(no habits)' : '<habit_id>';
      }
      break;
    }

    case 'addhabit': {
      fallbackUsage = '<habit name>';
      break;
    }

    case 'arise': {
      if (activeArgIndex === 0) {
        const sorted = [...state.habits].sort((a, b) => b.streak - a.streak);
        const matched = matchSmart(sorted, (h) => `${h.id} ${h.name}`, currentArgPrefix);
        items = matched.map((h) => ({
          label: h.id,
          hint: `${h.streak}/30d ${h.name}${h.streak >= 30 ? ' [ready]' : ''}`,
          insertValue: `${basePrefix}${h.id}`,
        }));
        fallbackUsage = state.habits.length === 0 ? '(no habits)' : '<habit_id>';
      }
      break;
    }
  }

  // Collapse list when the exact single final value is already typed cleanly
  if (
    items.length === 1 &&
    !items[0].insertValue.endsWith(' ') &&
    items[0].insertValue.toLowerCase() === rawInput.toLowerCase()
  ) {
    return { items: [], ghostText: '' };
  }

  const ghostText = computeGhostText(rawInput, items[0], fallbackUsage);
  return { items, ghostText };
};
