import { completeDFA } from "./dfaCompletion";
import type {
  AutomataState,
  DFA,
  RegexConversionResult,
  RegexEliminationStep,
  Transition,
} from "./types";

type RegexMap = Map<string, string>;

function edgeKey(from: string, to: string) {
  return `${from}::${to}`;
}

function parenthesizeIfNeeded(regex: string) {
  if (regex === "eps" || regex.length <= 1) return regex;
  if (/^\([^()]+\)$/.test(regex)) return regex;
  if (!regex.includes("|")) return regex;
  return `(${regex})`;
}

function regexUnion(a?: string, b?: string) {
  if (!a) return b;
  if (!b) return a;
  if (a === b) return a;
  return `(${a}|${b})`;
}

function regexConcat(...parts: Array<string | undefined>) {
  const filtered = parts.filter((part): part is string => Boolean(part));
  if (filtered.length === 0) return "eps";

  const normalized = filtered
    .filter((part) => part !== "eps")
    .map((part) => parenthesizeIfNeeded(part));

  if (normalized.length === 0) return "eps";
  return normalized.join("");
}

function regexStar(value?: string) {
  if (!value || value === "eps") return "eps";
  return `${parenthesizeIfNeeded(value)}*`;
}

function mergeEdge(map: RegexMap, from: string, to: string, regex: string) {
  const key = edgeKey(from, to);
  map.set(key, regexUnion(map.get(key), regex) ?? regex);
}

function buildPositions(stateIds: string[]) {
  const radius = Math.max(2.8, stateIds.length * 0.85);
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

function buildStep(
  stateIds: string[],
  regexMap: RegexMap,
  startId: string,
  acceptId: string,
  index: number,
  eliminatedState?: string
): RegexEliminationStep {
  const positioned = buildPositions(stateIds);
  const stateById = new Map<string, AutomataState>();
  for (const state of positioned) {
    stateById.set(state.id, {
      id: state.id,
      position: state.position,
      isStart: state.id === startId,
      isAccept: state.id === acceptId,
    });
  }

  const transitions: Transition[] = [];
  for (const [key, regex] of regexMap.entries()) {
    const [from, to] = key.split("::");
    if (!stateById.has(from) || !stateById.has(to)) continue;
    transitions.push({ from, to, symbol: regex });
  }

  return {
    index,
    states: Array.from(stateById.values()),
    transitions,
    eliminatedState,
    currentRegex: regexMap.get(edgeKey(startId, acceptId)),
  };
}

export function convertDfaToRegex(dfa: DFA): RegexConversionResult {
  const completed = completeDFA(dfa).dfa;
  const superStartId = "__start__";
  const superAcceptId = "__accept__";

  const stateIds = [
    superStartId,
    ...completed.states.map((state) => state.id),
    superAcceptId,
  ];

  const regexMap: RegexMap = new Map();

  for (const transition of completed.transitions) {
    mergeEdge(regexMap, transition.from, transition.to, transition.symbol || "eps");
  }

  mergeEdge(regexMap, superStartId, completed.start, "eps");
  for (const acceptState of completed.accept) {
    mergeEdge(regexMap, acceptState, superAcceptId, "eps");
  }

  const steps: RegexEliminationStep[] = [];
  steps.push(buildStep(stateIds, regexMap, superStartId, superAcceptId, 0));

  const eliminationOrder = completed.states.map((state) => state.id);

  let workingStates = [...stateIds];
  let stepIndex = 1;

  for (const eliminateId of eliminationOrder) {
    const remaining = workingStates.filter((id) => id !== eliminateId);
    const loopRegex = regexMap.get(edgeKey(eliminateId, eliminateId));

    for (const from of remaining) {
      const incoming = regexMap.get(edgeKey(from, eliminateId));
      if (!incoming) continue;

      for (const to of remaining) {
        const outgoing = regexMap.get(edgeKey(eliminateId, to));
        if (!outgoing) continue;

        const direct = regexMap.get(edgeKey(from, to));
        const through = regexConcat(incoming, regexStar(loopRegex), outgoing);
        const merged = regexUnion(direct, through);
        if (merged) {
          regexMap.set(edgeKey(from, to), merged);
        }
      }
    }

    for (const key of Array.from(regexMap.keys())) {
      if (key.startsWith(`${eliminateId}::`) || key.endsWith(`::${eliminateId}`)) {
        regexMap.delete(key);
      }
    }

    workingStates = remaining;
    steps.push(
      buildStep(
        workingStates,
        regexMap,
        superStartId,
        superAcceptId,
        stepIndex,
        eliminateId
      )
    );
    stepIndex += 1;
  }

  const finalRegex = regexMap.get(edgeKey(superStartId, superAcceptId)) ?? "empty";
  const lastStep = steps[steps.length - 1];
  steps[steps.length - 1] = {
    ...lastStep,
    currentRegex: finalRegex,
  };

  return {
    steps,
    finalRegex,
  };
}
