import React, { useState } from 'react';
import {
  AppState,
  CliSettings,
  DashboardModules,
  DensityOption,
  FontSizeOption,
  SuggestionMode,
} from './types';
import { formatPomoTime } from './commandParser';

type DashboardTab = 'overview' | 'tasks' | 'study' | 'customize';
type QuestFilter = 'all' | 'open' | 'done';

interface DashboardProps {
  state: AppState;
  onRunCommand: (cmd: string) => void;
  onUpdateSettings: (updater: (prev: CliSettings) => CliSettings) => void;
  onSwitchToCli: () => void;
}

const getFontSizeClass = (size: FontSizeOption): string => {
  switch (size) {
    case 'sm':
      return 'text-xs leading-5';
    case 'lg':
      return 'text-[15px] leading-7';
    case 'md':
    default:
      return 'text-[13px] leading-6';
  }
};

const MODULE_LABELS: Array<{ key: keyof DashboardModules; label: string }> = [
  { key: 'stats', label: 'Core Attributes' },
  { key: 'pomo', label: 'Focus Timer' },
  { key: 'quests', label: 'Quests' },
  { key: 'habits', label: 'Daily Habits' },
  { key: 'study', label: 'Study Subjects' },
  { key: 'vault', label: 'Knowledge Vault' },
  { key: 'shadows', label: 'Shadow Army' },
];

export default function Dashboard({
  state,
  onRunCommand,
  onUpdateSettings,
  onSwitchToCli,
}: DashboardProps) {
  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');
  const [questFilter, setQuestFilter] = useState<QuestFilter>('all');

  // Form states
  const [questTitle, setQuestTitle] = useState('');
  const [questCategory, setQuestCategory] = useState('study');
  const [questXp, setQuestXp] = useState('100');

  const [habitName, setHabitName] = useState('');

  const [subjectName, setSubjectName] = useState('');
  const [subjectXp, setSubjectXp] = useState('25');

  const [noteTag, setNoteTag] = useState('INTEL');
  const [noteContent, setNoteContent] = useState('');
  const [vaultQuery, setVaultQuery] = useState('');

  const [aliasName, setAliasName] = useState('');
  const [aliasTarget, setAliasTarget] = useState('');
  const [confirmResetAll, setConfirmResetAll] = useState(false);

  const { player, settings, pomo } = state;
  const isCompact = settings.density === 'compact';
  const sectionPad = isCompact ? 'py-4' : 'py-6';
  const rowPad = isCompact ? 'py-1.5' : 'py-2.5';

  const isSleepDeprived = player.buffs.includes('Sleep Deprived');
  const displayStats: Array<{ key: keyof typeof player.stats; label: string; value: number; penalized?: boolean }> = [
    { key: 'str', label: 'STR', value: isSleepDeprived ? Math.max(1, player.stats.str - 2) : player.stats.str, penalized: isSleepDeprived },
    { key: 'int', label: 'INT', value: isSleepDeprived ? Math.max(1, player.stats.int - 2) : player.stats.int, penalized: isSleepDeprived },
    { key: 'vit', label: 'VIT', value: player.stats.vit },
    { key: 'agi', label: 'AGI', value: player.stats.agi },
    { key: 'per', label: 'PER', value: player.stats.per },
  ];

  const xpPercent = Math.min(100, Math.round((player.xp / Math.max(1, player.nextLevelXp)) * 100));

  const filteredQuests = state.quests.filter((q) => {
    if (questFilter === 'open') return !q.completed;
    if (questFilter === 'done') return q.completed;
    return true;
  });

  const filteredVault = state.vault
    .map((entry, index) => ({ entry, num: index + 1 }))
    .filter(({ entry }) => {
      const q = vaultQuery.trim().toLowerCase();
      if (!q) return true;
      return entry.tag.toLowerCase().includes(q) || entry.content.toLowerCase().includes(q);
    });

  const handleAddQuest = (e: React.FormEvent) => {
    e.preventDefault();
    if (!questTitle.trim()) return;
    const xp = parseInt(questXp, 10) || 50;
    onRunCommand(`addquest ${questCategory} ${xp} ${questTitle.trim()}`);
    setQuestTitle('');
  };

  const handleAddHabit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!habitName.trim()) return;
    onRunCommand(`addhabit ${habitName.trim()}`);
    setHabitName('');
  };

  const handleAddSubject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectName.trim()) return;
    const xp = parseInt(subjectXp, 10) || 25;
    onRunCommand(`studyxp ${subjectName.trim()} ${xp}`);
    setSubjectName('');
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteContent.trim()) return;
    const tag = noteTag.trim() || 'NOTE';
    onRunCommand(`note ${tag} ${noteContent.trim()}`);
    setNoteContent('');
  };

  const handleAddAlias = (e: React.FormEvent) => {
    e.preventDefault();
    if (!aliasName.trim() || !aliasTarget.trim()) return;
    onRunCommand(`alias ${aliasName.trim()} ${aliasTarget.trim()}`);
    setAliasName('');
    setAliasTarget('');
  };

  const toggleModule = (key: keyof DashboardModules) => {
    onUpdateSettings((prev) => ({
      ...prev,
      dashboardModules: {
        ...prev.dashboardModules,
        [key]: !prev.dashboardModules[key],
      },
    }));
  };

  const enabledOverviewCount = Object.values(settings.dashboardModules).filter(Boolean).length;

  return (
    <div
      className={`min-h-dvh w-full bg-[#0a0a0a] text-[#e5e5e5] font-mono tabular-nums selection:bg-[#e5e5e5] selection:text-[#0a0a0a] ${getFontSizeClass(
        settings.fontSize
      )}`}
    >
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="sticky top-0 z-20 bg-[#0a0a0a] border-b border-[#1f1f1f]">
        <div className="max-w-[1160px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <span className="text-sm font-semibold text-[#ffffff] tracking-tight whitespace-nowrap shrink-0">
            OS
          </span>

          <nav className="flex items-center gap-6 overflow-x-auto" aria-label="Dashboard sections">
            {(
              [
                { id: 'overview', label: 'Overview' },
                { id: 'tasks', label: 'Tasks' },
                { id: 'study', label: 'Study' },
                { id: 'customize', label: 'Customize' },
              ] as Array<{ id: DashboardTab; label: string }>
            ).map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`py-1 whitespace-nowrap shrink-0 border-b transition-colors cursor-pointer ${
                    active
                      ? 'text-[#ffffff] border-[#ffffff]'
                      : 'text-[#8a8a8a] border-transparent hover:text-[#e5e5e5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onSwitchToCli}
            title="Switch to CLI (Alt+D)"
            className="px-3 py-1.5 text-xs text-[#e5e5e5] border border-[#2a2a2a] hover:border-[#e5e5e5] hover:text-[#ffffff] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Switch to CLI
          </button>
        </div>
      </header>

      <main className="max-w-[1160px] mx-auto px-6 pb-12">
        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div>
            {/* Key Metric Strip */}
            <section className={`grid grid-cols-2 lg:grid-cols-4 gap-6 border-b border-[#1f1f1f] ${sectionPad}`}>
              <div className="space-y-1.5">
                <div className="text-xs text-[#8a8a8a]">
                  {settings.userName} · Level {player.level}
                </div>
                <div className="text-lg font-semibold text-[#ffffff]">
                  {player.xp} / {player.nextLevelXp} XP
                </div>
                <div className="w-full h-1 bg-[#1f1f1f]">
                  <div className="h-full bg-[#ffffff]" style={{ width: `${xpPercent}%` }} />
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-[#8a8a8a]">Skill Points</div>
                <div className="text-lg font-semibold text-[#ffffff]">{player.skillPoints} SP</div>
                <div className="text-xs text-[#8a8a8a]">
                  {player.skillPoints > 0 ? 'Ready to allocate' : 'Level up for +5 SP'}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-xs text-[#8a8a8a]">Discipline</div>
                <div className="text-lg font-semibold text-[#ffffff]">{player.disciplineScore}%</div>
                <div className="text-xs text-[#8a8a8a]">
                  {state.quests.filter((q) => !q.completed).length} open quests · {state.habits.length} habits
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs text-[#8a8a8a]">
                  Readiness {player.readiness}% · Fatigue {player.fatigue}/100
                </div>
                <div className="text-sm text-[#e5e5e5]">
                  {player.buffs.length > 0 ? player.buffs.join(', ') : 'Neutral'}
                </div>
                <div className="flex items-center gap-3 pt-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => onRunCommand('sleep 8')}
                    className="text-[#8a8a8a] hover:text-[#ffffff] underline underline-offset-4 decoration-[#333333] hover:decoration-[#ffffff] cursor-pointer"
                  >
                    Log 8h sleep
                  </button>
                  <span className="text-[#333333]">/</span>
                  <button
                    type="button"
                    onClick={() => onRunCommand('workout training 30')}
                    className="text-[#8a8a8a] hover:text-[#ffffff] underline underline-offset-4 decoration-[#333333] hover:decoration-[#ffffff] cursor-pointer"
                  >
                    Log 30m workout
                  </button>
                </div>
              </div>
            </section>

            {enabledOverviewCount === 0 ? (
              <div className="py-16 text-center space-y-3">
                <p className="text-[#8a8a8a]">All overview modules are hidden.</p>
                <button
                  type="button"
                  onClick={() => setActiveTab('customize')}
                  className="px-4 py-2 text-xs text-[#ffffff] border border-[#2a2a2a] hover:border-[#ffffff] cursor-pointer"
                >
                  Open Customize
                </button>
              </div>
            ) : (
              <div className={`grid grid-cols-1 lg:grid-cols-12 gap-8 ${sectionPad}`}>
                {/* Left Column */}
                {(settings.dashboardModules.stats ||
                  settings.dashboardModules.pomo ||
                  settings.dashboardModules.shadows) && (
                  <div className="lg:col-span-5 space-y-8">
                    {settings.dashboardModules.stats && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                          <h2 className="text-sm font-semibold text-[#ffffff]">Core Attributes</h2>
                          <span className="text-xs text-[#8a8a8a]">{player.skillPoints} SP available</span>
                        </div>
                        <div className="divide-y divide-[#171717]">
                          {displayStats.map((stat) => (
                            <div
                              key={stat.key}
                              className={`flex items-center justify-between ${rowPad}`}
                            >
                              <span className="text-[#e5e5e5]">{stat.label}</span>
                              <div className="flex items-center gap-4">
                                <span className="text-[#ffffff] font-semibold">
                                  {stat.value}
                                  {stat.penalized && (
                                    <span className="text-[#8a8a8a] font-normal ml-1">(-2)</span>
                                  )}
                                </span>
                                <button
                                  type="button"
                                  disabled={player.skillPoints <= 0}
                                  onClick={() => onRunCommand(`train ${stat.key}`)}
                                  className="px-2 py-0.5 text-xs border border-[#262626] text-[#e5e5e5] hover:border-[#ffffff] hover:text-[#ffffff] disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                                >
                                  +1
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      </section>
                    )}

                    {settings.dashboardModules.pomo && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                          <h2 className="text-sm font-semibold text-[#ffffff]">Focus Timer</h2>
                          <span className="text-xs text-[#8a8a8a]">
                            {pomo.mode} · {pomo.isActive ? 'running' : 'paused'}
                          </span>
                        </div>
                        <div className="flex items-center justify-between py-2">
                          <div className="text-3xl font-semibold text-[#ffffff] tracking-tight">
                            {formatPomoTime(pomo.timeRemaining)}
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => onRunCommand(pomo.isActive ? 'pomo pause' : 'pomo start')}
                              className="px-3 py-1.5 text-xs border border-[#ffffff] bg-[#ffffff] text-[#0a0a0a] font-semibold hover:bg-[#e5e5e5] cursor-pointer"
                            >
                              {pomo.isActive ? 'Pause' : 'Start'}
                            </button>
                            <button
                              type="button"
                              onClick={() => onRunCommand('pomo reset')}
                              className="px-3 py-1.5 text-xs border border-[#2a2a2a] text-[#e5e5e5] hover:border-[#e5e5e5] cursor-pointer"
                            >
                              Reset
                            </button>
                          </div>
                        </div>
                      </section>
                    )}

                    {settings.dashboardModules.shadows && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                          <h2 className="text-sm font-semibold text-[#ffffff]">Shadow Army</h2>
                          <span className="text-xs text-[#8a8a8a]">{state.shadowArmy.length} summoned</span>
                        </div>
                        {state.shadowArmy.length === 0 ? (
                          <p className="text-xs text-[#8a8a8a]">
                            Reach a 30-day habit streak to extract a shadow.
                          </p>
                        ) : (
                          <div className="divide-y divide-[#171717]">
                            {state.shadowArmy.map((sh) => (
                              <div key={sh.id} className={`flex items-center justify-between ${rowPad}`}>
                                <div>
                                  <div className="text-[#e5e5e5]">{sh.name}</div>
                                  <div className="text-xs text-[#8a8a8a]">
                                    {sh.classType} · Lv.{sh.level}
                                  </div>
                                </div>
                                <span className="text-xs text-[#8a8a8a]">{sh.summonedAt.slice(0, 10)}</span>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                )}

                {/* Right Column */}
                {(settings.dashboardModules.quests ||
                  settings.dashboardModules.habits ||
                  settings.dashboardModules.study ||
                  settings.dashboardModules.vault) && (
                  <div
                    className={`${
                      settings.dashboardModules.stats ||
                      settings.dashboardModules.pomo ||
                      settings.dashboardModules.shadows
                        ? 'lg:col-span-7'
                        : 'lg:col-span-12'
                    } space-y-8`}
                  >
                    {settings.dashboardModules.quests && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                          <h2 className="text-sm font-semibold text-[#ffffff]">Quests</h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab('tasks')}
                            className="text-xs text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                          >
                            Manage all
                          </button>
                        </div>
                        {state.quests.length === 0 ? (
                          <p className="text-xs text-[#8a8a8a]">No quests logged.</p>
                        ) : (
                          <div className="divide-y divide-[#171717]">
                            {state.quests.slice(0, 5).map((q) => (
                              <div
                                key={q.id}
                                className={`flex items-center justify-between gap-4 ${rowPad}`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <button
                                    type="button"
                                    disabled={q.completed}
                                    onClick={() => onRunCommand(`complete ${q.id}`)}
                                    className="text-xs text-[#8a8a8a] hover:text-[#ffffff] disabled:cursor-default shrink-0 cursor-pointer"
                                    aria-label={q.completed ? 'Completed' : `Complete ${q.title}`}
                                  >
                                    {q.completed ? '[x]' : '[ ]'}
                                  </button>
                                  <span
                                    className={`truncate ${
                                      q.completed ? 'line-through text-[#8a8a8a]' : 'text-[#e5e5e5]'
                                    }`}
                                  >
                                    {q.title}
                                  </span>
                                </div>
                                <span className="text-xs text-[#8a8a8a] whitespace-nowrap shrink-0">
                                  {q.category} · +{q.xp} XP
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {settings.dashboardModules.habits && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                          <h2 className="text-sm font-semibold text-[#ffffff]">Daily Habits</h2>
                          <button
                            type="button"
                            onClick={() => onRunCommand('newday')}
                            className="text-xs text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                          >
                            New Day
                          </button>
                        </div>
                        {state.habits.length === 0 ? (
                          <p className="text-xs text-[#8a8a8a]">No active habits.</p>
                        ) : (
                          <div className="divide-y divide-[#171717]">
                            {state.habits.map((h) => (
                              <div
                                key={h.id}
                                className={`flex items-center justify-between gap-4 ${rowPad}`}
                              >
                                <div className="flex items-center gap-3 min-w-0">
                                  <button
                                    type="button"
                                    onClick={() => onRunCommand(`habit ${h.id}`)}
                                    className="text-xs text-[#8a8a8a] hover:text-[#ffffff] shrink-0 cursor-pointer"
                                  >
                                    {h.completedToday ? '[x]' : '[ ]'}
                                  </button>
                                  <span
                                    className={`truncate ${
                                      h.completedToday ? 'text-[#8a8a8a]' : 'text-[#e5e5e5]'
                                    }`}
                                  >
                                    {h.name}
                                  </span>
                                </div>
                                <div className="flex items-center gap-3 shrink-0">
                                  <span className="text-xs text-[#8a8a8a]">{h.streak}d</span>
                                  {h.streak >= 30 && (
                                    <button
                                      type="button"
                                      onClick={() => onRunCommand(`arise ${h.id}`)}
                                      className="px-2 py-0.5 text-xs bg-[#ffffff] text-[#0a0a0a] font-semibold cursor-pointer"
                                    >
                                      Arise
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {settings.dashboardModules.study && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                          <h2 className="text-sm font-semibold text-[#ffffff]">Study Subjects</h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab('study')}
                            className="text-xs text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                          >
                            Open study
                          </button>
                        </div>
                        {state.subjects.length === 0 ? (
                          <p className="text-xs text-[#8a8a8a]">No subjects logged yet.</p>
                        ) : (
                          <div className="divide-y divide-[#171717]">
                            {state.subjects.slice(0, 4).map((s) => (
                              <div
                                key={s.id}
                                className={`flex items-center justify-between gap-4 ${rowPad}`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-[#e5e5e5] truncate">{s.name}</span>
                                    <span className="text-xs text-[#8a8a8a] shrink-0">
                                      Lv.{s.level} · {s.xp}/100 XP
                                    </span>
                                  </div>
                                  <div className="w-full h-0.5 bg-[#1f1f1f] mt-1.5">
                                    <div className="h-full bg-[#e5e5e5]" style={{ width: `${s.xp}%` }} />
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => onRunCommand(`studyxp ${s.name} 25`)}
                                  className="px-2 py-0.5 text-xs border border-[#262626] text-[#e5e5e5] hover:border-[#ffffff] shrink-0 cursor-pointer"
                                >
                                  +25
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}

                    {settings.dashboardModules.vault && (
                      <section className="space-y-3">
                        <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                          <h2 className="text-sm font-semibold text-[#ffffff]">Recent Vault Notes</h2>
                          <button
                            type="button"
                            onClick={() => setActiveTab('study')}
                            className="text-xs text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                          >
                            View vault
                          </button>
                        </div>
                        {state.vault.length === 0 ? (
                          <p className="text-xs text-[#8a8a8a]">Vault is empty.</p>
                        ) : (
                          <div className="divide-y divide-[#171717]">
                            {state.vault.slice(-3).reverse().map((v) => (
                              <div key={v.id} className={`${rowPad} space-y-0.5`}>
                                <div className="text-xs text-[#8a8a8a]">
                                  {v.tag} · {v.timestamp.slice(0, 10)}
                                </div>
                                <div className="text-[#e5e5e5]">{v.content}</div>
                              </div>
                            ))}
                          </div>
                        )}
                      </section>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TASKS TAB */}
        {activeTab === 'tasks' && (
          <div className={`grid grid-cols-1 lg:grid-cols-12 gap-8 ${sectionPad}`}>
            {/* Quests Column */}
            <section className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between border-b border-[#1f1f1f] pb-2">
                <h2 className="text-sm font-semibold text-[#ffffff]">Quests</h2>
                <div className="flex items-center gap-1 text-xs">
                  {(['all', 'open', 'done'] as QuestFilter[]).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setQuestFilter(f)}
                      className={`px-2 py-0.5 capitalize cursor-pointer ${
                        questFilter === f
                          ? 'bg-[#ffffff] text-[#0a0a0a] font-semibold'
                          : 'text-[#8a8a8a] hover:text-[#e5e5e5]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <form onSubmit={handleAddQuest} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="New quest title..."
                  value={questTitle}
                  onChange={(e) => setQuestTitle(e.target.value)}
                  className="sm:col-span-6 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] placeholder-[#666666] outline-none"
                />
                <select
                  value={questCategory}
                  onChange={(e) => setQuestCategory(e.target.value)}
                  className="sm:col-span-2 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-2 py-1.5 text-[#e5e5e5] outline-none"
                >
                  <option value="study">study</option>
                  <option value="fitness">fitness</option>
                  <option value="focus">focus</option>
                  <option value="routine">routine</option>
                  <option value="vault">vault</option>
                </select>
                <input
                  type="number"
                  min={1}
                  value={questXp}
                  onChange={(e) => setQuestXp(e.target.value)}
                  aria-label="XP reward"
                  className="sm:col-span-2 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-2 py-1.5 text-[#ffffff] outline-none"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-1.5 bg-[#ffffff] text-[#0a0a0a] font-semibold hover:bg-[#e5e5e5] cursor-pointer"
                >
                  Add
                </button>
              </form>

              {filteredQuests.length === 0 ? (
                <p className="text-xs text-[#8a8a8a] py-4">No matching quests.</p>
              ) : (
                <div className="divide-y divide-[#171717]">
                  {filteredQuests.map((q) => (
                    <div key={q.id} className={`flex items-center justify-between gap-4 ${rowPad}`}>
                      <div className="flex items-center gap-3 min-w-0">
                        <button
                          type="button"
                          disabled={q.completed}
                          onClick={() => onRunCommand(`complete ${q.id}`)}
                          className="text-xs text-[#8a8a8a] hover:text-[#ffffff] disabled:cursor-default shrink-0 cursor-pointer"
                        >
                          {q.completed ? '[x]' : '[ ]'}
                        </button>
                        <div className="min-w-0">
                          <div
                            className={`truncate ${
                              q.completed ? 'line-through text-[#8a8a8a]' : 'text-[#e5e5e5]'
                            }`}
                          >
                            {q.title}
                          </div>
                          <div className="text-xs text-[#8a8a8a]">
                            {q.id} · {q.category} · +{q.xp} XP
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRunCommand(`rmquest ${q.id}`)}
                        className="text-xs text-[#8a8a8a] hover:text-[#ffffff] shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Habits & Shadows Column */}
            <section className="lg:col-span-5 space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-[#1f1f1f] pb-2">
                  <h2 className="text-sm font-semibold text-[#ffffff]">Daily Habits</h2>
                  <button
                    type="button"
                    onClick={() => onRunCommand('newday')}
                    className="text-xs text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                  >
                    New Day
                  </button>
                </div>

                <form onSubmit={handleAddHabit} className="flex gap-2">
                  <input
                    type="text"
                    placeholder="New daily habit..."
                    value={habitName}
                    onChange={(e) => setHabitName(e.target.value)}
                    className="flex-1 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] placeholder-[#666666] outline-none"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 bg-[#ffffff] text-[#0a0a0a] font-semibold hover:bg-[#e5e5e5] cursor-pointer"
                  >
                    Add
                  </button>
                </form>

                {state.habits.length === 0 ? (
                  <p className="text-xs text-[#8a8a8a]">No habits tracked.</p>
                ) : (
                  <div className="divide-y divide-[#171717]">
                    {state.habits.map((h) => (
                      <div key={h.id} className={`flex items-center justify-between gap-3 ${rowPad}`}>
                        <div className="flex items-center gap-3 min-w-0">
                          <button
                            type="button"
                            onClick={() => onRunCommand(`habit ${h.id}`)}
                            className="text-xs text-[#8a8a8a] hover:text-[#ffffff] shrink-0 cursor-pointer"
                          >
                            {h.completedToday ? '[x]' : '[ ]'}
                          </button>
                          <div className="min-w-0">
                            <div className="text-[#e5e5e5] truncate">{h.name}</div>
                            <div className="text-xs text-[#8a8a8a]">
                              {h.id} · {h.streak}d streak
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {h.streak >= 30 && (
                            <button
                              type="button"
                              onClick={() => onRunCommand(`arise ${h.id}`)}
                              className="px-2 py-0.5 text-xs bg-[#ffffff] text-[#0a0a0a] font-semibold cursor-pointer"
                            >
                              Arise
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onRunCommand(`rmhabit ${h.id}`)}
                            className="text-xs text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-2">
                <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                  <h2 className="text-sm font-semibold text-[#ffffff]">Shadow Army</h2>
                  <span className="text-xs text-[#8a8a8a]">{state.shadowArmy.length}</span>
                </div>
                {state.shadowArmy.length === 0 ? (
                  <p className="text-xs text-[#8a8a8a]">
                    Habits at 30+ streak unlock Arise (+500 XP).
                  </p>
                ) : (
                  <div className="divide-y divide-[#171717]">
                    {state.shadowArmy.map((sh) => (
                      <div key={sh.id} className={`flex items-center justify-between ${rowPad}`}>
                        <span className="text-[#e5e5e5]">{sh.name}</span>
                        <span className="text-xs text-[#8a8a8a]">
                          {sh.classType} · Lv.{sh.level}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* STUDY & VAULT TAB */}
        {activeTab === 'study' && (
          <div className={`grid grid-cols-1 lg:grid-cols-12 gap-8 ${sectionPad}`}>
            <section className="lg:col-span-5 space-y-4">
              <div className="flex items-baseline justify-between border-b border-[#1f1f1f] pb-2">
                <h2 className="text-sm font-semibold text-[#ffffff]">Study Subjects</h2>
                <span className="text-xs text-[#8a8a8a]">+1 INT per level</span>
              </div>

              <form onSubmit={handleAddSubject} className="grid grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="Subject name..."
                  value={subjectName}
                  onChange={(e) => setSubjectName(e.target.value)}
                  className="col-span-7 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] placeholder-[#666666] outline-none"
                />
                <input
                  type="number"
                  min={1}
                  value={subjectXp}
                  onChange={(e) => setSubjectXp(e.target.value)}
                  aria-label="Study XP"
                  className="col-span-2 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-2 py-1.5 text-[#ffffff] outline-none"
                />
                <button
                  type="submit"
                  className="col-span-3 px-2 py-1.5 bg-[#ffffff] text-[#0a0a0a] font-semibold hover:bg-[#e5e5e5] cursor-pointer"
                >
                  Log XP
                </button>
              </form>

              {state.subjects.length === 0 ? (
                <p className="text-xs text-[#8a8a8a] py-2">No subjects registered yet.</p>
              ) : (
                <div className="divide-y divide-[#171717]">
                  {state.subjects.map((sub) => (
                    <div key={sub.id} className={`${rowPad} space-y-2`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[#e5e5e5] truncate">{sub.name}</span>
                        <span className="text-xs text-[#8a8a8a] shrink-0">
                          Lv.{sub.level} · {sub.xp}/100 XP
                        </span>
                      </div>
                      <div className="w-full h-1 bg-[#1f1f1f]">
                        <div className="h-full bg-[#e5e5e5]" style={{ width: `${sub.xp}%` }} />
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => onRunCommand(`studyxp ${sub.name} 25`)}
                          className="px-2 py-0.5 text-xs border border-[#262626] text-[#e5e5e5] hover:border-[#ffffff] cursor-pointer"
                        >
                          +25 XP
                        </button>
                        <button
                          type="button"
                          onClick={() => onRunCommand(`studyxp ${sub.name} 50`)}
                          className="px-2 py-0.5 text-xs border border-[#262626] text-[#e5e5e5] hover:border-[#ffffff] cursor-pointer"
                        >
                          +50 XP
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            <section className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between gap-4 border-b border-[#1f1f1f] pb-2">
                <h2 className="text-sm font-semibold text-[#ffffff]">Knowledge Vault</h2>
                <input
                  type="text"
                  placeholder="Filter notes..."
                  value={vaultQuery}
                  onChange={(e) => setVaultQuery(e.target.value)}
                  className="w-44 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-2.5 py-1 text-xs text-[#ffffff] placeholder-[#666666] outline-none"
                />
              </div>

              <form onSubmit={handleAddNote} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                <input
                  type="text"
                  placeholder="TAG"
                  value={noteTag}
                  onChange={(e) => setNoteTag(e.target.value)}
                  className="sm:col-span-3 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] placeholder-[#666666] outline-none uppercase"
                />
                <input
                  type="text"
                  placeholder="Write note..."
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="sm:col-span-7 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] placeholder-[#666666] outline-none"
                />
                <button
                  type="submit"
                  className="sm:col-span-2 px-3 py-1.5 bg-[#ffffff] text-[#0a0a0a] font-semibold hover:bg-[#e5e5e5] cursor-pointer"
                >
                  Save
                </button>
              </form>

              {filteredVault.length === 0 ? (
                <p className="text-xs text-[#8a8a8a] py-2">
                  {state.vault.length === 0 ? 'No notes saved yet.' : 'No notes match your filter.'}
                </p>
              ) : (
                <div className="divide-y divide-[#171717]">
                  {filteredVault.map(({ entry, num }) => (
                    <div key={entry.id} className={`flex items-start justify-between gap-4 ${rowPad}`}>
                      <div className="space-y-0.5 min-w-0">
                        <div className="text-xs text-[#8a8a8a]">
                          #{num} · {entry.tag} · {entry.timestamp.slice(0, 10)} {entry.timestamp.slice(11, 16)}
                        </div>
                        <div className="text-[#e5e5e5] break-words">{entry.content}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRunCommand(`rmnote ${num}`)}
                        className="text-xs text-[#8a8a8a] hover:text-[#ffffff] shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* CUSTOMIZE TAB */}
        {activeTab === 'customize' && (
          <div className={`grid grid-cols-1 lg:grid-cols-12 gap-10 ${sectionPad}`}>
            {/* Left Settings Column */}
            <div className="lg:col-span-6 space-y-8">
              <section className="space-y-4">
                <h2 className="text-sm font-semibold text-[#ffffff] border-b border-[#1f1f1f] pb-2">
                  Appearance & Identity
                </h2>

                <div className="space-y-1.5">
                  <label htmlFor="cfg-user" className="block text-xs text-[#8a8a8a]">
                    User Name
                  </label>
                  <input
                    id="cfg-user"
                    type="text"
                    value={settings.userName}
                    onChange={(e) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        userName: e.target.value.slice(0, 24) || 'User',
                      }))
                    }
                    className="w-full bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-[#8a8a8a]">Font Size</span>
                  <div className="flex gap-1">
                    {(['sm', 'md', 'lg'] as FontSizeOption[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => onUpdateSettings((prev) => ({ ...prev, fontSize: sz }))}
                        className={`px-3 py-1.5 text-xs border cursor-pointer ${
                          settings.fontSize === sz
                            ? 'bg-[#ffffff] text-[#0a0a0a] border-[#ffffff] font-semibold'
                            : 'border-[#262626] text-[#8a8a8a] hover:text-[#ffffff]'
                        }`}
                      >
                        {sz.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-[#8a8a8a]">Dashboard Density</span>
                  <div className="flex gap-1">
                    {(['compact', 'comfortable'] as DensityOption[]).map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => onUpdateSettings((prev) => ({ ...prev, density: d }))}
                        className={`px-3 py-1.5 text-xs border capitalize cursor-pointer ${
                          settings.density === d
                            ? 'bg-[#ffffff] text-[#0a0a0a] border-[#ffffff] font-semibold'
                            : 'border-[#262626] text-[#8a8a8a] hover:text-[#ffffff]'
                        }`}
                      >
                        {d}
                      </button>
                    ))}
                  </div>
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-[#ffffff] border-b border-[#1f1f1f] pb-2">
                  Overview Modules
                </h2>
                <div className="divide-y divide-[#171717]">
                  {MODULE_LABELS.map(({ key, label }) => {
                    const enabled = settings.dashboardModules[key];
                    return (
                      <div key={key} className="flex items-center justify-between py-2">
                        <span className="text-[#e5e5e5]">{label}</span>
                        <button
                          type="button"
                          onClick={() => toggleModule(key)}
                          className={`px-2.5 py-0.5 text-xs border cursor-pointer ${
                            enabled
                              ? 'bg-[#ffffff] text-[#0a0a0a] border-[#ffffff] font-semibold'
                              : 'border-[#262626] text-[#8a8a8a] hover:text-[#ffffff]'
                          }`}
                        >
                          {enabled ? 'Shown' : 'Hidden'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>

            {/* Right Settings Column */}
            <div className="lg:col-span-6 space-y-8">
              <section className="space-y-4">
                <h2 className="text-sm font-semibold text-[#ffffff] border-b border-[#1f1f1f] pb-2">
                  CLI & Focus Defaults
                </h2>

                <div className="space-y-1.5">
                  <label htmlFor="cfg-prompt" className="block text-xs text-[#8a8a8a]">
                    CLI Prompt Symbol
                  </label>
                  <input
                    id="cfg-prompt"
                    type="text"
                    value={settings.prompt}
                    onChange={(e) =>
                      onUpdateSettings((prev) => ({
                        ...prev,
                        prompt: e.target.value.slice(0, 12) || '>',
                      }))
                    }
                    className="w-full bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] outline-none"
                  />
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs text-[#8a8a8a]">CLI Suggestions</span>
                  <div className="flex gap-1">
                    {(['typing', 'always', 'off'] as SuggestionMode[]).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() => onUpdateSettings((prev) => ({ ...prev, suggestions: mode }))}
                        className={`px-3 py-1.5 text-xs border capitalize cursor-pointer ${
                          settings.suggestions === mode
                            ? 'bg-[#ffffff] text-[#0a0a0a] border-[#ffffff] font-semibold'
                            : 'border-[#262626] text-[#8a8a8a] hover:text-[#ffffff]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-xs text-[#8a8a8a]">CLI Log Timestamps</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings((prev) => ({ ...prev, timestamps: !prev.timestamps }))
                    }
                    className={`px-2.5 py-0.5 text-xs border cursor-pointer ${
                      settings.timestamps
                        ? 'bg-[#ffffff] text-[#0a0a0a] border-[#ffffff] font-semibold'
                        : 'border-[#262626] text-[#8a8a8a] hover:text-[#ffffff]'
                    }`}
                  >
                    {settings.timestamps ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="flex items-center justify-between py-1">
                  <span className="text-xs text-[#8a8a8a]">Show Active Timer in Prompt</span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateSettings((prev) => ({ ...prev, pomoPrompt: !prev.pomoPrompt }))
                    }
                    className={`px-2.5 py-0.5 text-xs border cursor-pointer ${
                      settings.pomoPrompt
                        ? 'bg-[#ffffff] text-[#0a0a0a] border-[#ffffff] font-semibold'
                        : 'border-[#262626] text-[#8a8a8a] hover:text-[#ffffff]'
                    }`}
                  >
                    {settings.pomoPrompt ? 'On' : 'Off'}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-1">
                  <div className="space-y-1">
                    <label htmlFor="cfg-work" className="block text-xs text-[#8a8a8a]">
                      Work Block (min)
                    </label>
                    <input
                      id="cfg-work"
                      type="number"
                      min={1}
                      max={180}
                      value={settings.pomoWork}
                      onChange={(e) => {
                        const mins = parseInt(e.target.value, 10);
                        if (!isNaN(mins) && mins >= 1 && mins <= 180) {
                          onRunCommand(`config pomo_work ${mins}`);
                        }
                      }}
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] outline-none"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="cfg-break" className="block text-xs text-[#8a8a8a]">
                      Break Block (min)
                    </label>
                    <input
                      id="cfg-break"
                      type="number"
                      min={1}
                      max={60}
                      value={settings.pomoBreak}
                      onChange={(e) => {
                        const mins = parseInt(e.target.value, 10);
                        if (!isNaN(mins) && mins >= 1 && mins <= 60) {
                          onRunCommand(`config pomo_break ${mins}`);
                        }
                      }}
                      className="w-full bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-3 py-1.5 text-[#ffffff] outline-none"
                    />
                  </div>
                </div>
              </section>

              <section className="space-y-3">
                <h2 className="text-sm font-semibold text-[#ffffff] border-b border-[#1f1f1f] pb-2">
                  CLI Command Aliases
                </h2>
                <form onSubmit={handleAddAlias} className="grid grid-cols-12 gap-2">
                  <input
                    type="text"
                    placeholder="short"
                    value={aliasName}
                    onChange={(e) => setAliasName(e.target.value)}
                    className="col-span-3 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-2.5 py-1.5 text-[#ffffff] placeholder-[#666666] outline-none"
                  />
                  <input
                    type="text"
                    placeholder="command (e.g. status)"
                    value={aliasTarget}
                    onChange={(e) => setAliasTarget(e.target.value)}
                    className="col-span-6 bg-[#111111] border border-[#262626] focus:border-[#ffffff] px-2.5 py-1.5 text-[#ffffff] placeholder-[#666666] outline-none"
                  />
                  <button
                    type="submit"
                    className="col-span-3 px-2 py-1.5 bg-[#ffffff] text-[#0a0a0a] font-semibold hover:bg-[#e5e5e5] cursor-pointer"
                  >
                    Add
                  </button>
                </form>

                {Object.keys(settings.aliases).length === 0 ? (
                  <p className="text-xs text-[#8a8a8a]">No aliases configured.</p>
                ) : (
                  <div className="divide-y divide-[#171717]">
                    {Object.entries(settings.aliases).map(([k, v]) => (
                      <div key={k} className="flex items-center justify-between py-1.5">
                        <span className="text-[#e5e5e5]">
                          {k} <span className="text-[#8a8a8a]">-&gt;</span> {v}
                        </span>
                        <button
                          type="button"
                          onClick={() => onRunCommand(`unalias ${k}`)}
                          className="text-xs text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="space-y-3 pt-2 border-t border-[#1f1f1f]">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => onRunCommand('config reset')}
                    className="px-3 py-1.5 text-xs border border-[#2a2a2a] text-[#e5e5e5] hover:border-[#ffffff] cursor-pointer"
                  >
                    Reset Settings
                  </button>

                  {!confirmResetAll ? (
                    <button
                      type="button"
                      onClick={() => setConfirmResetAll(true)}
                      className="px-3 py-1.5 text-xs border border-[#2a2a2a] text-[#8a8a8a] hover:text-[#ffffff] hover:border-[#ffffff] cursor-pointer"
                    >
                      Reset All Data
                    </button>
                  ) : (
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          onRunCommand('reset');
                          setConfirmResetAll(false);
                        }}
                        className="px-3 py-1.5 text-xs bg-[#ffffff] text-[#0a0a0a] font-semibold cursor-pointer"
                      >
                        Confirm Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmResetAll(false)}
                        className="px-3 py-1.5 text-xs border border-[#2a2a2a] text-[#8a8a8a] hover:text-[#ffffff] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              </section>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
