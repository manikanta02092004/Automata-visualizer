import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { useEffect, useState } from "react";
import MovingDot from "./components/MovingDot";
import StateNode from "./components/StateNode";
import TransitionEdge from "./components/TransitionEdge";
import { getNodeRadius, getTransitionGeometry } from "./utils/edgeUtils";
import { useAutomataStore, type Mode } from "./store/useAutomataStore";
import type { AutomataState, Transition } from "./core/types";
import {
  formatAutomataInput,
  parseDfaInput,
  parseNfaInput,
} from "./core/automataInput";

function withCircleLayout(states: AutomataState[], radius: number) {
  if (states.length === 0) return [];
  const angleStep = (Math.PI * 2) / states.length;
  return states.map((state, index) => {
    const angle = angleStep * index;
    return {
      ...state,
      position: [Math.cos(angle) * radius, Math.sin(angle) * radius, 0] as [
        number,
        number,
        number
      ],
    };
  });
}

type EditorFields = {
  statesText: string;
  alphabetText: string;
  startText: string;
  acceptText: string;
  transitionsText: string;
};

type RenderTransitionGroup = {
  from: string;
  to: string;
  symbols: string[];
  transitions: Transition[];
};

const modeMeta: Record<
  Mode,
  { title: string; subtitle: string; accent: string; shortAction: string }
> = {
  dfa: {
    title: "DFA Simulator",
    subtitle: "Trace one active state through a deterministic machine.",
    accent: "var(--accent-cyan)",
    shortAction: "Simulate",
  },
  nfa: {
    title: "NFA Simulator",
    subtitle: "Watch branching behavior with multiple active states in flight.",
    accent: "var(--accent-emerald)",
    shortAction: "Simulate",
  },
  convert: {
    title: "NFA to DFA",
    subtitle: "Animate subset construction and see new DFA states emerge.",
    accent: "var(--accent-amber)",
    shortAction: "Convert",
  },
  minimize: {
    title: "DFA Minimization",
    subtitle: "Refine partitions step by step until the minimized DFA appears.",
    accent: "var(--accent-coral)",
    shortAction: "Minimize",
  },
  regex: {
    title: "DFA to Regex",
    subtitle: "Eliminate states one by one until only the final expression remains.",
    accent: "var(--accent-violet)",
    shortAction: "Convert",
  },
};

function Card({
  title,
  eyebrow,
  children,
}: {
  title: string;
  eyebrow?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-[24px] border border-[var(--border-soft)] bg-[var(--panel-strong)] p-4 shadow-[0_18px_60px_rgba(0,0,0,0.28)] backdrop-blur">
      {eyebrow && (
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.28em] text-[var(--text-muted)]">
          {eyebrow}
        </div>
      )}
      <h2 className="text-[15px] font-semibold tracking-[0.02em] text-[var(--text-main)]">
        {title}
      </h2>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function StatChip({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
        {label}
      </div>
      <div className="mt-1 text-sm font-semibold text-[var(--text-main)]">
        {value}
      </div>
    </div>
  );
}

function ActionButton({
  children,
  onClick,
  variant = "secondary",
  disabled = false,
}: {
  children: React.ReactNode;
  onClick?: () => void;
  variant?: "primary" | "secondary" | "ghost";
  disabled?: boolean;
}) {
  const classes =
    variant === "primary"
      ? "bg-[var(--accent-cyan)] text-slate-950 shadow-[0_10px_30px_rgba(49,196,255,0.28)]"
      : variant === "secondary"
      ? "bg-[var(--panel-soft)] text-[var(--text-main)] border border-[var(--border-soft)]"
      : "bg-transparent text-[var(--text-muted)] border border-transparent";

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`rounded-2xl px-3 py-2 text-sm font-semibold transition hover:-translate-y-[1px] hover:border-[var(--border-strong)] disabled:translate-y-0 disabled:opacity-45 ${classes}`}
    >
      {children}
    </button>
  );
}

function App() {
  const {
    mode,
    setMode,
    input,
    setInput,
    speed,
    setSpeed,
    isRunning,
    progress,
    result,
    currentStateId,
    currentNfaStates,
    currentStepIndex,
    currentNfaStepIndex,
    dfa,
    nfa,
    dfaSimulation,
    nfaSimulation,
    conversion,
    conversionStepIndex,
    conversionStarted,
    conversionPlaying,
    minimization,
    minimizationStepIndex,
    minimizationStarted,
    minimizationPlaying,
    regexConversion,
    regexStepIndex,
    regexStarted,
    regexPlaying,
    editorError,
    startSimulation,
    pause,
    resume,
    reset,
    stepOnce,
    tick,
    setConversionStepIndex,
    setMinimizationStepIndex,
    setRegexStepIndex,
    startConversion,
    advanceConversion,
    stopConversion,
    startMinimization,
    advanceMinimization,
    stopMinimization,
    startRegexConversion,
    advanceRegexConversion,
    stopRegexConversion,
    updateStatePosition,
    setEditorError,
    applyDfa,
    applyNfa,
  } = useAutomataStore();

  const [editor, setEditor] = useState<EditorFields>(() =>
    formatAutomataInput(dfa)
  );
  const [isDraggingNode, setIsDraggingNode] = useState(false);
  const [isHoveringNode, setIsHoveringNode] = useState(false);

  useEffect(() => {
    if (!isRunning) return;
    let frame = 0;
    let last = performance.now();

    const loop = (now: number) => {
      const delta = (now - last) / 1000;
      last = now;
      tick(delta);
      frame = requestAnimationFrame(loop);
    };

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, [isRunning, tick]);

  useEffect(() => {
    if (!conversionPlaying) return;
    const delay = Math.max(250, 900 / Math.max(0.5, speed));
    const timer = window.setTimeout(() => {
      advanceConversion();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [conversionPlaying, conversionStepIndex, speed, advanceConversion]);

  useEffect(() => {
    if (!minimizationPlaying) return;
    const delay = Math.max(250, 950 / Math.max(0.5, speed));
    const timer = window.setTimeout(() => {
      advanceMinimization();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [minimizationPlaying, minimizationStepIndex, speed, advanceMinimization]);

  useEffect(() => {
    if (!regexPlaying) return;
    const delay = Math.max(250, 950 / Math.max(0.5, speed));
    const timer = window.setTimeout(() => {
      advanceRegexConversion();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [regexPlaying, regexStepIndex, speed, advanceRegexConversion]);

  useEffect(() => {
    const sourceAutomaton =
      mode === "dfa" || mode === "minimize" || mode === "regex" ? dfa : nfa;
    setEditor(formatAutomataInput(sourceAutomaton));
    setEditorError(null);
  }, [mode, dfa, nfa, setEditorError]);

  const currentTransition = dfaSimulation?.steps[currentStepIndex] ?? null;
  const currentNfaStep = nfaSimulation?.steps[currentNfaStepIndex] ?? null;
  const currentSymbol =
    mode === "dfa"
      ? currentTransition?.symbol ?? null
      : mode === "nfa"
      ? currentNfaStep?.symbol ?? null
      : null;

  const activeTransitions = (() => {
    if (mode === "dfa" && currentTransition) {
      return [currentTransition as Transition];
    }
    if (mode === "nfa" && currentNfaStep) {
      return currentNfaStep.transitions;
    }
    return [];
  })();

  const conversionView = (() => {
    const steps = conversion.steps.slice(0, conversionStepIndex + 1);
    const visibleStateIds = new Set<string>([conversion.dfa.start]);
    const visibleTransitions: Transition[] = [];
    for (const step of steps) {
      visibleStateIds.add(step.currentDfaState);
      for (const id of step.newStates) visibleStateIds.add(id);
      visibleTransitions.push(...step.transitionsAdded);
    }
    return {
      states: withCircleLayout(
        conversion.dfa.states.filter((state) => visibleStateIds.has(state.id)),
        3.25
      ),
      transitions: visibleTransitions,
    };
  })();

  const minimizedView = {
    states: withCircleLayout(minimization.minimized.states, 3.05),
    transitions: minimization.minimized.transitions,
  };

  const regexView = (() => {
    const step = regexConversion.steps[regexStepIndex];
    return step
      ? { states: step.states, transitions: step.transitions }
      : { states: dfa.states, transitions: dfa.transitions };
  })();

  const view = (() => {
    if (mode === "dfa") return { states: dfa.states, transitions: dfa.transitions };
    if (mode === "nfa") return { states: nfa.states, transitions: nfa.transitions };
    if (mode === "convert") {
      return conversionStarted
        ? conversionView
        : { states: nfa.states, transitions: nfa.transitions };
    }
    if (mode === "regex") {
      return regexStarted ? regexView : { states: dfa.states, transitions: dfa.transitions };
    }
    if (!minimizationStarted) {
      return { states: dfa.states, transitions: dfa.transitions };
    }
    return minimizationStepIndex >= minimization.steps.length - 1
      ? minimizedView
      : { states: dfa.states, transitions: dfa.transitions };
  })();

  const groupedTransitions = (() => {
    const groups = new Map<string, RenderTransitionGroup>();
    for (const transition of view.transitions) {
      const key = `${transition.from}::${transition.to}`;
      const existing = groups.get(key);
      if (existing) {
        existing.transitions.push(transition);
        if (!existing.symbols.includes(transition.symbol)) {
          existing.symbols.push(transition.symbol);
        }
      } else {
        groups.set(key, {
          from: transition.from,
          to: transition.to,
          symbols: [transition.symbol],
          transitions: [transition],
        });
      }
    }
    return Array.from(groups.values()).sort((a, b) =>
      `${a.from}${a.to}`.localeCompare(`${b.from}${b.to}`)
    );
  })();

  const positionMap = (() => {
    const map = new Map<string, [number, number, number]>();
    for (const state of view.states) {
      map.set(state.id, state.position);
    }
    return map;
  })();

  const getPosition = (id: string) =>
    positionMap.get(id) ?? ([0, 0, 0] as [number, number, number]);

  const getStateMeta = (id: string) => view.states.find((state) => state.id === id);

  const currentMachine =
    mode === "dfa" || mode === "minimize" || mode === "regex" ? dfa : nfa;
  const currentModeMeta = modeMeta[mode];
  const totalStates = currentMachine.states.length;
  const totalTransitions = currentMachine.transitions.length;
  const alphabetLabel = currentMachine.alphabet.length
    ? currentMachine.alphabet.map((item) => item || "eps").join(", ")
    : "-";
  const activeStateLabel =
    mode === "dfa"
      ? currentStateId || dfa.start
      : currentNfaStates.length > 0
      ? currentNfaStates.join(", ")
      : "-";

  const currentWorkflowSummary =
    mode === "convert" && conversionStarted
      ? conversion.steps[conversionStepIndex]?.currentDfaState ?? "Waiting"
      : mode === "minimize" && minimizationStarted
      ? minimization.steps[minimizationStepIndex]?.partitions
          .map((partition) => `{${partition.join(",")}}`)
          .join(" | ")
      : mode === "regex" && regexStarted
      ? regexConversion.steps[regexStepIndex]?.currentRegex ?? "Building..."
      : "Ready";
  const workflowProgress =
    mode === "convert"
      ? conversionStarted
        ? `${conversionStepIndex + 1}/${Math.max(conversion.steps.length, 1)}`
        : "0/0"
      : mode === "minimize"
      ? minimizationStarted
        ? `${minimizationStepIndex + 1}/${Math.max(minimization.steps.length, 1)}`
        : "0/0"
      : mode === "regex"
      ? regexStarted
        ? `${regexStepIndex + 1}/${Math.max(regexConversion.steps.length, 1)}`
        : "0/0"
      : isRunning
      ? "running"
      : "idle";

  const editorTitle =
    mode === "dfa" || mode === "minimize" || mode === "regex"
      ? "DFA Definition"
      : "NFA Definition";

  const applyEditor = () => {
    try {
      if (mode === "dfa" || mode === "minimize" || mode === "regex") {
        applyDfa(parseDfaInput(editor));
      } else {
        applyNfa(parseNfaInput(editor));
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Could not parse automaton.";
      setEditorError(message);
    }
  };

  const resetEditorToCurrent = () => {
    const sourceAutomaton =
      mode === "dfa" || mode === "minimize" || mode === "regex" ? dfa : nfa;
    setEditor(formatAutomataInput(sourceAutomaton));
    setEditorError(null);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-main)] text-[var(--text-main)]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute left-[-8rem] top-[-10rem] h-[26rem] w-[26rem] rounded-full bg-[radial-gradient(circle,_rgba(49,196,255,0.2),_transparent_70%)]" />
        <div className="absolute bottom-[-12rem] right-[-8rem] h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,_rgba(82,230,164,0.16),_transparent_72%)]" />
      </div>

      <div className="relative mx-auto flex min-h-screen max-w-[1680px] flex-col px-4 py-4 lg:px-6 lg:py-5">
        <header className="mb-4 grid gap-4 rounded-[28px] border border-[var(--border-soft)] bg-[linear-gradient(135deg,rgba(16,24,38,0.92),rgba(9,14,26,0.82))] px-5 py-5 shadow-[0_26px_70px_rgba(0,0,0,0.34)] backdrop-blur lg:grid-cols-[minmax(0,1fr)_320px]">
          <div>
            <div className="text-[11px] font-semibold uppercase tracking-[0.32em] text-[var(--text-dim)]">
              Interactive Theory Lab
            </div>
            <h1 className="mt-2 text-3xl font-semibold tracking-[-0.03em] text-white">
              Automata Visualizer
            </h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--text-muted)]">
              Build automata, run simulations, and walk through transformations with a
              scene that stays focused on the algorithm you are exploring.
            </p>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-[24px] border border-[var(--border-soft)] bg-[var(--panel-soft)] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--text-dim)]">
                Current Mode
              </div>
              <div className="mt-3 flex items-center gap-3">
                <span
                  className="inline-flex h-3 w-3 rounded-full"
                  style={{ backgroundColor: currentModeMeta.accent }}
                />
                <div>
                  <div className="text-sm font-semibold text-white">
                    {currentModeMeta.title}
                  </div>
                  <div className="mt-1 text-xs text-[var(--text-muted)]">
                    {currentModeMeta.shortAction} workflow ready
                  </div>
                </div>
              </div>
            </div>
            <div className="rounded-[24px] border border-[var(--border-soft)] bg-[var(--panel-soft)] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-[0.26em] text-[var(--text-dim)]">
                Live Status
              </div>
              <div className="mt-3 text-sm font-semibold text-white">
                {result
                  ? result === "accepted"
                    ? "Accepted"
                    : "Rejected"
                  : isRunning
                  ? "Simulation running"
                  : "Ready for input"}
              </div>
              <div className="mt-1 text-xs text-[var(--text-muted)]">
                Active states: {activeStateLabel}
              </div>
            </div>
          </div>
        </header>

        <div className="grid flex-1 gap-4 xl:grid-cols-[480px_minmax(0,1fr)]">
          <aside className="max-h-[calc(100vh-10.5rem)] space-y-4 overflow-y-auto pr-1">
            <Card title="Mode Selection" eyebrow="Workflow">
              <p className="text-sm leading-6 text-[var(--text-muted)]">
                {currentModeMeta.subtitle}
              </p>
              <div className="grid grid-cols-2 gap-2 xl:grid-cols-3">
                {(Object.keys(modeMeta) as Mode[]).map((entry) => {
                  const active = entry === mode;
                  return (
                    <button
                      key={entry}
                      onClick={() => setMode(entry)}
                      className={`rounded-[22px] border px-3 py-3 text-left transition ${
                        active
                          ? "border-transparent bg-[var(--panel-selected)] text-white shadow-[0_12px_30px_rgba(49,196,255,0.15)]"
                          : "border-[var(--border-soft)] bg-[var(--panel-soft)] text-[var(--text-muted)] hover:border-[var(--border-strong)] hover:text-white"
                      }`}
                    >
                      <div className="text-[11px] font-semibold uppercase tracking-[0.18em]">
                        {entry}
                      </div>
                      <div className="mt-1 text-sm font-semibold">
                        {modeMeta[entry].shortAction}
                      </div>
                    </button>
                  );
                })}
              </div>
              <div className="grid grid-cols-3 gap-2">
                <StatChip label="States" value={totalStates} />
                <StatChip label="Edges" value={totalTransitions} />
                <StatChip label="Speed" value={`${speed.toFixed(1)}x`} />
              </div>
            </Card>

            <Card title={editorTitle} eyebrow="Definition">
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                  States
                </label>
                <input
                  value={editor.statesText}
                  onChange={(e) =>
                    setEditor((prev) => ({ ...prev, statesText: e.target.value }))
                  }
                  placeholder="q0, q1, q2"
                  className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--input-bg)] px-3 py-2 text-sm text-white outline-none transition focus:border-[var(--border-strong)]"
                />
              </div>
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                  Alphabet
                </label>
                <input
                  value={editor.alphabetText}
                  onChange={(e) =>
                    setEditor((prev) => ({ ...prev, alphabetText: e.target.value }))
                  }
                  placeholder="a, b"
                  className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--input-bg)] px-3 py-2 text-sm text-white outline-none transition focus:border-[var(--border-strong)]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                    Start
                  </label>
                  <input
                    value={editor.startText}
                    onChange={(e) =>
                      setEditor((prev) => ({ ...prev, startText: e.target.value }))
                    }
                    placeholder="q0"
                    className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--input-bg)] px-3 py-2 text-sm text-white outline-none transition focus:border-[var(--border-strong)]"
                  />
                </div>
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                    Accept
                  </label>
                  <input
                    value={editor.acceptText}
                    onChange={(e) =>
                      setEditor((prev) => ({ ...prev, acceptText: e.target.value }))
                    }
                    placeholder="q1, q2"
                    className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--input-bg)] px-3 py-2 text-sm text-white outline-none transition focus:border-[var(--border-strong)]"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <label className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                  Transitions
                </label>
                <textarea
                  value={editor.transitionsText}
                  onChange={(e) =>
                    setEditor((prev) => ({
                      ...prev,
                      transitionsText: e.target.value,
                    }))
                  }
                  placeholder={"q0, a, q1\nq1, b, q2\nq2, a, q0"}
                  className="min-h-32 w-full rounded-[22px] border border-[var(--border-soft)] bg-[var(--input-bg)] px-3 py-3 font-mono text-sm text-white outline-none transition focus:border-[var(--border-strong)]"
                />
                <p className="text-[11px] leading-5 text-[var(--text-dim)]">
                  One transition per line: `from, symbol, to`. Use `eps` for epsilon in
                  NFAs. In DFAs, missing alphabet transitions are completed through an
                  auto-generated dead state.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <ActionButton variant="primary" onClick={applyEditor}>
                  Apply Automaton
                </ActionButton>
                <ActionButton variant="secondary" onClick={resetEditorToCurrent}>
                  Reset Form
                </ActionButton>
              </div>
              {editorError && (
                <div className="rounded-[20px] border border-[rgba(255,106,122,0.28)] bg-[rgba(255,106,122,0.14)] px-3 py-3 text-sm text-[var(--accent-coral)]">
                  {editorError}
                </div>
              )}
            </Card>

            {(mode === "dfa" || mode === "nfa") && (
              <Card title="Simulation Controls" eyebrow="Simulation">
                <div className="space-y-2">
                  <label className="block text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                    Input String
                  </label>
                  <input
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--input-bg)] px-3 py-2 text-sm text-white outline-none transition focus:border-[var(--border-strong)]"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <ActionButton variant="primary" onClick={startSimulation}>
                    Run
                  </ActionButton>
                  <ActionButton
                    variant="secondary"
                    onClick={isRunning ? pause : resume}
                    disabled={
                      !isRunning &&
                      !(
                        (mode === "dfa" && dfaSimulation?.steps.length) ||
                        (mode === "nfa" && nfaSimulation?.steps.length)
                      )
                    }
                  >
                    {isRunning ? "Pause" : "Resume"}
                  </ActionButton>
                  <ActionButton variant="secondary" onClick={stepOnce}>
                    Next Step
                  </ActionButton>
                  <ActionButton variant="ghost" onClick={reset}>
                    Reset
                  </ActionButton>
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                    <span>Playback Speed</span>
                    <span>{speed.toFixed(1)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={3}
                    step={0.1}
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    className="control-slider w-full"
                  />
                </div>
                <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3">
                  <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                    Current Symbol
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {input.length > 0 ? (
                      input.split("").map((ch, index) => {
                        const activeIndex =
                          mode === "dfa" ? currentStepIndex : currentNfaStepIndex;
                        const isActive = index === activeIndex && currentSymbol;
                        return (
                          <span
                            key={`${ch}-${index}`}
                            className={`rounded-2xl border px-3 py-2 text-sm font-semibold ${
                              isActive
                                ? "border-transparent bg-[var(--accent-amber)] text-slate-950 shadow-[0_10px_26px_rgba(255,192,72,0.2)]"
                                : "border-[var(--border-soft)] bg-[rgba(255,255,255,0.04)] text-[var(--text-muted)]"
                            }`}
                          >
                            {ch}
                            {isActive ? "  ↑" : ""}
                          </span>
                        );
                      })
                    ) : (
                      <span className="text-sm text-[var(--text-muted)]">No input provided</span>
                    )}
                  </div>
                </div>
              </Card>
            )}

            {(mode === "convert" || mode === "minimize" || mode === "regex") && (
              <Card title="Transformations" eyebrow="Workflow">
                {mode === "convert" && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        variant="primary"
                        onClick={conversionPlaying ? stopConversion : startConversion}
                      >
                        {conversionPlaying ? "Pause Convert" : "Convert"}
                      </ActionButton>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                        <span>Subset Construction</span>
                        <span>{conversionStepIndex + 1}/{Math.max(conversion.steps.length, 1)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, conversion.steps.length - 1)}
                        step={1}
                        value={conversionStepIndex}
                        onChange={(e) => setConversionStepIndex(Number(e.target.value))}
                        className="control-slider w-full"
                        disabled={!conversionStarted || conversion.steps.length === 0}
                      />
                    </div>
                    {!conversionStarted ? (
                      <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3 text-sm text-[var(--text-muted)]">
                        The current NFA is shown in the scene. Press `Convert` to animate subset
                        construction from the active machine definition.
                      </div>
                    ) : (
                      <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                          Current DFA State
                        </div>
                        <div className="mt-2 text-sm font-semibold text-white">
                          {conversion.steps[conversionStepIndex]?.currentDfaState ?? "Waiting"}
                        </div>
                        <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                          New States
                        </div>
                        <div className="mt-2 text-sm text-[var(--text-muted)]">
                          {conversion.steps[conversionStepIndex]?.newStates.join(", ") || "none"}
                        </div>
                      </div>
                    )}
                  </>
                )}

                {mode === "minimize" && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        variant="primary"
                        onClick={
                          minimizationPlaying ? stopMinimization : startMinimization
                        }
                      >
                        {minimizationPlaying ? "Pause Minimize" : "Minimize"}
                      </ActionButton>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                        <span>Partition Refinement</span>
                        <span>{minimizationStepIndex + 1}/{Math.max(minimization.steps.length, 1)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, minimization.steps.length - 1)}
                        step={1}
                        value={minimizationStepIndex}
                        onChange={(e) => setMinimizationStepIndex(Number(e.target.value))}
                        className="control-slider w-full"
                        disabled={!minimizationStarted || minimization.steps.length === 0}
                      />
                    </div>
                    {!minimizationStarted ? (
                      <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3 text-sm text-[var(--text-muted)]">
                        The current DFA is shown in the scene. Press `Minimize` to animate
                        equivalent-state partitioning.
                      </div>
                    ) : (
                      <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                          Current Partitions
                        </div>
                        <div className="mt-2 text-sm leading-6 text-white">
                          {minimization.steps[minimizationStepIndex]?.partitions
                            .map((partition) => `{${partition.join(",")}}`)
                            .join(" | ")}
                        </div>
                        {minimizationStepIndex >= minimization.steps.length - 1 && (
                          <div className="mt-3 rounded-2xl bg-[rgba(82,230,164,0.12)] px-3 py-2 text-sm text-[var(--accent-emerald)]">
                            Minimized DFA is now visible in the scene.
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                {mode === "regex" && (
                  <>
                    <div className="flex flex-wrap gap-2">
                      <ActionButton
                        variant="primary"
                        onClick={
                          regexPlaying ? stopRegexConversion : startRegexConversion
                        }
                      >
                        {regexPlaying ? "Pause Convert" : "Convert To Regex"}
                      </ActionButton>
                    </div>
                    <div>
                      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                        <span>State Elimination</span>
                        <span>{regexStepIndex + 1}/{Math.max(regexConversion.steps.length, 1)}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={Math.max(0, regexConversion.steps.length - 1)}
                        step={1}
                        value={regexStepIndex}
                        onChange={(e) => setRegexStepIndex(Number(e.target.value))}
                        className="control-slider w-full"
                        disabled={!regexStarted || regexConversion.steps.length === 0}
                      />
                    </div>
                    {!regexStarted ? (
                      <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3 text-sm text-[var(--text-muted)]">
                        The current DFA is shown in the scene. Press `Convert To Regex` to remove
                        states one by one and expose the equivalent expression.
                      </div>
                    ) : (
                      <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                          Eliminated State
                        </div>
                        <div className="mt-2 text-sm font-semibold text-white">
                          {regexConversion.steps[regexStepIndex]?.eliminatedState ?? "none yet"}
                        </div>
                        <div className="mt-3 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                          Current Regex
                        </div>
                        <div className="mt-2 break-all rounded-2xl bg-[rgba(255,255,255,0.04)] px-3 py-3 font-mono text-sm text-white">
                          {regexConversion.steps[regexStepIndex]?.currentRegex ?? "building..."}
                        </div>
                        {regexStepIndex >= regexConversion.steps.length - 1 && (
                          <div className="mt-3 rounded-[20px] bg-[rgba(82,230,164,0.12)] px-3 py-3">
                            <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                              Final Regular Expression
                            </div>
                            <div className="mt-2 break-all font-mono text-sm text-[var(--accent-emerald)]">
                              {regexConversion.finalRegex}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </Card>
            )}

            <Card title="Status" eyebrow="Inspector">
              <div className="grid grid-cols-2 gap-2">
                <StatChip label="Active" value={activeStateLabel} />
                <StatChip label="Alphabet" value={alphabetLabel} />
              </div>
              <div className="rounded-[20px] border border-[var(--border-soft)] bg-[var(--panel-soft)] px-3 py-3">
                <div className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                  Workflow Output
                </div>
                <div className="mt-2 text-sm leading-6 text-white">
                  {currentWorkflowSummary || "Ready"}
                </div>
                <div className="mt-2 inline-flex rounded-full border border-[var(--border-soft)] bg-[rgba(255,255,255,0.03)] px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.18em] text-[var(--text-dim)]">
                  Progress {workflowProgress}
                </div>
              </div>
              {result && (
                <div
                  className={`rounded-[20px] px-3 py-3 text-sm font-semibold ${
                    result === "accepted"
                      ? "bg-[rgba(82,230,164,0.12)] text-[var(--accent-emerald)]"
                      : "bg-[rgba(255,106,122,0.12)] text-[var(--accent-coral)]"
                  }`}
                >
                  {result === "accepted"
                    ? "Input accepted by the current machine."
                    : "Input rejected by the current machine."}
                </div>
              )}
            </Card>
          </aside>

          <main className="relative min-h-[640px] rounded-[32px] border border-[var(--border-soft)] bg-[linear-gradient(180deg,rgba(9,16,28,0.94),rgba(8,12,22,0.88))] shadow-[0_28px_80px_rgba(0,0,0,0.34)] overflow-hidden">
            <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(49,196,255,0.1),transparent_30%),radial-gradient(circle_at_bottom_right,rgba(82,230,164,0.12),transparent_28%)]" />
            <div className="absolute inset-x-0 bottom-0 z-10 flex flex-wrap items-end justify-between gap-3 px-5 py-5">
              <div className="pointer-events-none rounded-[22px] border border-[var(--border-soft)] bg-[rgba(10,16,30,0.72)] px-4 py-3 text-sm text-[var(--text-muted)] backdrop-blur">
                Drag nodes to arrange the graph. Hovering a node freezes the camera so placement feels precise.
              </div>
            </div>

            <Canvas
              camera={{ position: [0, 0, 8] }}
              dpr={[1, 1.5]}
              gl={{ antialias: true, alpha: false }}
            >
              <color attach="background" args={["#08121f"]} />
              <fog attach="fog" args={["#08121f", 8.5, 17]} />
              <ambientLight intensity={1.05} />
              <pointLight position={[0, 5, 6]} intensity={12} color="#7cdcfb" />
              <pointLight position={[0, -5, 4]} intensity={7} color="#79ffbc" />
              <OrbitControls enabled={!isDraggingNode && !isHoveringNode} />

              {view.states.map((state) => (
                <StateNode
                  key={state.id}
                  position={state.position}
                  label={state.id}
                  isStart={state.isStart}
                  isAccept={state.isAccept}
                  isActive={
                    mode === "dfa"
                      ? state.id === currentStateId
                      : mode === "nfa"
                      ? currentNfaStates.includes(state.id)
                      : false
                  }
                  onDrag={
                    mode === "dfa" || mode === "nfa"
                      ? (pos) => updateStatePosition(mode, state.id, pos)
                      : undefined
                  }
                  onDragStart={
                    mode === "dfa" || mode === "nfa"
                      ? () => setIsDraggingNode(true)
                      : undefined
                  }
                  onDragEnd={
                    mode === "dfa" || mode === "nfa"
                      ? () => setIsDraggingNode(false)
                      : undefined
                  }
                  onHoverStart={
                    mode === "dfa" || mode === "nfa"
                      ? () => setIsHoveringNode(true)
                      : undefined
                  }
                  onHoverEnd={
                    mode === "dfa" || mode === "nfa"
                      ? () => setIsHoveringNode(false)
                      : undefined
                  }
                />
              ))}

              {groupedTransitions.map((group, index) => (
                <TransitionEdge
                  key={`${group.from}-${group.to}-${index}`}
                  from={getPosition(group.from)}
                  to={getPosition(group.to)}
                  label={group.symbols.map((symbol) => symbol || "eps").join(", ")}
                  curveDirection="up"
                  curveStrength={0.7}
                  fromRadius={getNodeRadius(getStateMeta(group.from)?.isAccept)}
                  toRadius={getNodeRadius(getStateMeta(group.to)?.isAccept)}
                  isActive={group.transitions.some((transition) =>
                    activeTransitions.some(
                      (item) =>
                        item.from === transition.from &&
                        item.to === transition.to &&
                        item.symbol === transition.symbol
                    )
                  )}
                  isLabelActive={group.transitions.some((transition) =>
                    activeTransitions.some(
                      (item) =>
                        item.from === transition.from &&
                        item.to === transition.to &&
                        item.symbol === transition.symbol
                    )
                  )}
                />
              ))}

              {activeTransitions.map((transition, index) => {
                const geometry = getTransitionGeometry(
                  getPosition(transition.from),
                  getPosition(transition.to),
                  "up",
                  0.7,
                  getNodeRadius(getStateMeta(transition.from)?.isAccept),
                  getNodeRadius(getStateMeta(transition.to)?.isAccept)
                );

                return (
                  <MovingDot
                    key={`${transition.from}-${transition.to}-${transition.symbol}-dot-${index}`}
                    start={geometry.adjustedStart}
                    end={geometry.adjustedEnd}
                    control={geometry.control}
                    progress={progress}
                  />
                );
              })}
            </Canvas>
          </main>
        </div>
      </div>
    </div>
  );
}

export default App;
