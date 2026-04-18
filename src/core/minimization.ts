import type {
  DFA,
  MinimizationResult,
  MinimizationStep,
  Transition,
} from "./types";
import { completeDFA } from "./dfaCompletion";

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

function signatureForState(
  stateId: string,
  alphabet: string[],
  map: TransitionMap,
  partitions: string[][]
): string {
  const indexOf = (target?: string) => {
    if (!target) return -1;
    return partitions.findIndex((p) => p.includes(target));
  };
  const parts = alphabet.map((symbol) => indexOf(map[stateId]?.[symbol]));
  return parts.join("|");
}

export function minimizeDFA(dfa: DFA): MinimizationResult {
  const completedInput = completeDFA(dfa).dfa;
  const map = buildTransitionMap(completedInput);
  const acceptSet = new Set(completedInput.accept);

  let partitions: string[][] = [
    completedInput.states.filter((s) => acceptSet.has(s.id)).map((s) => s.id),
    completedInput.states.filter((s) => !acceptSet.has(s.id)).map((s) => s.id),
  ].filter((p) => p.length > 0);

  const steps: MinimizationStep[] = [
    { index: 0, partitions: partitions.map((p) => [...p]) },
  ];

  let changed = true;
  let stepIndex = 1;

  while (changed) {
    changed = false;
    const newPartitions: string[][] = [];

    for (const part of partitions) {
      const buckets: Record<string, string[]> = {};
      for (const stateId of part) {
        const sig = signatureForState(stateId, dfa.alphabet, map, partitions);
        
        if (!buckets[sig]) buckets[sig] = [];
        buckets[sig].push(stateId);
      }
      const groups = Object.values(buckets);
      if (groups.length > 1) {
        changed = true;
      }
      newPartitions.push(...groups);
    }

    if (changed) {
      partitions = newPartitions;
      steps.push({
        index: stepIndex,
        partitions: partitions.map((p) => [...p]),
      });
      stepIndex += 1;
    }
  }

  const stateForPartition = (part: string[]) =>
    `{${part.slice().sort().join(",")}}`;

  const minimizedStates = partitions.map((part) => ({
    id: stateForPartition(part),
    isStart: part.includes(dfa.start),
    
    isAccept: part.some((s) => acceptSet.has(s)),
    position: [0, 0, 0] as [number, number, number],
  }));

  const minimizedTransitions: Transition[] = [];
  for (const part of partitions) {
    const rep = part[0];
    const fromId = stateForPartition(part);
    for (const symbol of completedInput.alphabet) {
      const target = map[rep]?.[symbol];
      if (!target) continue;
      const targetPart = partitions.find((p) => p.includes(target));
      if (!targetPart) continue;
      minimizedTransitions.push({
        from: fromId,
        to: stateForPartition(targetPart),
        symbol,
      });
    }
  }

  const minimized: DFA = {
    states: minimizedStates,
    start: minimizedStates.find((s) => s.isStart)?.id ?? minimizedStates[0]?.id ?? "",
    accept: minimizedStates.filter((s) => s.isAccept).map((s) => s.id),
    alphabet: completedInput.alphabet,
    transitions: minimizedTransitions,
  };

  return { minimized, steps };
}
