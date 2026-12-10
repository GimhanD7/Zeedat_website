import { useState } from 'react';
import { Eye } from 'lucide-react';
import { Button } from '../../components/ui/index.js';
import { can } from '../../config/admin.js';
import { useAdminStore } from '../../store/adminStore.js';
import { formatShortDateTime } from '../../utils/dates.js';
import ActionDialog from '../components/ActionDialog.jsx';
import { Facts, Status } from '../components/Bits.jsx';
import Panel from '../components/Panel.jsx';

/** Draft and published state of a document, with everything that can be done to it. */
export default function PublishPanel({ document, dirty, busy, onSave, onPublish, onDiscard, onPreview }) {
  const [confirm, setConfirm] = useState(null);
  const session = useAdminStore(state => state.session);
  const manage = can(session, 'content.manage');
  const publish = can(session, 'content.publish');
  const pending = dirty || document.hasChanges;
  return (
    <Panel title="Publishing">
      <Facts items={[
        ['Status', <Status tone={pending ? 'active' : 'done'}>{dirty ? 'Unsaved changes' : document.hasChanges ? 'Draft not published' : 'Published'}</Status>],
        ['Published', document.publishedAt && `${formatShortDateTime(document.publishedAt)}, ${document.publishedBy}`],
        ['Last saved', `${formatShortDateTime(document.updatedAt)}, ${document.updatedBy}`],
      ]} />
      <div className="ad-stack">
        <Button variant="outline" block iconStart={<Eye size={16} aria-hidden="true" />} onClick={onPreview}>Preview</Button>
        {manage && <Button variant={publish ? 'outline' : 'primary'} block disabled={!dirty} loading={busy === 'save'} onClick={onSave}>Save draft</Button>}
        {publish && <Button block disabled={!pending} loading={busy === 'publish'} onClick={() => setConfirm('publish')}>Publish</Button>}
        {manage && document.hasChanges && !dirty && <Button variant="ghost" block onClick={() => setConfirm('discard')}>Discard draft</Button>}
        {!manage && <p className="ad-muted">You can view this content but not change it.</p>}
        {manage && !publish && <p className="ad-muted">Save your draft. Someone who can publish will put it on the site.</p>}
      </div>
      <ActionDialog open={confirm === 'publish'} onClose={() => setConfirm(null)} title="Publish these changes?" confirmLabel="Publish" onConfirm={async () => { onPublish(); }}>
        <p>Visitors see them straight away.</p>
      </ActionDialog>
      <ActionDialog open={confirm === 'discard'} onClose={() => setConfirm(null)} danger title="Discard this draft?" confirmLabel="Discard draft" onConfirm={onDiscard}>
        <p>The draft goes back to what is on the site now. This can’t be undone.</p>
      </ActionDialog>
    </Panel>
  );
}
