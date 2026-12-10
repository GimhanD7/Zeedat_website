import { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Button, IconButton, TextArea, TextField } from '../../../components/ui/index.js';
import { APPROVAL_LABELS } from '../../../config/adminOperations.js';
import { parseAmount } from '../../../utils/adminProduct.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import Panel from '../../components/Panel.jsx';
import { money } from '../../format.js';

const blank = () => ({ description: '', amount: '' });
const totalOf = items => items.reduce((sum, item) => sum + (parseAmount(String(item.amount ?? '')) || 0), 0);

/** What the customer was told, once the quotation is sent. */
function QuotationRecord({ repair }) {
  const { quote } = repair;
  return (
    <Panel title="Quotation" description={quote?.sentAt ? `Sent ${formatShortDateTime(quote.sentAt)}. ${APPROVAL_LABELS[repair.approval]}.` : undefined}>
      {quote ? (
        <>
          <dl className="ad-totals">
            {quote.items.map((item, index) => <div key={index}><dt>{item.description}</dt><dd>{money(item.amount)}</dd></div>)}
            <div className="is-total"><dt>Total</dt><dd>{money(totalOf(quote.items))}</dd></div>
          </dl>
          {quote.note && <p className="ad-prose">{quote.note}</p>}
        </>
      ) : <p className="ad-empty">{repair.status === 'request-received' ? 'Start the device inspection before you write a quotation.' : 'No quotation.'}</p>}
    </Panel>
  );
}

/** Quotation lines: editable until sent. Unsaved lines survive other changes to the repair, such as a new note. */
export default function QuotationPanel({ repair, editable, run }) {
  const { quote } = repair;
  const [items, setItems] = useState(() => quote?.items.map(item => ({ ...item, amount: String(item.amount) })) || [blank()]);
  const [note, setNote] = useState(quote?.note || '');
  const [failure, setFailure] = useState({ message: null, errors: {} });
  const [busy, setBusy] = useState(false);
  const [sending, setSending] = useState(false);
  if (!editable) return <QuotationRecord repair={repair} />;

  const { errors, message } = failure;
  const edit = next => { setFailure({ message: null, errors: {} }); setItems(next); };
  const setItem = (index, changes) => edit(items.map((item, position) => (position === index ? { ...item, ...changes } : item)));
  // Errors belong to the fields in this panel, so a failed send closes the dialog and shows them here.
  async function save(send) {
    setFailure({ message: null, errors: {} });
    setBusy(true);
    try { await run('quote', { items, note, send }, send ? 'Quotation sent to the customer' : 'Quotation saved'); } catch (error) {
      const fields = error.fields || {};
      setFailure({ message: error.message, errors: fields });
      setTimeout(() => document.getElementById(Object.keys(fields)[0] || 'quote-failure')?.focus(), 60);
    } finally { setBusy(false); }
  }

  return (
    <Panel title="Quotation" description="Amounts in LKR. The customer approves it before any repair starts.">
      <div className="ad-form">
        {message && <p id="quote-failure" className="ad-failure" role="alert" tabIndex={-1}>{message}</p>}
        {items.map((item, index) => (
          <div key={index} className="ad-quote" role="group" aria-label={`Line ${index + 1}`}>
            <TextField id={`quote-${index}-description`} label="Part or work" maxLength={120} autoComplete="off" value={item.description} error={errors[`quote-${index}-description`]} onChange={event => setItem(index, { description: event.target.value })} />
            <TextField id={`quote-${index}-amount`} label="Amount (LKR)" inputMode="decimal" autoComplete="off" value={item.amount} error={errors[`quote-${index}-amount`]} onChange={event => setItem(index, { amount: event.target.value })} />
            <IconButton label={`Remove line ${index + 1}`} icon={<Trash2 size={17} />} onClick={() => { edit(items.filter((_, position) => position !== index)); document.getElementById('quote-add')?.focus(); }} />
          </div>
        ))}
        <div>
          <Button id="quote-add" size="sm" variant="outline" iconStart={<Plus size={15} aria-hidden="true" />} onClick={() => edit([...items, blank()])}>Add line</Button>
          {errors['quote-add'] && <p className="zd-error">{errors['quote-add']}</p>}
        </div>
        <TextArea id="quote-note" label="Note to the customer" optional rows={2} maxLength={500} value={note} onChange={event => setNote(event.target.value)} />
        <p className="ad-result">Total: <strong>{money(totalOf(items))}</strong></p>
        <div className="ad-inline">
          <Button size="sm" onClick={() => setSending(true)}>Send to customer</Button>
          <Button size="sm" variant="outline" loading={busy && !sending} onClick={() => save(false)}>Save without sending</Button>
        </div>
      </div>
      <ActionDialog open={sending} onClose={() => setSending(false)} title="Send this quotation?" confirmLabel="Send quotation" onConfirm={() => save(true)}>
        <p>The customer is asked to approve {money(totalOf(items))}. You can’t change the quotation after it is sent.</p>
      </ActionDialog>
    </Panel>
  );
}
