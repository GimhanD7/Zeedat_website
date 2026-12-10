/*
 * Display shape of a repair request, shared by tracking (services/careService.js)
 * and the account's service history (services/accountService.js): labels and
 * the seven-stage timeline. Contact details are dropped on purpose.
 */
import { REPAIR_STAGES, isRepairOpen, repairStageLabel, serviceTypesFor, topicsFor } from '../config/care.js';
import { buildTimeline } from './timeline.js';

export const labelOf = (list, value) => list.find(item => item.value === value)?.label || null;

export function toRepairView({ contact, ...repair }) {
  return {
    ...repair,
    statusLabel: repairStageLabel(repair.status),
    open: isRepairOpen(repair.status),
    serviceLabel: labelOf(serviceTypesFor(repair.deviceType), repair.serviceType),
    topicLabel: labelOf(topicsFor(repair.serviceType, repair.deviceType), repair.topic),
    timeline: buildTimeline(REPAIR_STAGES, repair.history),
    quote: repair.quote ?? null,
    isSample: repair.isSample ?? true,
  };
}
