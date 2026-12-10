import { useRef, useState } from 'react';
import { useParams } from 'react-router';
import { CalendarClock, Eye, Plus } from 'lucide-react';
import { Button, ErrorSummary, toast } from '../../../components/ui/index.js';
import { can } from '../../../config/admin.js';
import { CAMPAIGN_FIELDS, CAMPAIGN_STATES } from '../../../config/content.js';
import { deleteCampaign, getCampaign, getContent, listCampaigns, saveCampaign, setCampaignStatus } from '../../../services/adminService.js';
import { useAdminStore } from '../../../store/adminStore.js';
import { cleanCampaign, emptyFields, sectionTitle, validateCampaign } from '../../../utils/content.js';
import { formatShortDateTime, nowInSriLanka } from '../../../utils/dates.js';
import { adminHref } from '../../../utils/routes.js';
import ActionDialog from '../../components/ActionDialog.jsx';
import AdminPage from '../../components/AdminPage.jsx';
import AuditTrail from '../../components/AuditTrail.jsx';
import { Facts, Status } from '../../components/Bits.jsx';
import DataTable from '../../components/DataTable.jsx';
import { ListState } from '../../components/ListControls.jsx';
import Panel from '../../components/Panel.jsx';
import RecordState from '../../components/RecordState.jsx';
import SubNav from '../../components/SubNav.jsx';
import ContentFields from '../../content/ContentFields.jsx';
import { ContentProvider, useContentOptionsSource } from '../../content/ContentContext.js';
import PreviewDialog from '../../content/PreviewDialog.jsx';
import useAdminData from '../../hooks/useAdminData.js';
import useUnsavedGuard from '../../hooks/useUnsavedGuard.jsx';

const BACK = { href: adminHref('promotions'), label: 'Campaigns' };
/** Campaign times are kept as Sri Lanka wall-clock times. */
const when = value => (value ? formatShortDateTime(`${value}:00+05:30`) : null);
const CampaignStatus = ({ state }) => <Status tone={CAMPAIGN_STATES[state].tone}>{CAMPAIGN_STATES[state].label}</Status>;
const partsOf = campaign => [campaign.hero.enabled && 'Main banner', campaign.announcement.enabled && 'Announcement', campaign.offers.length && `${campaign.offers.length} ${campaign.offers.length === 1 ? 'offer' : 'offers'}`].filter(Boolean).join(', ') || 'Nothing yet';

export const PromotionNav = () => <SubNav label="Campaigns and coupons" items={[{ to: '/admin/promotions', label: 'Campaigns', end: true }, { to: '/admin/promotions/coupons', label: 'Coupons' }]} />;

/** The next three months as bars, so overlaps and gaps are easy to see. The table holds the same dates as text. */
function Schedule({ campaigns }) {
  const planned = campaigns.filter(campaign => ['scheduled', 'running'].includes(campaign.state)).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (!planned.length) return <p className="ad-empty">No campaigns are scheduled. Publish one to see it here.</p>;
  const time = value => Date.parse(`${value}:00+05:30`);
  const from = time(`${nowInSriLanka().slice(0, 8)}01T00:00`);
  const months = Array.from({ length: 4 }, (_, index) => { const [year, month] = nowInSriLanka().split('-').map(Number); const total = month - 1 + index; return time(`${year + Math.floor(total / 12)}-${String(total % 12 + 1).padStart(2, '0')}-01T00:00`); });
  const span = months[3] - from;
  const place = value => Math.min(100, Math.max(0, (value - from) / span * 100));
  return (
    <div className="ad-schedule">
      <div className="ad-schedule__months" aria-hidden="true">{months.slice(0, 3).map(month => <span key={month} style={{ left: `${place(month)}%` }}>{new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'Asia/Colombo' }).format(month)}</span>)}</div>
      <ul>
        {planned.map(campaign => (
          <li key={campaign.id}>
            <a className="ad-link" href={adminHref('promotions', campaign.id)}>{campaign.name}</a> <span className="ad-muted">{when(campaign.startsAt)} to {when(campaign.endsAt)}</span>
            <span className="ad-schedule__track" aria-hidden="true">
              <span className={campaign.state === 'running' ? 'is-running' : undefined} style={{ left: `${place(time(campaign.startsAt))}%`, right: `${100 - place(time(campaign.endsAt))}%` }} />
              <i style={{ left: `${place(Date.now())}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function CampaignsPage() {
  const { data, error, loading, reload } = useAdminData(signal => listCampaigns(signal), []);
  const manage = can(useAdminStore(state => state.session), 'promotions.manage');
  return (
    <AdminPage title="Campaigns" description="A campaign changes the homepage banner, the announcement or the offers between two dates, then the site goes back by itself."
      actions={manage && <Button size="sm" href={adminHref('promotions', 'new')} iconStart={<Plus size={16} aria-hidden="true" />}>New campaign</Button>}>
      <PromotionNav />
      <div className="ad-stack-lg">
        {data && <Panel title="Schedule" description="This month and the next two. The dark line is now."><Schedule campaigns={data} /></Panel>}
        <ListState data={data && { total: data.length }} error={error} loading={loading} reload={reload} noun="campaign">
          <DataTable caption="Campaigns" rows={data || []} emptyText="No campaigns yet." columns={[
            { key: 'name', header: 'Campaign', primary: true, sortable: true, render: row => <a className="ad-link" href={adminHref('promotions', row.id)}>{row.name}</a> },
            { key: 'state', header: 'Status', render: row => <CampaignStatus state={row.state} /> },
            { key: 'startsAt', header: 'Starts', sortable: true, render: row => when(row.startsAt) || 'Not set' },
            { key: 'endsAt', header: 'Ends', sortable: true, render: row => when(row.endsAt) || 'Not set' },
            { key: 'parts', header: 'Changes', wide: true, render: partsOf },
          ]} />
        </ListState>
      </div>
    </AdminPage>
  );
}

const blank = () => ({ ...emptyFields(CAMPAIGN_FIELDS), hero: { ...emptyFields(CAMPAIGN_FIELDS.find(field => field.key === 'hero').fields), enabled: false }, id: null, version: 0, status: 'draft', state: 'draft' });

export function CampaignPage() {
  const { campaignId } = useParams();
  const { data, error, reload } = useAdminData(async signal => {
    const [campaign, homepage] = await Promise.all([campaignId ? getCampaign(campaignId, signal) : blank(), getContent('homepage', signal).catch(() => null)]);
    return { campaign, homepage: homepage?.published };
  }, [campaignId]);
  if (!data) return <RecordState error={error} reload={reload} back={BACK} noun="campaign" />;
  return <CampaignForm key={data.campaign.id || 'new'} initial={data.campaign} homepage={data.homepage} />;
}

function CampaignForm({ initial, homepage }) {
  const [saved, setSaved] = useState(initial);
  const [campaign, setCampaign] = useState(initial);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [confirm, setConfirm] = useState(null);
  const [preview, setPreview] = useState(false);
  const summaryRef = useRef(null);
  const manage = can(useAdminStore(state => state.session), 'promotions.manage');
  const dirty = JSON.stringify(campaign) !== JSON.stringify(saved);
  const guard = useUnsavedGuard(dirty && !busy);
  const options = useContentOptionsSource((homepage?.sections || []).filter(section => section.enabled).map(section => ({ id: section.id, label: sectionTitle(section) || section.id })));
  const live = saved.status === 'published';
  const focusSummary = () => setTimeout(() => summaryRef.current?.focus(), 80);

  async function run(work, message) {
    setBusy(true);
    try {
      const next = await work();
      setSaved(next); setCampaign(next); setErrors({});
      toast.success(message, { message: next.name });
      if (!campaign.id) window.location.replace(adminHref('promotions', next.id));
    } catch (failure) {
      if (Object.keys(failure.fields || {}).length) { setErrors(failure.fields); focusSummary(); } else toast.error('That did not work', { message: failure.message });
    } finally { setBusy(false); }
  }
  function checked(publish) {
    const found = validateCampaign(cleanCampaign(campaign), { publish });
    setErrors(found);
    if (Object.keys(found).length) focusSummary();
    return !Object.keys(found).length;
  }
  const save = () => checked(live) && run(() => saveCampaign(campaign), 'Campaign saved');
  const publish = () => checked(true) && run(async () => {
    const current = dirty || !campaign.id ? await saveCampaign(campaign) : saved;
    return setCampaignStatus(current.id, 'published', { version: current.version });
  }, 'Campaign scheduled');

  return (
    <AdminPage title={saved.id ? saved.name : 'New campaign'} back={BACK} description="Turn on the parts you want to change. The rest of the site stays as it is.">
      {guard}
      <ErrorSummary ref={summaryRef} errors={errors} className="ad-summary" title="Check the highlighted fields" />
      <ContentProvider value={options}>
        <div className="ad-columns">
          <fieldset className="ad-columns__main ad-plain" disabled={!manage || busy}>
            <legend className="zd-visually-hidden">Campaign details</legend>
            <Panel title="Dates" description="Sri Lanka time."><ContentFields fields={CAMPAIGN_FIELDS.slice(0, 3)} value={campaign} errors={errors} onChange={next => { setCampaign(next); setErrors({}); }} /></Panel>
            <Panel title="What changes"><ContentFields fields={CAMPAIGN_FIELDS.slice(3)} value={campaign} errors={errors} onChange={next => { setCampaign(next); setErrors({}); }} /></Panel>
          </fieldset>
          <div className="ad-columns__side ad-columns__side--sticky">
            <Panel title="Status">
              <Facts items={[['Status', <CampaignStatus state={saved.state} />], ['Starts', when(saved.startsAt)], ['Ends', when(saved.endsAt)]]} empty="Not set" />
              <div className="ad-stack">
                <Button variant="outline" block iconStart={<Eye size={16} aria-hidden="true" />} onClick={() => setPreview(true)}>Preview</Button>
                {manage && <Button variant="outline" block disabled={!dirty} loading={busy} onClick={save}>{live ? 'Save changes' : 'Save draft'}</Button>}
                {manage && !live && <Button block disabled={busy} iconStart={<CalendarClock size={16} aria-hidden="true" />} onClick={() => setConfirm('publish')}>Schedule campaign</Button>}
                {manage && live && <Button variant="outline" block disabled={busy || dirty} onClick={() => setConfirm('stop')}>Take off the site</Button>}
                {manage && saved.id && !live && <Button variant="ghost" block disabled={busy} onClick={() => setConfirm('delete')}>Delete campaign</Button>}
                {!manage && <p className="ad-muted">You can view campaigns but not change them.</p>}
              </div>
            </Panel>
            {saved.id && <AuditTrail type="campaign" id={saved.id} version={saved.version} />}
          </div>
        </div>
      </ContentProvider>
      <PreviewDialog open={preview} onClose={() => setPreview(false)} documents={{}} campaigns={[cleanCampaign(campaign)]} />
      <ActionDialog open={confirm === 'publish'} onClose={() => setConfirm(null)} title="Schedule this campaign?" confirmLabel="Schedule campaign" onConfirm={async () => { publish(); }}>
        <p>It goes on the site at the start time and comes off at the end time. If the start has passed, it goes on now.</p>
      </ActionDialog>
      <ActionDialog open={confirm === 'stop'} onClose={() => setConfirm(null)} title="Take this campaign off the site?" confirmLabel="Take off the site"
        onConfirm={async () => { const next = await setCampaignStatus(saved.id, 'draft', { version: saved.version }); setSaved(next); setCampaign(next); toast.success('Campaign is a draft again', { message: next.name }); }}>
        <p>It becomes a draft and the normal content shows again.</p>
      </ActionDialog>
      <ActionDialog open={confirm === 'delete'} onClose={() => setConfirm(null)} danger title="Delete this campaign?" confirmLabel="Delete campaign"
        onConfirm={async () => { await deleteCampaign(saved.id); setCampaign(saved); toast.success('Campaign deleted', { message: saved.name }); setTimeout(() => { window.location.hash = adminHref('promotions'); }, 0); }}>
        <p>This can’t be undone.</p>
      </ActionDialog>
    </AdminPage>
  );
}
