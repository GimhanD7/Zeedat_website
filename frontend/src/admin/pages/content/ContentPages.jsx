import { useState } from 'react';
import { Button, Checkbox, ErrorState, Skeleton, TextField, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { CONTENT_DOCUMENTS } from '../../../config/content.js';
import { deleteMedia, getCatalogueOptions, listContent, saveTaxonomy, updateMedia } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { formatBytes } from '../../../utils/attachments.js';
import { formatShortDateTime } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import { Facts, Status } from '../../components/Bits.jsx';
import Panel from '../../components/Panel.jsx';
import MediaLibrary from '../../content/MediaLibrary.jsx';
import useAdminData from '../../hooks/useAdminData.js';
import DocumentPage from './DocumentPage.jsx';

/** Everything on the site that staff can edit, and whether it has unpublished changes. */
export function ContentOverviewPage() {
  const { data, error, reload } = useAdminData(signal => listContent(signal), []);
  const link = (path, label, detail, status) => (
    <li key={path}>
      <a className="ad-link" href={adminHref('content', path)}>{label}</a>
      <p className="ad-muted">{detail}</p>
      {status}
    </li>
  );
  return (
    <AdminPage title="Website content" description="Change a draft, preview it, then publish. Visitors see only what is published.">
      {error ? <ErrorState compact title="The content could not load" actions={<Button size="sm" onClick={reload}>Try again</Button>}><p>{error.message}</p></ErrorState>
        : !data ? <Skeleton height="20rem" /> : (
          <ul className="ad-card ad-directory">
            {data.map(item => link(CONTENT_DOCUMENTS[item.key].path, item.label, CONTENT_DOCUMENTS[item.key].description,
              <p><Status tone={item.hasChanges ? 'active' : 'done'}>{item.hasChanges ? 'Draft not published' : 'Published'}</Status> <span className="ad-muted">{formatShortDateTime(item.hasChanges ? item.updatedAt : item.publishedAt)}</span></p>))}
            {link('media', 'Media library', 'Images used across the site.')}
          </ul>
        )}
    </AdminPage>
  );
}

/** Which categories the store shows. Separate from the draft: it belongs to the catalogue and applies at once. */
function CategoryVisibility() {
  const { data, reload } = useAdminData(() => getCatalogueOptions(), []);
  const [target, setTarget] = useState(null);
  const manage = can(useAdminStore(state => state.session), 'products.manage');
  if (!data) return null;
  return (
    <Panel title="Category visibility" description="Applies straight away, without publishing.">
      <div className="ad-stack">
        {data.categories.map(category => <Checkbox key={category.slug} label={category.label} checked={category.visible} disabled={!manage} onChange={() => setTarget(category)} />)}
        <a className="ad-link" href={adminHref('products', 'categories')}>Change names and order</a>
      </div>
      <ActionDialog open={Boolean(target)} onClose={() => setTarget(null)} title={`${target?.visible ? 'Hide' : 'Show'} ${target?.label}?`} confirmLabel={target?.visible ? 'Hide category' : 'Show category'}
        onConfirm={async () => { await saveTaxonomy('category', target.slug, { ...target, visible: !target.visible }); toast.success(target.visible ? 'Category hidden' : 'Category shown', { message: target.label }); reload(); }}>
        <p>{target?.visible ? 'It leaves the menu, the shop and the homepage, and its products can’t be browsed. Nothing is deleted.' : 'It returns to the menu and the shop with its products.'}</p>
      </ActionDialog>
    </Panel>
  );
}

export const NavigationPage = () => <DocumentPage documentKey="navigation" aside={<CategoryVisibility />} />;
export const FooterPage = () => <DocumentPage documentKey="footer" />;
export const BusinessPage = () => <DocumentPage documentKey="business" />;
export const SeoPage = () => <DocumentPage documentKey="seo" />;

export function MediaPage() {
  const [item, setItem] = useState(null);
  const [version, setVersion] = useState(0);
  return (
    <AdminPage title="Media library" back={{ href: adminHref('content'), label: 'Website content' }} description="Use images you own or may publish. Describe each one for people who can’t see it.">
      <MediaLibrary onPick={setItem} version={version} />
      {item && <MediaDetails key={item.id} item={item} onClose={() => setItem(null)} onChanged={() => setVersion(value => value + 1)} />}
    </AdminPage>
  );
}

function MediaDetails({ item, onClose, onChanged }) {
  const [alt, setAlt] = useState(item.alt);
  const [deleting, setDeleting] = useState(false);
  const manage = can(useAdminStore(state => state.session), 'content.manage');
  if (deleting) {
    return (
      <ActionDialog open onClose={() => setDeleting(false)} danger title="Delete this image?" confirmLabel="Delete image" onConfirm={async () => { await deleteMedia(item.id); toast.success('Image deleted', { message: item.name }); onClose(); onChanged(); }}>
        <p>{item.name} is removed from the library. This can’t be undone.</p>
      </ActionDialog>
    );
  }
  return (
    <ActionDialog open size="md" onClose={onClose} title={item.name} confirmLabel={manage ? 'Save description' : 'Close'} cancelLabel="Cancel"
      onConfirm={async () => { if (!manage) return; await updateMedia(item.id, { alt }); toast.success('Description saved'); onChanged(); }}>
      {({ errors }) => (
        <>
          <span className="ad-media__large"><img src={item.src} alt={item.alt} /></span>
          <TextField id="media-alt" label="Image description" value={alt} maxLength={160} autoComplete="off" disabled={!manage} error={errors.alt} onChange={event => setAlt(event.target.value)} hint="New uses of this image start with it. Places already using the image keep their own." />
          <Facts items={[['Size', [item.width && `${item.width} × ${item.height} pixels`, formatBytes(item.bytes)].filter(Boolean).join(', ')], ['Added', formatShortDateTime(item.createdAt)], ['Used in', item.usedIn.join(', ') || 'Nothing yet']]} />
          {manage && !item.usedIn.length && <div><Button size="sm" variant="outline" onClick={() => setDeleting(true)}>Delete image</Button></div>}
        </>
      )}
    </ActionDialog>
  );
}
