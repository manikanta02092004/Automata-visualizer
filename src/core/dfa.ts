import type { DFA, DfaSimulation } from "./types";

type TransitionMap = Record<string, Record<string, string>>;

function buildTransitionMap(dfa: DFA): TransitionMap {
  const map: TransitionMap = {};
  for (const state of dfa.states) {
    map[state.id] = {};
  }
  for (const t of dfa.transitions) {
    if (!map[t.from]) {
      map[t.from] = {};
    }
    map[t.from][t.symbol] = t.to;
  }
  return map;
}

export function simulateDFA(dfa: DFA, input: string): DfaSimulation {
  const map = buildTransitionMap(dfa);
  let current = dfa.start;
  const steps: DfaSimulation["steps"] = [];

  for (let i = 0; i < input.length; i += 1) {
    const symbol = input[i];
    const next = map[current]?.[symbol];
    if (!next) {
      return {
        steps,
        finalState: current,
        result: "rejected",
        haltedAt: i,
      };
    }

    steps.push({
      index: i,
      symbol,
      from: current,
      to: next,
    });
    current = next;
  }

  const result = dfa.accept.includes(current) ? "accepted" : "rejected";
  return {
    steps,
    finalState: current,
    result,
  };
}
