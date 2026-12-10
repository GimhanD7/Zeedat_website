import { useEffect, useId, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import { ATTACHMENT_LIMITS } from '../../config/care.js';
import { checkAttachments, formatBytes } from '../../utils/attachments.js';
import { cx } from '../../utils/cx.js';

function Preview({ file }) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    const next = URL.createObjectURL(file);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [file]);
  return <span className="cr-files__thumb">{url && <img src={url} alt="" />}</span>;
}

/**
 * Optional images for a repair request: choose or drop, preview, remove.
 * The form sends them with the request (services/careService.js).
 */
export default function ImageAttachments({ files, onChange }) {
  const id = useId();
  const [rejected, setRejected] = useState([]);
  const [status, setStatus] = useState('');
  const [over, setOver] = useState(false);
  const types = Object.values(ATTACHMENT_LIMITS.types).join(', ');

  function add(list) {
    const result = checkAttachments(files, [...list]);
    setRejected(result.rejected);
    if (!result.accepted.length) return;
    const next = [...files, ...result.accepted];
    onChange(next);
    setStatus(`${next.length} of ${ATTACHMENT_LIMITS.maxFiles} images attached.`);
  }

  function remove(file) {
    onChange(files.filter(item => item !== file));
    setRejected([]);
    setStatus(`${file.name} removed.`);
    document.getElementById(id)?.focus();
  }

  return (
    <div className="cr-files" role="group" aria-labelledby={`${id}-label`}>
      <p className="zd-label" id={`${id}-label`}>Photos of the problem<span className="zd-label__optional"> (optional)</span></p>
      <div className={cx('cr-files__drop', over && 'is-over')}
        onDragOver={event => { event.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
        onDrop={event => { event.preventDefault(); setOver(false); add(event.dataTransfer.files); }}>
        <input id={id} className="cr-files__input" type="file" accept={Object.keys(ATTACHMENT_LIMITS.types).join(',')} multiple
          aria-describedby={`${id}-hint`} onChange={event => { add(event.target.files); event.target.value = ''; }} />
        <label htmlFor={id}><ImagePlus size={20} aria-hidden="true" />Choose images</label>
        <p className="zd-hint" id={`${id}-hint`}>
          Up to {ATTACHMENT_LIMITS.maxFiles} images, {types}, {formatBytes(ATTACHMENT_LIMITS.maxBytes)} each. Check that no passwords, messages or documents are visible.
        </p>
      </div>
      {rejected.length > 0 && (
        <ul className="cr-files__errors" role="alert">
          {rejected.map((item, index) => <li key={`${item.name}-${index}`}><strong>{item.name}</strong> {item.reason}</li>)}
        </ul>
      )}
      {files.length > 0 && (
        <ul className="cr-files__list" aria-label="Attached images">
          {files.map(file => (
            <li key={`${file.name}-${file.size}-${file.lastModified}`}>
              <Preview file={file} />
              <span className="cr-files__name">{file.name}<span>{formatBytes(file.size)}</span></span>
              <button type="button" className="cr-files__remove" onClick={() => remove(file)}><X size={18} aria-hidden="true" /><span className="zd-visually-hidden">Remove {file.name}</span></button>
            </li>
          ))}
        </ul>
      )}
      <p className="zd-visually-hidden" role="status">{status}</p>
    </div>
  );
}
