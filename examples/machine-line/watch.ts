/**
 * watchMachine: one step that listens to a machine. It parks a machine-watch
 * row on the machine's role and sleeps; the gateway adds the events the watch
 * takes, keeps its aggregates, and resolves the row when its `until` holds.
 * The workflow wakes once, with what held, the aggregates and the items.
 */

import { conditional, type LTAccumulatorResult, type LTConditionalConfig, type LTEnvelope } from '@hotmeshio/long-tail-temporal/workflow';
import { machineWatch, type CommandTarget, type WatchItem, type WatchResolution, type WatchSpec } from '@hotmeshio/long-tail/machines/contracts';

const DEFAULT_WATCH_TIMEOUT = '1h';

export interface WatchMachineInput extends CommandTarget {
  /** Names this watch; part of the signal key. */
  requestKey: string;
  spec: WatchSpec;
  /** How long to wait if the gateway never resolves it. */
  timeout?: string;
}

export const watchSignalKey = (requestKey: string) => `machine-watch-${requestKey}`;

export async function watchMachine(envelope: LTEnvelope<WatchMachineInput>) {
  const { requestKey, spec, timeout = DEFAULT_WATCH_TIMEOUT, ...target } = envelope.data;
  const { priority, ...row } = machineWatch(target, spec);
  const key = watchSignalKey(requestKey);
  const seen = await conditional<LTAccumulatorResult<WatchItem, WatchResolution>>(key, {
    ...row, priority: priority as LTConditionalConfig['priority'], signalKey: key, accumulate: {}, timeout,
  });
  if (!seen) return { data: { machineId: target.machineId, cancelled: true } };
  return {
    data: {
      machineId: target.machineId, trigger: seen.$trigger, matched: seen.matched ?? null, aggregate: seen.aggregate ?? {},
      items: seen.$accumulated.map((item) => item.itemKey),
    },
  };
}
