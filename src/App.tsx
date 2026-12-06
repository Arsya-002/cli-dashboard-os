import React, { useState, useEffect, useRef, useMemo } from 'react';
import { loadState, saveState } from './initialState';
import { parseAndExecuteCommand, formatPomoTime } from './commandParser';
import { getCommandSuggestions, SuggestionItem } from './commandSuggestions';
import { AppState, CliSettings, FontSizeOption, TerminalLog, TerminalLogType } from './types';
import Dashboard from './Dashboard';

const MAX_VISIBLE_SUGGESTIONS = 7;

const getLineClass = (type: TerminalLogType): string => {
  switch (type) {
    case 'emphasis':
    case 'emerald':
    case 'system':
      return 'text-[#ffffff] font-semibold';
    case 'error':
      return 'text-[#d4d4d4]';
    case 'muted':
    case 'amber':
      return 'text-[#8a8a8a]';
    case 'normal':
    case 'success':
    case 'info':
    default:
      return 'text-[#e5e5e5]';
  }
};

const getFontSizeClass = (size: FontSizeOption): string => {
  switch (size) {
    case 'sm':
      return 'text-xs leading-5';
    case 'lg':
      return 'text-[15px] sm:text-base leading-7';
    case 'md':
    default:
      return 'text-[13px] sm:text-sm leading-6';
  }
};

const formatLogTime = (iso: string): string => {
  const date = new Date(iso);
  if (isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit' });
};

export default function App() {
  const [state, setState] = useState<AppState>(() => loadState());
  const [commandInput, setCommandInput] = useState('');
  const [historyIndex, setHistoryIndex] = useState<number>(-1);
  const [selectedIndex, setSelectedIndex] = useState<number>(0);
  const [dismissed, setDismissed] = useState<boolean>(false);
  const [manualPeek, setManualPeek] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const suggestionsEnabled = state.settings.suggestions !== 'off';
  const isTyping = commandInput.length > 0;
  const shouldShowSuggestions =
    suggestionsEnabled &&
    !dismissed &&
    (state.settings.suggestions === 'always' || isTyping || manualPeek);

  const suggestions = useMemo(() => {
    if (!shouldShowSuggestions) return { items: [], ghostText: '' };
    return getCommandSuggestions(commandInput, state);
  }, [shouldShowSuggestions, commandInput, state]);

  const safeSelectedIndex =
    suggestions.items.length > 0 ? Math.min(selectedIndex, suggestions.items.length - 1) : 0;

  const activeSuggestion = suggestions.items[safeSelectedIndex];

  const liveGhostText = useMemo(() => {
    if (!shouldShowSuggestions || !isTyping) return '';
    if (
      activeSuggestion &&
      activeSuggestion.insertValue.toLowerCase().startsWith(commandInput.toLowerCase())
    ) {
      const suffix = activeSuggestion.insertValue.slice(commandInput.length);
      if (suffix.length > 0) return suffix;
    }
    return suggestions.ghostText;
  }, [shouldShowSuggestions, isTyping, activeSuggestion, commandInput, suggestions.ghostText]);

  const visibleWindow = useMemo(() => {
    const total = suggestions.items.length;
    if (total <= MAX_VISIBLE_SUGGESTIONS) {
      return { start: 0, items: suggestions.items, remainingBelow: 0 };
    }
    const half = Math.floor(MAX_VISIBLE_SUGGESTIONS / 2);
    let start = Math.max(0, safeSelectedIndex - half);
    if (start + MAX_VISIBLE_SUGGESTIONS > total) {
      start = total - MAX_VISIBLE_SUGGESTIONS;
    }
    const slice = suggestions.items.slice(start, start + MAX_VISIBLE_SUGGESTIONS);
    const remainingBelow = total - (start + slice.length);
    return { start, items: slice, remainingBelow };
  }, [suggestions.items, safeSelectedIndex]);

  useEffect(() => {
    saveState(state);
  }, [state]);

  useEffect(() => {
    if (state.interfaceMode === 'cli') {
      bottomRef.current?.scrollIntoView({ behavior: 'auto' });
    }
  }, [state.terminalLogs, commandInput, shouldShowSuggestions, state.interfaceMode]);

  useEffect(() => {
    if (state.interfaceMode === 'cli') {
      inputRef.current?.focus();
    }
  }, [state.interfaceMode]);

  // Global Alt+D shortcut to toggle between CLI and Dashboard
  useEffect(() => {
    const handleGlobalKey = (e: KeyboardEvent) => {
      if (e.altKey && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        setState((prev) => ({
          ...prev,
          interfaceMode: prev.interfaceMode === 'cli' ? 'dashboard' : 'cli',
        }));
      }
    };
    window.addEventListener('keydown', handleGlobalKey);
    return () => window.removeEventListener('keydown', handleGlobalKey);
  }, []);

  // Shared Pomodoro timer interval across both CLI and Dashboard modes
  useEffect(() => {
    if (!state.pomo.isActive) return;

    const interval = window.setInterval(() => {
      setState((prev) => {
        if (!prev.pomo.isActive) return prev;

        if (prev.pomo.timeRemaining <= 1) {
          const nextMode = prev.pomo.mode === 'work' ? 'break' : 'work';
          const nextDuration =
            nextMode === 'work' ? prev.settings.pomoWork * 60 : prev.settings.pomoBreak * 60;
          const finishLog: TerminalLog = {
            id: `L_POMO_${Date.now()}`,
            text:
              nextMode === 'break'
                ? `pomo: work finished, ${formatPomoTime(nextDuration)} break ready (run 'pomo start')`
                : `pomo: break finished, ${formatPomoTime(nextDuration)} work ready (run 'pomo start')`,
            timestamp: new Date().toISOString(),
            type: 'emphasis',
          };

          return {
            ...prev,
            pomo: {
              isActive: false,
              mode: nextMode,
              timeRemaining: nextDuration,
            },
            terminalLogs: [...prev.terminalLogs, finishLog],
          };
        }

        return {
          ...prev,
          pomo: {
            ...prev.pomo,
            timeRemaining: prev.pomo.timeRemaining - 1,
          },
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [state.pomo.isActive]);

  const runCommand = (cmd: string) => {
    setState((prev) => parseAndExecuteCommand(cmd, prev));
  };

  const updateSettings = (updater: (prev: CliSettings) => CliSettings) => {
    setState((prev) => ({
      ...prev,
      settings: updater(prev.settings),
    }));
  };

  const switchMode = (mode: 'cli' | 'dashboard') => {
    setState((prev) => ({
      ...prev,
      interfaceMode: mode,
    }));
  };

  const applySuggestion = (item: SuggestionItem) => {
    setCommandInput(item.insertValue);
    setSelectedIndex(0);
    setHistoryIndex(-1);
    setDismissed(false);
    setManualPeek(false);
    inputRef.current?.focus();
  };

  const handleInputChange = (value: string) => {
    setCommandInput(value);
    setSelectedIndex(0);
    setHistoryIndex(-1);
    setDismissed(false);
    if (value.length === 0) {
      setManualPeek(false);
    }
  };

  const handleCommandSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = commandInput.trim();
    if (!trimmed) return;

    runCommand(trimmed);
    setHistoryIndex(-1);
    setSelectedIndex(0);
    setDismissed(false);
    setManualPeek(false);
    setCommandInput('');
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'l') {
      e.preventDefault();
      setState((prev) => ({ ...prev, terminalLogs: [] }));
      return;
    }

    if (e.ctrlKey && e.key.toLowerCase() === 'u') {
      e.preventDefault();
      setCommandInput('');
      setSelectedIndex(0);
      setHistoryIndex(-1);
      setManualPeek(false);
      return;
    }

    if (e.key === 'Escape') {
      e.preventDefault();
      setDismissed(true);
      setManualPeek(false);
      return;
    }

    if (e.key === 'ArrowRight') {
      const inputEl = inputRef.current;
      const atEnd =
        inputEl &&
        inputEl.selectionStart === commandInput.length &&
        inputEl.selectionEnd === commandInput.length;
      if (
        atEnd &&
        activeSuggestion &&
        activeSuggestion.insertValue.toLowerCase().startsWith(commandInput.toLowerCase()) &&
        activeSuggestion.insertValue.length > commandInput.length
      ) {
        e.preventDefault();
        applySuggestion(activeSuggestion);
        return;
      }
    }

    if (e.key === 'Tab') {
      e.preventDefault();
      if (!suggestionsEnabled) return;

      if (!shouldShowSuggestions) {
        setDismissed(false);
        setManualPeek(true);
        return;
      }

      if (suggestions.items.length === 0) return;

      const current = suggestions.items[safeSelectedIndex];
      if (
        current &&
        current.insertValue.toLowerCase() === commandInput.toLowerCase() &&
        suggestions.items.length > 1
      ) {
        const nextIdx = (safeSelectedIndex + 1) % suggestions.items.length;
        setSelectedIndex(nextIdx);
        setCommandInput(suggestions.items[nextIdx].insertValue);
      } else if (current) {
        applySuggestion(current);
      }
      return;
    }

    if (e.key === 'ArrowUp') {
      e.preventDefault();
      const history = state.commandHistory;
      if (historyIndex >= 0 || (!isTyping && !manualPeek && history.length > 0)) {
        if (history.length === 0) return;
        const nextHistory = Math.min(historyIndex + 1, history.length - 1);
        setHistoryIndex(nextHistory);
        setCommandInput(history[nextHistory]);
        setSelectedIndex(0);
        setDismissed(true);
        return;
      }
      if (shouldShowSuggestions && suggestions.items.length > 0) {
        setSelectedIndex(
          (safeSelectedIndex - 1 + suggestions.items.length) % suggestions.items.length
        );
      }
      return;
    }

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const history = state.commandHistory;
      if (historyIndex >= 0) {
        const nextHistory = historyIndex - 1;
        setHistoryIndex(nextHistory);
        setCommandInput(nextHistory === -1 ? '' : history[nextHistory]);
        setSelectedIndex(0);
        if (nextHistory === -1) setDismissed(false);
        return;
      }
      if (shouldShowSuggestions && suggestions.items.length > 0) {
        setSelectedIndex((safeSelectedIndex + 1) % suggestions.items.length);
      }
    }
  };

  const handleViewportClick = () => {
    const selection = window.getSelection()?.toString();
    if (!selection) {
      inputRef.current?.focus();
    }
  };

  if (state.interfaceMode === 'dashboard') {
    return (
      <Dashboard
        state={state}
        onRunCommand={runCommand}
        onUpdateSettings={updateSettings}
        onSwitchToCli={() => switchMode('cli')}
      />
    );
  }

  const showPomoInPrompt = state.pomo.isActive && state.settings.pomoPrompt;

  return (
    <main
      onClick={handleViewportClick}
      className={`relative h-dvh w-screen overflow-y-auto bg-[#0a0a0a] text-[#e5e5e5] font-mono tabular-nums selection:bg-[#e5e5e5] selection:text-[#0a0a0a] cursor-text ${getFontSizeClass(
        state.settings.fontSize
      )}`}
    >
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          switchMode('dashboard');
        }}
        title="Switch to Dashboard (Alt+D)"
        className="fixed top-3.5 right-5 z-10 text-xs text-[#666666] hover:text-[#ffffff] transition-colors select-none cursor-pointer"
      >
        dashboard
      </button>

      <div className="min-h-full w-full px-5 py-4 sm:px-6 sm:py-5 pr-24">
        <div role="log" aria-live="polite" className="space-y-0.5">
          {state.terminalLogs.map((log) => (
            <div
              key={log.id}
              className={`whitespace-pre-wrap break-words ${getLineClass(log.type)}`}
            >
              {state.settings.timestamps && (
                <span className="text-[#666666] mr-2 select-none">
                  {formatLogTime(log.timestamp)}
                </span>
              )}
              <span>{log.text}</span>
            </div>
          ))}
        </div>

        <form onSubmit={handleCommandSubmit} className="flex items-center gap-2 mt-1">
          {showPomoInPrompt && (
            <span className="text-[#8a8a8a] select-none shrink-0">
              [{formatPomoTime(state.pomo.timeRemaining)}]
            </span>
          )}
          <span className="text-[#ffffff] font-semibold select-none shrink-0" aria-hidden="true">
            {state.settings.prompt}
          </span>
          <div className="relative flex-1 min-w-0">
            {liveGhostText && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 whitespace-pre overflow-hidden text-[#666666]"
              >
                <span className="invisible">{commandInput}</span>
                <span>{liveGhostText}</span>
              </div>
            )}
            <input
              ref={inputRef}
              type="text"
              value={commandInput}
              onChange={(e) => handleInputChange(e.target.value)}
              onKeyDown={handleKeyDown}
              autoFocus
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-label="CLI command input"
              className="relative w-full bg-transparent text-[#ffffff] caret-[#ffffff] outline-none"
            />
          </div>
        </form>

        {shouldShowSuggestions && visibleWindow.items.length > 0 && (
          <div
            role="listbox"
            aria-label="Command suggestions"
            className="mt-1 pl-4 max-w-2xl select-none"
          >
            {visibleWindow.items.map((item, idx) => {
              const absoluteIdx = visibleWindow.start + idx;
              const isSelected = absoluteIdx === safeSelectedIndex;
              return (
                <div
                  key={`${item.label}-${absoluteIdx}`}
                  role="option"
                  aria-selected={isSelected}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    applySuggestion(item);
                  }}
                  onMouseEnter={() => setSelectedIndex(absoluteIdx)}
                  className={`flex items-baseline justify-between gap-4 px-1.5 py-0.5 cursor-pointer ${
                    isSelected
                      ? 'bg-[#1a1a1a] text-[#ffffff]'
                      : 'text-[#8a8a8a] hover:text-[#e5e5e5]'
                  }`}
                >
                  <span className="truncate">{item.label}</span>
                  <span
                    className={`truncate text-xs shrink-0 ${
                      isSelected ? 'text-[#a3a3a3]' : 'text-[#666666]'
                    }`}
                  >
                    {item.hint}
                  </span>
                </div>
              );
            })}
            {visibleWindow.remainingBelow > 0 && (
              <div className="px-1.5 text-xs text-[#666666]">
                ... {visibleWindow.remainingBelow} more
              </div>
            )}
          </div>
        )}

        <div ref={bottomRef} />
      </div>
    </main>
  );
}
