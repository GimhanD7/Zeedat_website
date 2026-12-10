import { useRef, useState } from 'react';
import { ErrorSummary, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { CONTENT_DOCUMENTS } from '../../../config/content.js';
import { discardContent, getContent, publishContent, saveContent } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { cleanDocument, sectionTitle, validateDocument } from '../../../utils/content.js';
import { SECTION_TYPES } from '../../../config/content.js';
import { adminHref } from '../../../utils/routes.js';
import AdminPage from '../../components/AdminPage.jsx';
import AuditTrail from '../../components/AuditTrail.jsx';
import Panel from '../../components/Panel.jsx';
import RecordState from '../../components/RecordState.jsx';
import ContentFields from '../../content/ContentFields.jsx';
import { ContentProvider, useContentOptionsSource } from '../../content/ContentContext.js';
import PreviewDialog from '../../content/PreviewDialog.jsx';
import PublishPanel from '../../content/PublishPanel.jsx';
import useAdminData from '../../hooks/useAdminData.js';
import useUnsavedGuard from '../../hooks/useUnsavedGuard.jsx';

const BACK = { href: adminHref('content'), label: 'Website content' };

/**
 * Editor for one content document: load, edit, save a draft, preview, publish
 * or discard. `children({ value, errors, onChange })` draws the form; without
 * it the form comes from the document's field definition.
 */
export default function DocumentPage({ documentKey, aside, children }) {
  const { data, error, reload } = useAdminData(async signal => {
    const [document, homepage] = await Promise.all([getContent(documentKey, signal), documentKey === 'homepage' ? null : getContent('homepage', signal)]);
    return { document, homepage: (homepage || document).draft };
  }, [documentKey]);
  if (!data) return <RecordState error={error} reload={reload} back={BACK} noun="content" />;
  return <Editor key={data.document.key} initial={data.document} homepage={data.homepage} aside={aside}>{children}</Editor>;
}

function Editor({ initial, homepage, aside, children }) {
  const [document, setDocument] = useState(initial);
  const [value, setValue] = useState(initial.draft);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(null);
  const [preview, setPreview] = useState(false);
  const summaryRef = useRef(null);
  const manage = can(useAdminStore(state => state.session), 'content.manage');
  const { label, description, fields } = CONTENT_DOCUMENTS[document.key];
  const dirty = JSON.stringify(value) !== JSON.stringify(document.draft);
  const guard = useUnsavedGuard(dirty && !busy);
  const { sections } = document.key === 'homepage' ? value : homepage;
  const options = useContentOptionsSource(sections.filter(section => section.enabled).map(section => ({ id: section.id, label: sectionTitle(section) || SECTION_TYPES[section.type].label })));

  const focusSummary = () => setTimeout(() => summaryRef.current?.focus(), 80); // after the dialog returns focus to its button
  const accept = next => { setDocument(next); setValue(next.draft); setErrors({}); };
  const change = next => { setValue(next); setErrors({}); };

  async function run(name, work, message) {
    setBusy(name);
    try {
      accept(await work());
      toast.success(message, { message: label });
    } catch (failure) {
      if (Object.keys(failure.fields || {}).length) { setErrors(failure.fields); focusSummary(); } else toast.error('That did not work', { message: failure.message });
    } finally { setBusy(null); }
  }
  const save = () => run('save', () => saveContent(document.key, value, { version: document.version }), 'Draft saved');
  async function publish() {
    const found = validateDocument(document.key, cleanDocument(document.key, value));
    if (Object.keys(found).length) { setErrors(found); focusSummary(); return; }
    await run('publish', async () => {
      const saved = dirty ? await saveContent(document.key, value, { version: document.version }) : document;
      if (dirty) setDocument(saved);
      return publishContent(document.key, { version: saved.version });
    }, 'Published');
  }

  const form = { value, errors, onChange: change };
  return (
    <AdminPage title={label} description={description} back={BACK}>
      {guard}
      <ErrorSummary ref={summaryRef} errors={errors} className="ad-summary" title="Complete these before you publish" />
      <ContentProvider value={options}>
        <div className="ad-columns">
          <fieldset className="ad-columns__main ad-plain" disabled={!manage || Boolean(busy)}>
            <legend className="zd-visually-hidden">{label}</legend>
            {children ? children(form) : <Panel title="Content"><ContentFields fields={fields} {...form} /></Panel>}
          </fieldset>
          <div className="ad-columns__side ad-columns__side--sticky">
            <PublishPanel document={document} dirty={dirty} busy={busy} onSave={save} onPublish={publish} onPreview={() => setPreview(true)}
              onDiscard={async () => { accept(await discardContent(document.key, { version: document.version })); toast.success('Draft discarded', { message: label }); }} />
            {aside}
            <AuditTrail type="content" id={document.key} version={document.version} />
          </div>
        </div>
      </ContentProvider>
      <PreviewDialog open={preview} onClose={() => setPreview(false)} documents={{ [document.key]: cleanDocument(document.key, value) }} />
    </AdminPage>
  );
}
