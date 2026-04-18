import { create } from "zustand";
import { convertNfaToDfa } from "../core/conversion";
import { simulateDFA } from "../core/dfa";
import { minimizeDFA } from "../core/minimization";
import { simulateNFA } from "../core/nfa";
import { convertDfaToRegex } from "../core/regex";
import type {
  DFA,
  DfaConversion,
  DfaSimulation,
  NFA,
  NfaSimulation,
  MinimizationResult,
  RegexConversionResult,
} from "../core/types";

export type Mode = "dfa" | "nfa" | "convert" | "minimize" | "regex";

type AutomataStore = {
  mode: Mode;
  setMode: (mode: Mode) => void;
  input: string;
  setInput: (input: string) => void;
  speed: number;
  setSpeed: (speed: number) => void;
  isRunning: boolean;
  progress: number;
  result: "accepted" | "rejected" | null;
  currentStateId: string;
  currentNfaStates: string[];
  currentStepIndex: number;
  currentNfaStepIndex: number;
  dfa: DFA;
  nfa: NFA;
  dfaSimulation: DfaSimulation | null;
  nfaSimulation: NfaSimulation | null;
  conversion: DfaConversion;
  conversionStepIndex: number;
  conversionStarted: boolean;
  conversionPlaying: boolean;
  minimization: MinimizationResult;
  minimizationStepIndex: number;
  minimizationStarted: boolean;
  minimizationPlaying: boolean;
  regexConversion: RegexConversionResult;
  regexStepIndex: number;
  regexStarted: boolean;
  regexPlaying: boolean;
  editorError: string | null;
  startSimulation: () => void;
  pause: () => void;
  resume: () => void;
  reset: () => void;
  stepOnce: () => void;
  tick: (deltaSeconds: number) => void;
  setConversionStepIndex: (index: number) => void;
  setMinimizationStepIndex: (index: number) => void;
  setRegexStepIndex: (index: number) => void;
  startConversion: () => void;
  advanceConversion: () => void;
  stopConversion: () => void;
  startMinimization: () => void;
  advanceMinimization: () => void;
  stopMinimization: () => void;
  startRegexConversion: () => void;
  advanceRegexConversion: () => void;
  stopRegexConversion: () => void;
  updateStatePosition: (mode: Mode, id: string, position: [number, number, number]) => void;
  setEditorError: (message: string | null) => void;
  applyDfa: (dfa: DFA) => void;
  applyNfa: (nfa: NFA) => void;
};

const sampleDfa: DFA = {
  states: [
    { id: "q0", isStart: true, position: [-2, 0, 0] },
    { id: "q1", isAccept: true, position: [2, 0, 0] },
    { id: "q2", position: [0, 2, 0] },
  ],
  start: "q0",
  accept: ["q1"],
  alphabet: ["a", "b"],
  transitions: [
    { from: "q0", to: "q1", symbol: "a" },
    { from: "q1", to: "q2", symbol: "b" },
    { from: "q2", to: "q0", symbol: "a" },
  ],
};

const sampleNfa: NFA = {
  states: [
    { id: "q0", isStart: true, position: [-2, 0, 0] },
    { id: "q1", position: [2, 0, 0] },
    { id: "q2", isAccept: true, position: [0, 2, 0] },
  ],
  start: "q0",
  accept: ["q2"],
  alphabet: ["a", "b"],
  transitions: [
    { from: "q0", to: "q0", symbol: "a" },
    { from: "q0", to: "q1", symbol: "a" },
    { from: "q1", to: "q2", symbol: "b" },
    { from: "q2", to: "q2", symbol: "b" },
  ],
};

const conversion = convertNfaToDfa(sampleNfa);
const minimization = minimizeDFA(sampleDfa);
const regexConversion = convertDfaToRegex(sampleDfa);
const getInitialClosure = (nfa: NFA) => simulateNFA(nfa, "").finalStates;

export const useAutomataStore = create<AutomataStore>((set, get) => ({
  mode: "dfa",
  setMode: (mode) => {
    set({
      mode,
      isRunning: false,
      result: null,
      progress: 0,
      conversionPlaying: false,
      minimizationPlaying: false,
      regexPlaying: false,
    });
    if (mode === "dfa") {
      set({
        currentStateId: get().dfa.start,
        currentStepIndex: 0,
      });
    }
    if (mode === "nfa") {
      set({
        currentNfaStates: getInitialClosure(get().nfa),
        currentNfaStepIndex: 0,
      });
    }
    if (mode === "convert") {
      set({
        conversionStarted: false,
        conversionPlaying: false,
        conversionStepIndex: 0,
      });
    }
    if (mode === "minimize") {
      set({
        minimizationStarted: false,
        minimizationPlaying: false,
        minimizationStepIndex: 0,
      });
    }
    if (mode === "regex") {
      set({
        regexStarted: false,
        regexPlaying: false,
        regexStepIndex: 0,
      });
    }
  },
  input: "ab",
  setInput: (input) => set({ input }),
  speed: 1,
  setSpeed: (speed) => set({ speed }),
  isRunning: false,
  progress: 0,
  result: null,
  currentStateId: sampleDfa.start,
  currentNfaStates: getInitialClosure(sampleNfa),
  currentStepIndex: 0,
  currentNfaStepIndex: 0,
  dfa: sampleDfa,
  nfa: sampleNfa,
  dfaSimulation: null,
  nfaSimulation: null,
  conversion,
  conversionStepIndex: 0,
  conversionStarted: false,
  conversionPlaying: false,
  minimization,
  minimizationStepIndex: 0,
  minimizationStarted: false,
  minimizationPlaying: false,
  regexConversion,
  regexStepIndex: 0,
  regexStarted: false,
  regexPlaying: false,
  editorError: null,
  startSimulation: () => {
    const { mode, dfa, nfa, input } = get();

    if (mode === "dfa") {
      const sim = simulateDFA(dfa, input);
      set({
        dfaSimulation: sim,
        nfaSimulation: null,
        currentStateId: dfa.start,
        currentStepIndex: 0,
        progress: 0,
        isRunning: sim.steps.length > 0,
        result: sim.steps.length === 0 ? sim.result : null,
      });
    }

    if (mode === "nfa") {
      const sim = simulateNFA(nfa, input);
      set({
        nfaSimulation: sim,
        dfaSimulation: null,
        currentNfaStates: sim.steps[0]?.fromStates ?? sim.finalStates,
        currentNfaStepIndex: 0,
        progress: 0,
        isRunning: sim.steps.length > 0,
        result: sim.steps.length === 0 ? sim.result : null,
      });
    }
  },
  pause: () => set({ isRunning: false }),
  resume: () => {
    const { dfaSimulation, nfaSimulation, mode } = get();
    if (mode === "dfa" && dfaSimulation && dfaSimulation.steps.length > 0) {
      set({ isRunning: true });
    }
    if (mode === "nfa" && nfaSimulation && nfaSimulation.steps.length > 0) {
      set({ isRunning: true });
    }
  },
  reset: () => {
    const { mode, dfa, nfa } = get();
    if (mode === "dfa") {
      set({
        isRunning: false,
        progress: 0,
        currentStepIndex: 0,
        currentStateId: dfa.start,
        result: null,
      });
    }
    if (mode === "nfa") {
      set({
        isRunning: false,
        progress: 0,
        currentNfaStepIndex: 0,
        currentNfaStates: getInitialClosure(nfa),
        result: null,
      });
    }
  },
  stepOnce: () => {
    const { mode } = get();
    if (mode === "dfa") {
      const { dfaSimulation, currentStepIndex } = get();
      if (!dfaSimulation) return;
      const step = dfaSimulation.steps[currentStepIndex];
      if (!step) {
        set({ result: dfaSimulation.result });
        return;
      }
      const nextIndex = currentStepIndex + 1;
      set({
        currentStateId: step.to,
        currentStepIndex: nextIndex,
        progress: 0,
        result:
          nextIndex >= dfaSimulation.steps.length
            ? dfaSimulation.result
            : null,
      });
      return;
    }

    if (mode === "nfa") {
      const { nfaSimulation, currentNfaStepIndex } = get();
      if (!nfaSimulation) return;
      const step = nfaSimulation.steps[currentNfaStepIndex];
      if (!step) {
        set({ result: nfaSimulation.result });
        return;
      }
      const nextIndex = currentNfaStepIndex + 1;
      set({
        currentNfaStates: step.toStates,
        currentNfaStepIndex: nextIndex,
        progress: 0,
        result:
          nextIndex >= nfaSimulation.steps.length
            ? nfaSimulation.result
            : null,
      });
    }
  },
  tick: (deltaSeconds) => {
    const { isRunning, speed, mode } = get();
    if (!isRunning) return;
    const baseDuration = 1.2;
    const duration = baseDuration / Math.max(0.2, speed);
    const nextProgress = get().progress + deltaSeconds / duration;

    if (nextProgress < 1) {
      set({ progress: nextProgress });
      return;
    }

    if (mode === "dfa") {
      const { dfaSimulation, currentStepIndex } = get();
      if (!dfaSimulation) {
        set({ isRunning: false, progress: 0 });
        return;
      }
      const step = dfaSimulation.steps[currentStepIndex];
      if (!step) {
        set({
          isRunning: false,
          progress: 0,
          result: dfaSimulation.result,
        });
        return;
      }

      const nextIndex = currentStepIndex + 1;
      const finished = nextIndex >= dfaSimulation.steps.length;
      set({
        currentStateId: step.to,
        currentStepIndex: nextIndex,
        progress: 0,
        isRunning: !finished,
        result: finished ? dfaSimulation.result : null,
      });
    }

    if (mode === "nfa") {
      const { nfaSimulation, currentNfaStepIndex } = get();
      if (!nfaSimulation) {
        set({ isRunning: false, progress: 0 });
        return;
      }
      const step = nfaSimulation.steps[currentNfaStepIndex];
      if (!step) {
        set({
          isRunning: false,
          progress: 0,
          result: nfaSimulation.result,
        });
        return;
      }
      const nextIndex = currentNfaStepIndex + 1;
      const finished = nextIndex >= nfaSimulation.steps.length;
      set({
        currentNfaStates: step.toStates,
        currentNfaStepIndex: nextIndex,
        progress: 0,
        isRunning: !finished,
        result: finished ? nfaSimulation.result : null,
      });
    }
  },
  setConversionStepIndex: (index) =>
    set({
      conversionStepIndex: index,
      conversionStarted: true,
      conversionPlaying: false,
    }),
  setMinimizationStepIndex: (index) =>
    set({
      minimizationStepIndex: index,
      minimizationStarted: true,
      minimizationPlaying: false,
    }),
  setRegexStepIndex: (index) =>
    set({
      regexStepIndex: index,
      regexStarted: true,
      regexPlaying: false,
    }),
  startConversion: () =>
    set({
      conversionStepIndex: 0,
      conversionStarted: true,
      conversionPlaying: true,
    }),
  advanceConversion: () => {
    const { conversion, conversionStepIndex } = get();
    if (conversion.steps.length === 0) {
      set({ conversionStarted: true, conversionPlaying: false });
      return;
    }
    const nextIndex = conversionStepIndex + 1;
    const finished = nextIndex >= conversion.steps.length - 1;
    set({
      conversionStarted: true,
      conversionStepIndex: Math.min(nextIndex, conversion.steps.length - 1),
      conversionPlaying: !finished,
    });
  },
  stopConversion: () => set({ conversionPlaying: false }),
  startMinimization: () =>
    set({
      minimizationStepIndex: 0,
      minimizationStarted: true,
      minimizationPlaying: true,
    }),
  advanceMinimization: () => {
    const { minimization, minimizationStepIndex } = get();
    if (minimization.steps.length === 0) {
      set({ minimizationStarted: true, minimizationPlaying: false });
      return;
    }
    const nextIndex = minimizationStepIndex + 1;
    const finished = nextIndex >= minimization.steps.length - 1;
    set({
      minimizationStarted: true,
      minimizationStepIndex: Math.min(nextIndex, minimization.steps.length - 1),
      minimizationPlaying: !finished,
    });
  },
  stopMinimization: () => set({ minimizationPlaying: false }),
  startRegexConversion: () =>
    set({
      regexStepIndex: 0,
      regexStarted: true,
      regexPlaying: true,
    }),
  advanceRegexConversion: () => {
    const { regexConversion, regexStepIndex } = get();
    if (regexConversion.steps.length === 0) {
      set({ regexStarted: true, regexPlaying: false });
      return;
    }
    const nextIndex = regexStepIndex + 1;
    const finished = nextIndex >= regexConversion.steps.length - 1;
    set({
      regexStarted: true,
      regexStepIndex: Math.min(nextIndex, regexConversion.steps.length - 1),
      regexPlaying: !finished,
    });
  },
  stopRegexConversion: () => set({ regexPlaying: false }),
  setEditorError: (message) => set({ editorError: message }),
  updateStatePosition: (mode, id, position) => {
    if (mode === "dfa") {
      set((state) => ({
        dfa: {
          ...state.dfa,
          states: state.dfa.states.map((s) =>
            s.id === id ? { ...s, position } : s
          ),
        },
      }));
    }
    if (mode === "nfa") {
      set((state) => ({
        nfa: {
          ...state.nfa,
          states: state.nfa.states.map((s) =>
            s.id === id ? { ...s, position } : s
          ),
        },
      }));
    }
  },
  applyDfa: (dfa) => {
    set({
      dfa,
      minimization: minimizeDFA(dfa),
      minimizationStepIndex: 0,
      minimizationStarted: false,
      minimizationPlaying: false,
      regexConversion: convertDfaToRegex(dfa),
      regexStepIndex: 0,
      regexStarted: false,
      regexPlaying: false,
      dfaSimulation: null,
      currentStateId: dfa.start,
      currentStepIndex: 0,
      isRunning: false,
      progress: 0,
      result: null,
      editorError: null,
    });
  },
  applyNfa: (nfa) => {
    const conversion = convertNfaToDfa(nfa);
    set({
      nfa,
      conversion,
      conversionStepIndex: 0,
      conversionStarted: false,
      conversionPlaying: false,
      nfaSimulation: null,
      currentNfaStates: getInitialClosure(nfa),
      currentNfaStepIndex: 0,
      isRunning: false,
      progress: 0,
      result: null,
      editorError: null,
    });
  },
}));
