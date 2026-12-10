import { useState } from 'react';
import { ArrowDown, ArrowUp, Package, Plus, X } from 'lucide-react';
import { Button, IconButton, Modal } from '../../components/ui/index.js';
import { listProducts } from '../../services/adminService.js';
import { ListSearch, ListState } from '../components/ListControls.jsx';
import useAdminData from '../hooks/useAdminData.js';
import { useContentOptions, useProductSummaries } from './ContentContext.js';

const Thumb = ({ src }) => <span className="ad-product__image">{src ? <img src={src} alt="" loading="lazy" /> : <Package size={18} aria-hidden="true" />}</span>;

/** Search published products and add them. Already chosen ones are marked. */
function ProductDialog({ open, onClose, chosen, max, onAdd }) {
  const [q, setQ] = useState('');
  const { remember } = useContentOptions();
  const { data, error, loading, reload } = useAdminData(signal => (open ? listProducts({ q, status: 'published', sort: 'name:asc' }, signal) : Promise.resolve(null)), [q, open]);
  const full = chosen.length >= max;
  return (
    <Modal open={open} onClose={onClose} title="Choose products" footer={<Button onClick={onClose}>Done</Button>}>
      <div className="ad-stack-lg">
        <ListSearch label="Search products" placeholder="Name, SKU or brand" value={q} onChange={setQ} />
        {full && <p className="ad-muted" role="status">You have chosen {max}, the most this part can show.</p>}
        <ListState data={data} error={error} loading={loading} reload={reload} noun="product">
          {data?.items.length ? (
            <ul className="ad-picklist">
              {data.items.map(item => (
                <li key={item.id} className="ad-product">
                  <Thumb src={item.image} /><span className="ad-picklist__name">{item.name}<span className="ad-block ad-muted">{item.sku}</span></span>
                  {chosen.includes(item.id) ? <span className="ad-muted">Added</span>
                    : <Button size="sm" variant="outline" disabled={full} onClick={() => { remember([{ id: item.id, name: item.name, sku: item.sku, image: item.image }]); onAdd(item.id); }}>Add<span className="zd-visually-hidden"> {item.name}</span></Button>}
                </li>
              ))}
            </ul>
          ) : <p className="ad-empty">No published products match.</p>}
        </ListState>
      </div>
    </Modal>
  );
}

/** Ordered product ids. With `single`, value is one id or ''. */
export default function ProductPicker({ id, label, hint, error, value, max, onChange }) {
  const [open, setOpen] = useState(false);
  const items = useProductSummaries(value);
  const move = (index, step) => { const next = [...value]; next.splice(index + step, 0, next.splice(index, 1)[0]); onChange(next); };
  return (
    <div className="zd-field" role="group" aria-labelledby={`${id}-label`}>
      <span className="zd-label" id={`${id}-label`}>{label}</span>
      {value.length > 0 && (
        <ol className="ad-picklist">
          {value.map((productId, index) => {
            const item = items[index];
            const name = item?.missing ? 'Product no longer in the store' : item?.name || 'Loading…';
            return (
              <li key={productId} className="ad-product">
                <Thumb src={item?.image} /><span className={item?.missing ? 'ad-picklist__name ad-problem' : 'ad-picklist__name'}>{name}<span className="ad-block ad-muted">{item?.sku}</span></span>
                <span className="ad-row-actions">
                  {max > 1 && <><IconButton label={`Move ${name} up`} icon={<ArrowUp size={16} />} disabled={index === 0} onClick={() => move(index, -1)} /><IconButton label={`Move ${name} down`} icon={<ArrowDown size={16} />} disabled={index === value.length - 1} onClick={() => move(index, 1)} /></>}
                  <IconButton label={`Remove ${name}`} icon={<X size={16} />} onClick={() => { onChange(value.filter(other => other !== productId)); document.getElementById(id)?.focus(); }} />
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <div><Button id={id} size="sm" variant="outline" iconStart={<Plus size={16} aria-hidden="true" />} aria-invalid={error ? true : undefined} aria-describedby={error ? `${id}-error` : hint ? `${id}-hint` : undefined} onClick={() => setOpen(true)}>{max > 1 ? 'Add products' : value.length ? 'Change product' : 'Choose a product'}</Button></div>
      {hint && <p className="zd-hint" id={`${id}-hint`}>{hint} {max > 1 && `Up to ${max}.`}</p>}
      {error && <p className="zd-error" id={`${id}-error`}>{error}</p>}
      <ProductDialog open={open} onClose={() => setOpen(false)} chosen={value} max={max > 1 ? max : Infinity} onAdd={productId => { if (max > 1) onChange([...value, productId]); else { onChange([productId]); setOpen(false); } }} />
    </div>
  );
}
