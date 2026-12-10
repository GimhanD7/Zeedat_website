import { useState } from 'react';
import { ArrowDown, ArrowUp, ChevronDown, Plus, Trash2 } from 'lucide-react';
import { Button, Checkbox, IconButton, Select } from '../../../components/ui/index.js';
import { SECTION_TONES, SECTION_TYPES } from '../../../config/content.js';
import { newSection, sectionTitle } from '../../../utils/content.js';
import { cx } from '../../../utils/cx.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import Panel from '../../components/Panel.jsx';
import ContentFields from '../../content/ContentFields.jsx';
import DocumentPage from './DocumentPage.jsx';

export default function HomepageEditorPage() {
  return <DocumentPage documentKey="homepage">{form => <SectionList {...form} />}</DocumentPage>;
}

/** Sections in page order. Each can be moved, hidden or opened for editing. */
function SectionList({ value, errors, onChange }) {
  const { sections } = value;
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false);
  const [removing, setRemoving] = useState(null);
  const [status, setStatus] = useState('');
  const set = next => onChange({ ...value, sections: next });
  const update = (index, changes) => set(sections.map((section, position) => (position === index ? { ...section, ...changes } : section)));
  function move(index, step) {
    const next = [...sections];
    next.splice(index + step, 0, next.splice(index, 1)[0]);
    set(next);
    setStatus(`${SECTION_TYPES[sections[index].type].label} moved to position ${index + step + 1} of ${sections.length}.`);
  }
  return (
    <Panel title="Sections" description="Shown on the homepage from top to bottom." actions={<Button id="sections" size="sm" variant="outline" iconStart={<Plus size={16} aria-hidden="true" />} onClick={() => setAdding(true)}>Add section</Button>}>
      <ol className="ad-rows ad-rows--flush">
        {sections.map((section, index) => {
          const type = SECTION_TYPES[section.type];
          const invalid = Object.keys(errors).some(key => key.startsWith(`${section.id}-`));
          const expanded = open === section.id || invalid;
          return (
            <li key={section.id} className={cx('ad-rowitem', invalid && 'is-invalid', !section.enabled && 'is-off')}>
              <div className="ad-rowitem__head">
                <button type="button" className="ad-rowitem__toggle" aria-expanded={expanded} aria-controls={`section-${section.id}`} onClick={() => setOpen(expanded && !invalid ? null : section.id)}>
                  <ChevronDown size={16} aria-hidden="true" />
                  <span>{type.label}<span className="ad-block ad-muted">{section.enabled ? sectionTitle(section) : 'Hidden'}</span></span>
                </button>
                <span className="ad-row-actions">
                  <IconButton label={`Move ${type.label} up`} icon={<ArrowUp size={16} />} disabled={index === 0} onClick={() => move(index, -1)} />
                  <IconButton label={`Move ${type.label} down`} icon={<ArrowDown size={16} />} disabled={index === sections.length - 1} onClick={() => move(index, 1)} />
                  <IconButton label={`Remove ${type.label}`} icon={<Trash2 size={16} />} disabled={section.type === 'hero'} onClick={() => setRemoving(section)} />
                </span>
              </div>
              <div id={`section-${section.id}`} className="ad-rowitem__body" hidden={!expanded}>
                {expanded && (
                  <div className="ad-form">
                    <p className="ad-muted">{type.description}</p>
                    <Checkbox label="Show on the homepage" checked={section.enabled} disabled={section.type === 'hero'} onChange={event => update(index, { enabled: event.target.checked })} />
                    {type.tones && <Select id={`${section.id}-tone`} label="Background" value={section.tone} options={SECTION_TONES} onChange={event => update(index, { tone: event.target.value })} />}
                    <ContentFields fields={type.fields} value={section.props} errors={errors} prefix={`${section.id}-`} onChange={props => update(index, { props })} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="zd-visually-hidden" role="status">{status}</p>
      {adding && <AddSection sections={sections} onClose={() => setAdding(false)} onAdd={section => { set([...sections, section]); setOpen(section.id); setStatus(`${SECTION_TYPES[section.type].label} added at the bottom, hidden until you show it.`); }} />}
      <ActionDialog open={Boolean(removing)} onClose={() => setRemoving(null)} danger title={`Remove “${removing && SECTION_TYPES[removing.type].label}”?`} confirmLabel="Remove section" onConfirm={async () => { set(sections.filter(section => section.id !== removing.id)); }}>
        <p>Its text and choices are deleted from the draft. To keep them, hide the section instead.</p>
      </ActionDialog>
    </Panel>
  );
}

function AddSection({ sections, onClose, onAdd }) {
  const options = Object.entries(SECTION_TYPES).filter(([type, item]) => item.repeatable || !sections.some(section => section.type === type)).map(([value, item]) => ({ value, label: item.label }));
  const [type, setType] = useState(options[0].value);
  return (
    <ActionDialog open onClose={onClose} title="Add a section" confirmLabel="Add section" cancelLabel="Cancel" onConfirm={async () => onAdd(newSection(type, sections))}>
      <Select label="Section" value={type} options={options} hint={SECTION_TYPES[type].description} onChange={event => setType(event.target.value)} />
    </ActionDialog>
  );
}
