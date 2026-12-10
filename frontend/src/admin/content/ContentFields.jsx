import { useId, useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, ImageIcon, Plus, Trash2, X } from 'lucide-react';
import { Button, Checkbox, IconButton, Select, TextArea, TextField } from '../../components/ui/index.js';
import { LINK_TARGETS } from '../../config/content.js';
import { infoPages } from '../../config/footer.js';
import { lookupProducts } from '../../services/adminService.js';
import { DISTRICTS } from '../../config/sriLanka.js';
import { cx } from '../../utils/cx.js';
import { emptyFields, emptyValue } from '../../utils/content.js';
import { useContentOptions } from './ContentContext.js';
import { MediaDialog } from './MediaLibrary.jsx';
import ProductPicker from './ProductPicker.jsx';

const blankFirst = (label, options) => [{ value: '', label }, ...options];

/** The fields of one part of the site, drawn from its definition in config/content.js. `prefix` makes control ids match the validation paths. */
export default function ContentFields({ fields, value, errors, prefix = '', onChange }) {
  return <div className="ad-form">{fields.map(field => <ContentField key={field.key} field={field} id={`${prefix}${field.key}`} value={value?.[field.key] ?? emptyValue(field)} errors={errors} onChange={next => onChange({ ...value, [field.key]: next })} />)}</div>;
}

const INPUTS = { time: { type: 'time' }, datetime: { type: 'datetime-local' }, phone: { type: 'tel', inputMode: 'tel' }, email: { type: 'email' }, url: { type: 'url', placeholder: 'https://' }, number: { inputMode: 'numeric' }, coordinate: { inputMode: 'decimal' }, postalCode: { inputMode: 'numeric', maxLength: 5 } };

function ContentField({ field, id, value, errors, onChange }) {
  const { categories } = useContentOptions();
  const common = { id, label: field.label, hint: field.hint, error: errors[id], optional: !field.required && ['text', 'longtext', 'cta', 'image'].includes(field.type) };
  switch (field.type) {
    case 'longtext': return <TextArea {...common} rows={3} maxLength={field.max} value={value} onChange={event => onChange(event.target.value)} />;
    case 'toggle': return <Checkbox id={id} label={field.label} checked={value} onChange={event => onChange(event.target.checked)} />;
    case 'choice': return <Select {...common} value={value} options={field.options} onChange={event => onChange(event.target.value)} />;
    case 'district': return <Select {...common} value={value} options={blankFirst('Not set', DISTRICTS.map(name => ({ value: name, label: name })))} onChange={event => onChange(event.target.value)} />;
    case 'category': return <Select {...common} value={value} options={blankFirst('Choose a category', categories.map(item => ({ value: item.slug, label: item.label })))} onChange={event => onChange(event.target.value)} />;
    case 'link': return <LinkField id={id} label={field.label} error={errors[id]} value={value} optional={!field.required} onChange={onChange} />;
    case 'cta': return <CtaField field={field} id={id} value={value} errors={errors} onChange={onChange} />;
    case 'image': return <ImageField field={field} id={id} value={value} errors={errors} onChange={onChange} />;
    case 'products': return <ProductPicker {...common} value={value} max={field.max} onChange={onChange} />;
    case 'product': return <ProductPicker {...common} value={value ? [value] : []} max={1} onChange={next => onChange(next[0] || '')} />;
    case 'subcategories': return <SubcategoriesField field={field} id={id} value={value} error={errors[id]} onChange={onChange} />;
    case 'group': return <GroupField field={field} id={id} value={value} errors={errors} onChange={onChange} />;
    case 'list': return <ListField field={field} id={id} value={value} errors={errors} onChange={onChange} />;
    default: return <TextField {...common} {...INPUTS[field.type]} maxLength={INPUTS[field.type]?.maxLength || (['text', 'url'].includes(field.type) ? field.max : undefined)} autoComplete="off" value={value ?? ''} onChange={event => onChange(event.target.value)} />;
  }
}

function GroupField({ field, id, value, errors, onChange }) {
  const on = !field.toggle || value[field.toggle];
  return (
    <fieldset className="ad-group">
      <legend>{field.label}</legend>
      {field.hint && <p className="zd-hint">{field.hint}</p>}
      {field.toggle && <Checkbox id={`${id}-${field.toggle}`} label={`Show the ${field.label.toLowerCase()}`} checked={value[field.toggle]} onChange={event => onChange({ ...value, [field.toggle]: event.target.checked })} />}
      {on && <ContentFields fields={field.fields} value={value} errors={errors} prefix={`${id}-`} onChange={onChange} />}
    </fieldset>
  );
}

/** Link to a page of this site: what to open, then which one. Addresses can't be typed, so a link can't leave the site or break. */
export function LinkField({ id, label, error, value, optional, onChange }) {
  const { categories, brands, sections } = useContentOptions();
  const target = LINK_TARGETS.find(item => value && item.link.route === value.route && (item.link.section || '') === (value.section || ''));
  const category = target?.needs === 'category' && categories.find(item => item.slug === value.slug);
  const set = changes => onChange({ ...value, ...changes });
  const second = { id: `${id}-which`, 'aria-invalid': error ? true : undefined };
  return (
    <div className="ad-form__row">
      <Select id={id} label={label} error={error} value={target?.id || ''} options={blankFirst(optional ? 'Nothing' : 'Choose a page', LINK_TARGETS.map(item => ({ value: item.id, label: item.label })))}
        onChange={event => onChange(LINK_TARGETS.find(item => item.id === event.target.value)?.link || null)} />
      {target?.needs === 'category' && <Select {...second} label="Category" value={value.slug || ''} options={blankFirst('Choose a category', categories.map(item => ({ value: item.slug, label: item.label })))} onChange={event => onChange({ route: 'category', slug: event.target.value })} />}
      {category && <Select id={`${id}-sub`} label="Sub-category" value={value.sub || ''} options={blankFirst('The whole category', category.subcategories.map(item => ({ value: item.slug, label: item.label })))} onChange={event => onChange({ route: 'category', slug: value.slug, ...(event.target.value && { sub: event.target.value }) })} />}
      {target?.needs === 'brand' && <Select {...second} label="Brand" value={value.slug || ''} options={blankFirst('Choose a brand', brands.map(item => ({ value: item.slug, label: item.name })))} onChange={event => set({ slug: event.target.value })} />}
      {target?.needs === 'info' && <Select {...second} label="Information page" value={value.slug || ''} options={blankFirst('Choose a page', infoPages.map(page => ({ value: page.slug, label: page.title })))} onChange={event => set({ slug: event.target.value })} />}
      {target?.needs === 'anchor' && <Select {...second} label="Section" value={value.id || ''} options={blankFirst('Choose a section', sections.map(section => ({ value: section.id, label: section.label })))} onChange={event => set({ id: event.target.value })} />}
      {target?.needs === 'product' && <ProductLink id={`${id}-which`} value={value} onChange={onChange} />}
    </div>
  );
}

/** Product links are kept by slug, the address shoppers see; the picker works with ids. */
function ProductLink({ id, value, onChange }) {
  const [chosen, setChosen] = useState('');
  async function pick([productId]) {
    setChosen(productId || '');
    const [found] = productId ? await lookupProducts([productId]).catch(() => []) : [];
    onChange(found ? { route: 'product', slug: found.slug } : { route: 'product' });
  }
  return (
    <div>
      <ProductPicker id={id} label="Product" value={chosen ? [chosen] : []} max={1} onChange={pick} />
      {!chosen && value.slug && <p className="zd-hint">Now: {value.slug.replaceAll('-', ' ')}</p>}
    </div>
  );
}

function CtaField({ field, id, value, errors, onChange }) {
  const set = changes => { const next = { label: '', link: null, ...value, ...changes }; onChange(!field.required && !next.label && !next.link ? null : next); };
  return (
    <fieldset className="ad-group ad-group--plain">
      <legend>{field.label}{!field.required && <span className="zd-label__optional"> (optional)</span>}</legend>
      <TextField id={`${id}-label`} label="Text" value={value?.label || ''} maxLength={40} autoComplete="off" error={errors[`${id}-label`]} onChange={event => set({ label: event.target.value })} />
      <LinkField id={id} label="Opens" value={value?.link || null} error={errors[id]} optional={!field.required} onChange={link => set({ link })} />
    </fieldset>
  );
}

function ImageField({ field, id, value, errors, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <fieldset className="ad-group ad-group--plain">
      <legend>{field.label}{!field.required && <span className="zd-label__optional"> (optional)</span>}</legend>
      <div className="ad-imagefield">
        <span className="ad-imagefield__preview">{value ? <img src={value.src} alt="" /> : <ImageIcon size={22} aria-hidden="true" />}</span>
        <div className="ad-inline">
          <Button id={id} size="sm" variant="outline" aria-invalid={errors[id] ? true : undefined} aria-describedby={errors[id] ? `${id}-error` : undefined} onClick={() => setOpen(true)}>{value ? 'Change image' : 'Choose image'}</Button>
          {value && !field.required && <Button size="sm" variant="ghost" onClick={() => { onChange(null); document.getElementById(id)?.focus(); }}>Remove image</Button>}
        </div>
      </div>
      {errors[id] && <p className="zd-error" id={`${id}-error`}>{errors[id]}</p>}
      {value && <TextField id={`${id}-alt`} label="Image description" hint="Says what the image shows, for people who can’t see it." value={value.alt} maxLength={160} autoComplete="off" error={errors[`${id}-alt`]} onChange={event => onChange({ ...value, alt: event.target.value })} />}
      {value && field.caption && <TextField id={`${id}-caption`} label="Caption" optional value={value.caption || ''} maxLength={80} autoComplete="off" error={errors[`${id}-caption`]} onChange={event => onChange({ ...value, caption: event.target.value })} />}
      <MediaDialog open={open} onClose={() => setOpen(false)} onPick={item => onChange({ ...(field.caption && { caption: '' }), ...value, src: item.src, alt: item.alt })} />
    </fieldset>
  );
}

function SubcategoriesField({ field, id, value, error, onChange }) {
  const { categories } = useContentOptions();
  const [department, setDepartment] = useState(field.category || '');
  const label = item => { const [slug, sub] = field.category ? [field.category, item] : [item.department, item.sub]; return categories.find(category => category.slug === slug)?.subcategories.find(entry => entry.slug === sub)?.label || (field.category ? item : item.sub); };
  const options = categories.find(category => category.slug === department)?.subcategories || [];
  const has = sub => value.some(item => (field.category ? item === sub : item.department === department && item.sub === sub));
  return (
    <fieldset className="ad-group ad-group--plain">
      <legend>{field.label}</legend>
      <ul className="ad-chips" aria-label={field.label}>
        {value.map((item, index) => <li key={label(item) + index}>{label(item)}<button type="button" onClick={() => { onChange(value.filter(other => other !== item)); document.getElementById(id)?.focus(); }}><X size={14} aria-hidden="true" /><span className="zd-visually-hidden">Remove {label(item)}</span></button></li>)}
      </ul>
      <div className="ad-form__row">
        {!field.category && <Select id={`${id}-department`} label="Category" value={department} options={blankFirst('Choose a category', categories.map(item => ({ value: item.slug, label: item.label })))} onChange={event => setDepartment(event.target.value)} />}
        <Select id={id} label="Add a sub-category" error={error} value="" disabled={!department || value.length >= field.max} hint={value.length >= field.max ? `Up to ${field.max}.` : undefined}
          options={blankFirst(department ? 'Choose one to add' : 'Choose a category first', options.filter(item => !has(item.slug)).map(item => ({ value: item.slug, label: item.label })))}
          onChange={event => { if (event.target.value) onChange([...value, field.category ? event.target.value : { department, sub: event.target.value }]); }} />
      </div>
    </fieldset>
  );
}

/** Repeated rows. Each row folds away; a row with an error opens itself. */
function ListField({ field, id, value, errors, onChange }) {
  const { categories } = useContentOptions();
  const [open, setOpen] = useState(null);
  const statusId = useId();
  const [status, setStatus] = useState('');
  const full = value.length >= field.max;
  const nameOf = (row, index) => {
    const key = field.rowLabel;
    const text = key && (field.fields.find(item => item.key === key)?.type === 'category' ? categories.find(item => item.slug === row[key])?.label : row[key]);
    return text || `${field.noun[0].toUpperCase()}${field.noun.slice(1)} ${index + 1}`;
  };
  const focusAdd = () => setTimeout(() => document.getElementById(id)?.focus(), 0);
  function move(index, step) {
    const next = [...value];
    next.splice(index + step, 0, next.splice(index, 1)[0]);
    onChange(next);
    setOpen(null);
    setStatus(`Moved to position ${index + step + 1}.`);
  }
  return (
    <fieldset className="ad-group">
      <legend>{field.label}</legend>
      {field.hint && <p className="zd-hint">{field.hint}</p>}
      {value.length > 0 && (
        <ol className="ad-rows">
          {value.map((row, index) => {
            const invalid = Object.keys(errors).some(key => key.startsWith(`${id}-${index}-`));
            const expanded = open === index || invalid;
            const name = nameOf(row, index);
            return (
              <li key={index} className={cx('ad-rowitem', invalid && 'is-invalid')}>
                <div className="ad-rowitem__head">
                  <button type="button" className="ad-rowitem__toggle" aria-expanded={expanded} aria-controls={`${id}-${index}-body`} onClick={() => setOpen(expanded && !invalid ? null : index)}><ChevronDown size={16} aria-hidden="true" />{name}</button>
                  <span className="ad-row-actions">
                    <IconButton label={`Move ${name} up`} icon={<ArrowUp size={16} />} disabled={index === 0} onClick={() => move(index, -1)} />
                    <IconButton label={`Move ${name} down`} icon={<ArrowDown size={16} />} disabled={index === value.length - 1} onClick={() => move(index, 1)} />
                    <IconButton label={`Remove ${name}`} icon={<Trash2 size={16} />} disabled={value.length <= (field.min || 0)} onClick={() => { onChange(value.filter((_, position) => position !== index)); setOpen(null); setStatus(`${name} removed.`); focusAdd(); }} />
                  </span>
                </div>
                <div id={`${id}-${index}-body`} className="ad-rowitem__body" hidden={!expanded}>
                  {expanded && <ContentFields fields={field.fields} value={row} errors={errors} prefix={`${id}-${index}-`} onChange={next => onChange(value.map((other, position) => (position === index ? next : other)))} />}
                </div>
              </li>
            );
          })}
        </ol>
      )}
      <div className="ad-inline">
        <Button id={id} size="sm" variant="outline" disabled={full} aria-invalid={errors[id] ? true : undefined} iconStart={<Plus size={16} aria-hidden="true" />} onClick={() => { onChange([...value, emptyFields(field.fields)]); setOpen(value.length); }}>Add {field.noun}</Button>
        {full && <span className="ad-muted">Up to {field.max}.</span>}
      </div>
      {errors[id] && <p className="zd-error">{errors[id]}</p>}
      <p className="zd-visually-hidden" role="status" id={statusId}>{status}</p>
    </fieldset>
  );
}
