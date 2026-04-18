import type {
  DFA,
  DfaConversion,
  DfaConversionStep,
  NFA,
  Transition,
} from "./types";
import { completeDFA } from "./dfaCompletion";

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

function setKey(states: string[]): string {
  return `{${states.slice().sort().join(",")}}`;
}

export function convertNfaToDfa(
  nfa: NFA,
  epsilonSymbol: string = ""
): DfaConversion {
  const map = buildTransitionMap(nfa);
  const alphabet = nfa.alphabet.filter((s) => s !== epsilonSymbol);

  const startClosure = epsilonClosure(map, [nfa.start], epsilonSymbol);
  const startKey = setKey(startClosure);

  const dfaStates: Record<string, string[]> = {
    [startKey]: startClosure,
  };
  const dfaTransitions: Transition[] = [];
  const steps: DfaConversionStep[] = [];

  const queue: string[] = [startKey];
  let stepIndex = 0;

  while (queue.length > 0) {
    const currentKey = queue.shift();
    if (!currentKey) continue;
    const currentSet = dfaStates[currentKey];
    const transitionsAdded: Transition[] = [];
    const newStates: string[] = [];

    for (const symbol of alphabet) {
      const moveSet = new Set<string>();
      for (const state of currentSet) {
        const next = map[state]?.[symbol] ?? [];
        for (const to of next) {
          moveSet.add(to);
        }
      }
      const closure = epsilonClosure(map, Array.from(moveSet), epsilonSymbol);
      if (closure.length === 0) {
        continue;
      }

      const targetKey = setKey(closure);
      if (!dfaStates[targetKey]) {
        dfaStates[targetKey] = closure;
        queue.push(targetKey);
        newStates.push(targetKey);
      }

      const transition: Transition = {
        from: currentKey,
        to: targetKey,
        symbol,
      };
      dfaTransitions.push(transition);
      transitionsAdded.push(transition);
    }

    steps.push({
      index: stepIndex,
      currentDfaState: currentKey,
      newStates,
      transitionsAdded,
    });
    stepIndex += 1;
  }

  const dfaStateList = Object.keys(dfaStates).map((id) => ({
    id,
    isStart: id === startKey,
    isAccept: dfaStates[id].some((s) => nfa.accept.includes(s)),
    position: [0, 0, 0] as [number, number, number],
  }));

  const rawDfa: DFA = {
    states: dfaStateList,
    start: startKey,
    accept: dfaStateList.filter((s) => s.isAccept).map((s) => s.id),
    alphabet,
    transitions: dfaTransitions,
  };

  const completed = completeDFA(rawDfa);
  if (completed.deadStateId) {
    steps.push({
      index: stepIndex,
      currentDfaState: completed.deadStateId,
      newStates: [completed.deadStateId],
      transitionsAdded: completed.addedTransitions,
    });
  }

  return { dfa: completed.dfa, steps };
}
