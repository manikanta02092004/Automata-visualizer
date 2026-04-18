export type Vec3 = [number, number, number];

export type AutomataState = {
  id: string;
  isStart?: boolean;
  isAccept?: boolean;
  position: Vec3;
};

export type Transition = {
  from: string;
  to: string;
  symbol: string; // use "" for epsilon
};

export type DFA = {
  states: AutomataState[];
  start: string;
  accept: string[];
  alphabet: string[];
  transitions: Transition[];
};

export type NFA = {
  states: AutomataState[];
  start: string;
  accept: string[];
  alphabet: string[];
  transitions: Transition[]; // may include "" epsilon symbols
};

export type DfaStep = {
  index: number;
  symbol: string;
  from: string;
  to: string;
};

export type DfaSimulation = {
  steps: DfaStep[];
  finalState: string;
  result: "accepted" | "rejected";
  haltedAt?: number;
};

export type NfaStep = {
  index: number;
  symbol: string;
  fromStates: string[];
  toStates: string[];
  transitions: Transition[];
};

export type NfaSimulation = {
  steps: NfaStep[];
  finalStates: string[];
  result: "accepted" | "rejected";
  haltedAt?: number;
};

export type DfaConversionStep = {
  index: number;
  currentDfaState: string;
  newStates: string[];
  transitionsAdded: Transition[];
};

export type DfaConversion = {
  dfa: DFA;
  steps: DfaConversionStep[];
};

export type MinimizationStep = {
  index: number;
  partitions: string[][];
};

export type MinimizationResult = {
  minimized: DFA;
  steps: MinimizationStep[];
};

export type RegexEliminationStep = {
  index: number;
  states: AutomataState[];
  transitions: Transition[];
  eliminatedState?: string;
  currentRegex?: string;
};

export type RegexConversionResult = {
  steps: RegexEliminationStep[];
  finalRegex: string;
};
