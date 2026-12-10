import { useId, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { Button, Modal, toast } from '../../components/ui/index.js';
import { can } from '../../config/admin.js';
import { MEDIA_LIMITS } from '../../config/content.js';
import { listMedia, uploadMedia } from '../../services/adminService.js';
import { useAdminStore } from '../../store/adminStore.js';
import { checkAttachments, formatBytes } from '../../utils/attachments.js';
import { cx } from '../../utils/cx.js';
import { ListSearch, ListState } from '../components/ListControls.jsx';
import useAdminData from '../hooks/useAdminData.js';

/** Upload area: checks type and size here for quick feedback; the server checks the real file again. */
function UploadDrop({ onUploaded }) {
  const inputId = useId();
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [problems, setProblems] = useState([]);
  async function add(list) {
    const { accepted, rejected } = checkAttachments([], [...list], MEDIA_LIMITS);
    const failed = rejected.map(item => `${item.name} ${item.reason}`);
    setBusy(true);
    const done = [];
    for (const file of accepted) {
      try { done.push(await uploadMedia(file)); } catch (error) { failed.push(`${file.name}: ${error.message}`); }
    }
    setBusy(false);
    setProblems(failed);
    if (done.length) { toast.success(done.length === 1 ? 'Image added' : `${done.length} images added`); onUploaded(done); }
  }
  return (
    <>
      <div className={cx('ad-drop', over && 'is-over')} aria-busy={busy || undefined} onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={event => { event.preventDefault(); setOver(false); if (!busy) add(event.dataTransfer.files); }}>
        <input id={inputId} className="ad-drop__input" type="file" multiple disabled={busy} accept={Object.keys(MEDIA_LIMITS.types).join(',')} aria-describedby={`${inputId}-hint`} onChange={event => { add([...event.target.files]); event.target.value = ''; }} />
        <label htmlFor={inputId}><ImagePlus size={19} aria-hidden="true" />{busy ? 'Uploading…' : 'Upload images'}</label>
        <p className="zd-hint" id={`${inputId}-hint`}>Or drop them here. {Object.values(MEDIA_LIMITS.types).join(', ')}, up to {formatBytes(MEDIA_LIMITS.maxBytes)} each.</p>
      </div>
      {problems.length > 0 && <ul className="ad-failure ad-failure--list" role="alert">{problems.map(problem => <li key={problem}>{problem}</li>)}</ul>}
    </>
  );
}

/** Searchable image grid with upload. `onPick(item)` runs when an image is pressed. */
export default function MediaLibrary({ onPick, pickLabel = 'Edit', version = 0 }) {
  const [query, setQuery] = useState({ q: '', page: 1 });
  const { data, error, loading, reload } = useAdminData(signal => listMedia(query, signal), [query, version]);
  const manage = can(useAdminStore(state => state.session), 'content.manage');
  return (
    <div className="ad-stack-lg">
      {manage && <UploadDrop onUploaded={done => { if (pickLabel !== 'Edit' && done.length === 1) onPick(done[0]); else reload(); }} />}
      <ListSearch label="Search images" placeholder="File name or description" value={query.q} onChange={q => setQuery({ q, page: 1 })} />
      <ListState data={data} error={error} loading={loading} reload={reload} noun="image">
        {data?.items.length ? (
          <ul className="ad-media">
            {data.items.map(item => (
              <li key={item.id}>
                <button type="button" onClick={() => onPick(item)}>
                  <span className="ad-media__image"><img src={item.src} alt="" loading="lazy" /></span>
                  <span className="ad-media__name"><span className="zd-visually-hidden">{pickLabel} </span>{item.alt || item.name}</span>
                  <span className="ad-muted">{[item.width && `${item.width} × ${item.height}`, formatBytes(item.bytes)].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        ) : <p className="ad-empty">No images match.</p>}
        {data?.pages > 1 && (
          <div className="ad-inline ad-media__pages">
            <Button size="sm" variant="outline" disabled={data.page === 1} onClick={() => setQuery({ ...query, page: data.page - 1 })}>Previous</Button>
            <span role="status">Page {data.page} of {data.pages}</span>
            <Button size="sm" variant="outline" disabled={data.page === data.pages} onClick={() => setQuery({ ...query, page: data.page + 1 })}>Next</Button>
          </div>
        )}
      </ListState>
    </div>
  );
}

export function MediaDialog({ open, onClose, onPick }) {
  return <Modal open={open} onClose={onClose} size="lg" title="Choose an image">{open && <MediaLibrary pickLabel="Use" onPick={item => { onPick(item); onClose(); }} />}</Modal>;
}
