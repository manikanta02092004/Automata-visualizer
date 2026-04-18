import type { NFA, NfaSimulation, Transition } from "./types";

type TransitionMap = Record<string, Record<string, string[]>>;

function buildTransitionMap(nfa: NFA): TransitionMap {
  const map: TransitionMap = {};
  for (const state of nfa.states) {
    map[state.id] = {};
  }
  for (const t of nfa.transitions) {
    if (!map[t.from]) {
      map[t.from] = {};
    }
    if (!map[t.from][t.symbol]) {
      map[t.from][t.symbol] = [];
    }
    map[t.from][t.symbol].push(t.to);
  }
  return map;
}

function epsilonClosure(
  map: TransitionMap,
  states: string[],
  epsilonSymbol: string
): string[] {
  const visited = new Set<string>(states);
  const stack = [...states];

  while (stack.length > 0) {
    const state = stack.pop();
    if (!state) continue;
    const next = map[state]?.[epsilonSymbol] ?? [];
    for (const to of next) {
      if (!visited.has(to)) {
        visited.add(to);
        stack.push(to);
      }
    }
  }

  return Array.from(visited);
}

export function simulateNFA(
  nfa: NFA,
  input: string,
  epsilonSymbol: string = ""
): NfaSimulation {
  const map = buildTransitionMap(nfa);
  let currentStates = epsilonClosure(map, [nfa.start], epsilonSymbol);
  const steps: NfaSimulation["steps"] = [];

  for (let i = 0; i < input.length; i += 1) {
    const symbol = input[i];
    const nextSet = new Set<string>();
    const transitionsUsed: Transition[] = [];

    for (const state of currentStates) {
      const next = map[state]?.[symbol] ?? [];
      for (const to of next) {
        nextSet.add(to);
        transitionsUsed.push({ from: state, to, symbol });
      }
    }

    const nextStates = epsilonClosure(
      map,
      Array.from(nextSet),
      epsilonSymbol
    );

    if (nextStates.length === 0) {
      return {
        steps,
        finalStates: currentStates,
        result: "rejected",
        haltedAt: i,
      };
    }

    steps.push({
      index: i,
      symbol,
      fromStates: currentStates,
      toStates: nextStates,
      transitions: transitionsUsed,
    });

    currentStates = nextStates;
  }

  const result = currentStates.some((s) => nfa.accept.includes(s))
    ? "accepted"
    : "rejected";

  return {
    steps,
    finalStates: currentStates,
    result,
  };
}
