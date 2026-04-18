import type { DFA, Transition } from "./types";

function getUniqueDeadStateId(states: string[]) {
  const base = "dead";
  if (!states.includes(base)) return base;

  let suffix = 1;
  while (states.includes(`${base}_${suffix}`)) {
    suffix += 1;
  }
  return `${base}_${suffix}`;
}

function createDeadStatePosition(dfa: DFA): [number, number, number] {
  if (dfa.states.length === 0) return [0, -3, 0];

  const centerX =
    dfa.states.reduce((sum, state) => sum + state.position[0], 0) / dfa.states.length;
  const minY = Math.min(...dfa.states.map((state) => state.position[1]));

  return [Number(centerX.toFixed(2)), Number((minY - 2.5).toFixed(2)), 0];
}

export function completeDFA(dfa: DFA) {
  const alphabet = dfa.alphabet.filter(Boolean);
  const stateIds = dfa.states.map((state) => state.id);
  const seen = new Set<string>();

  for (const transition of dfa.transitions) {
    seen.add(`${transition.from}::${transition.symbol}`);
  }

  const missingPairs: Array<{ from: string; symbol: string }> = [];
  for (const stateId of stateIds) {
    for (const symbol of alphabet) {
      const key = `${stateId}::${symbol}`;
      if (!seen.has(key)) {
        missingPairs.push({ from: stateId, symbol });
      }
    }
  }

  if (missingPairs.length === 0) {
    return {
      dfa,
      deadStateId: null as string | null,
      addedTransitions: [] as Transition[],
    };
  }

  const deadStateId = getUniqueDeadStateId(stateIds);
  const addedTransitions: Transition[] = [];

  for (const pair of missingPairs) {
    addedTransitions.push({
      from: pair.from,
      symbol: pair.symbol,
      to: deadStateId,
    });
  }

  for (const symbol of alphabet) {
    addedTransitions.push({
      from: deadStateId,
      symbol,
      to: deadStateId,
    });
  }

  return {
    dfa: {
      ...dfa,
      states: [
        ...dfa.states,
        {
          id: deadStateId,
          isStart: false,
          isAccept: false,
          position: createDeadStatePosition(dfa),
        },
      ],
      transitions: [...dfa.transitions, ...addedTransitions],
    },
    deadStateId,
    addedTransitions,
  };
}
