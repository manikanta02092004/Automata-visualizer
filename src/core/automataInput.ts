import type { DFA, NFA, Transition } from "./types";
import { completeDFA } from "./dfaCompletion";

type InputFields = {
  statesText: string;
  alphabetText: string;
  startText: string;
  acceptText: string;
  transitionsText: string;
};

type ParsedCommon = {
  states: string[];
  alphabet: string[];
  start: string;
  accept: string[];
  transitions: Transition[];
};

function splitCsv(value: string): string[] {
  return value
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function createPositions(stateIds: string[]) {
  const radius = Math.max(2.4, stateIds.length * 0.85);
  const angleStep = (Math.PI * 2) / Math.max(1, stateIds.length);
  return stateIds.map((id, index) => ({
    id,
    position: [
      Number((Math.cos(angleStep * index) * radius).toFixed(2)),
      Number((Math.sin(angleStep * index) * radius).toFixed(2)),
      0,
    ] as [number, number, number],
  }));
}

function parseTransitions(text: string): Transition[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  return lines.map((line, index) => {
    const [from, symbolRaw, to] = line.split(",").map((part) => part.trim());
    if (!from || symbolRaw === undefined || !to) {
      throw new Error(
        `Transition line ${index + 1} must be in the form from,symbol,to`
      );
    }

    return {
      from,
      symbol: symbolRaw.toLowerCase() === "eps" ? "" : symbolRaw,
      to,
    };
  });
}

function parseCommon(fields: InputFields): ParsedCommon {
  const states = splitCsv(fields.statesText);
  const alphabet = splitCsv(fields.alphabetText).map((item) =>
    item.toLowerCase() === "eps" ? "" : item
  );
  const start = fields.startText.trim();
  const accept = splitCsv(fields.acceptText);
  const transitions = parseTransitions(fields.transitionsText);

  if (states.length === 0) {
    throw new Error("Add at least one state.");
  }
  if (!start) {
    throw new Error("Provide a start state.");
  }
  if (!states.includes(start)) {
    throw new Error("Start state must exist in the states list.");
  }

  for (const acceptState of accept) {
    if (!states.includes(acceptState)) {
      throw new Error(`Accept state "${acceptState}" is not in the states list.`);
    }
  }

  for (const transition of transitions) {
    if (!states.includes(transition.from)) {
      throw new Error(`Transition source "${transition.from}" is not a known state.`);
    }
    if (!states.includes(transition.to)) {
      throw new Error(`Transition target "${transition.to}" is not a known state.`);
    }
  }

  return {
    states,
    alphabet,
    start,
    accept,
    transitions,
  };
}

export function parseDfaInput(fields: InputFields): DFA {
  const parsed = parseCommon(fields);
  const seen = new Set<string>();

  for (const transition of parsed.transitions) {
    if (transition.symbol === "") {
      throw new Error("DFA transitions cannot use epsilon.");
    }
    if (!parsed.alphabet.includes(transition.symbol)) {
      throw new Error(
        `Transition symbol "${transition.symbol}" is not in the alphabet.`
      );
    }
    const key = `${transition.from}::${transition.symbol}`;
    if (seen.has(key)) {
      throw new Error(
        `DFA already has a transition from "${transition.from}" on "${transition.symbol}".`
      );
    }
    seen.add(key);
  }

  const positionedStates = createPositions(parsed.states).map((state) => ({
    id: state.id,
    position: state.position,
    isStart: state.id === parsed.start,
    isAccept: parsed.accept.includes(state.id),
  }));

  return completeDFA({
    states: positionedStates,
    start: parsed.start,
    accept: parsed.accept,
    alphabet: parsed.alphabet.filter(Boolean),
    transitions: parsed.transitions,
  }).dfa;
}

export function parseNfaInput(fields: InputFields): NFA {
  const parsed = parseCommon(fields);

  for (const transition of parsed.transitions) {
    if (transition.symbol !== "" && !parsed.alphabet.includes(transition.symbol)) {
      throw new Error(
        `Transition symbol "${transition.symbol}" is not in the alphabet.`
      );
    }
  }

  const positionedStates = createPositions(parsed.states).map((state) => ({
    id: state.id,
    position: state.position,
    isStart: state.id === parsed.start,
    isAccept: parsed.accept.includes(state.id),
  }));

  return {
    states: positionedStates,
    start: parsed.start,
    accept: parsed.accept,
    alphabet: parsed.alphabet.filter((symbol) => symbol !== ""),
    transitions: parsed.transitions,
  };
}

export function formatAutomataInput(automaton: DFA | NFA) {
  return {
    statesText: automaton.states.map((state) => state.id).join(", "),
    alphabetText: automaton.alphabet.join(", "),
    startText: automaton.start,
    acceptText: automaton.accept.join(", "),
    transitionsText: automaton.transitions
      .map((transition) =>
        [transition.from, transition.symbol || "eps", transition.to].join(", ")
      )
      .join("\n"),
  };
}
