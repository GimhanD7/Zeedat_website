import { useState } from 'react';
import { toast } from '../../components/ui/index.js';
import useAdminData from './useAdminData.js';

/**
 * One order, repair or customer, plus the action that is being confirmed.
 * `act(work, message)` runs a change; the API answers with the new record,
 * which replaces the shown one. Errors pass through to the open dialog.
 */
export default function useRecord(load, deps) {
  const { data, error, reload } = useAdminData(load, deps);
  const [changed, setChanged] = useState(null); // { from, record }
  const [dialog, setDialog] = useState(null);
  const record = changed && changed.from === data ? changed.record : data;
  async function act(work, message) {
    const next = await work(record.version);
    setChanged({ from: data, record: next });
    toast.success(message);
  }
  return { record, error, reload, act, dialog, open: setDialog, close: () => setDialog(null) };
}
