/*
 * Progress timelines for orders and repairs. Pure: stages come from
 * config/account.js, history from the backend ({ status, at, note }[], the
 * last entry being the current status).
 *
 * Each step: { id, label, state: 'done' | 'current' | 'upcoming' | 'cancelled', at, note }.
 * A cancelled record shows the steps it reached, then a cancelled step; later
 * stages are dropped rather than shown as pending.
 */
export function buildTimeline(stages, history = [], { cancelledLabel = 'Cancelled' } = {}) {
  const reached = new Map(history.map(entry => [entry.status, entry]));
  const last = history[history.length - 1];
  if (last?.status === 'cancelled') {
    return [
      ...stages.filter(stage => reached.has(stage.id)).map(stage => ({ ...stage, state: 'done', at: reached.get(stage.id).at, note: reached.get(stage.id).note || null })),
      { id: 'cancelled', label: cancelledLabel, state: 'cancelled', at: last.at, note: last.note || null },
    ];
  }
  const currentIndex = last ? stages.findIndex(stage => stage.id === last.status) : -1;
  const finished = currentIndex === stages.length - 1;
  return stages.map((stage, index) => {
    const entry = reached.get(stage.id);
    let state = 'upcoming';
    if (index < currentIndex || (finished && index === currentIndex)) state = 'done';
    else if (index === currentIndex) state = 'current';
    return { ...stage, state, at: entry?.at || null, note: entry?.note || null };
  });
}

/** Share of stages reached, for a compact progress bar (0–1). */
export function timelineProgress(steps) {
  if (!steps.length) return 0;
  if (steps.some(step => step.state === 'cancelled')) return 0;
  const reached = steps.filter(step => step.state === 'done' || step.state === 'current').length;
  return reached / steps.length;
}
