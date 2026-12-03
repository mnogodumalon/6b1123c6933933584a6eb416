import { useMemo, useState } from 'react';
import { format, parseISO, isSameDay, addMinutes } from 'date-fns';
import { IconAlertTriangle, IconCalendarPlus, IconCheck, IconSearch, IconTicket, IconX } from '@tabler/icons-react';
import type { DashboardData } from '@/hooks/useDashboardData';
import { useEntityCrud } from '@/components/EntityCrud';
import { flowActionFor, countOf } from '@/config/plan';
import type { EnrichedReservierungen } from '@/types/enriched';
import { extractRecordId } from '@/services/livingAppsService';
import { formatCurrency } from '@/lib/formatters';
import { useClock, gruss, namen } from '@/lib/polish';
import { tx, appLabel, dateFnsLocale } from '@/i18n';
import { DashboardGrid } from '@/components/DashboardGrid';
import { WorkList } from '@/components/WorkList';
import { HeroBanner } from '@/components/HeroBanner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ChartWidget, type ChartRow, type ChartSegment } from '@/components/widgets/ChartWidget';

const DEFAULT_SEATS = 120;
const GRACE_MIN = 15;

export default function DashboardOverview({ data }: { data: DashboardData }) {
  const { auffuehrungen, reservierungen, reserviertePlaetze } = data;
  const clock = useClock();
  const [query, setQuery] = useState('');
  const [eveningId, setEveningId] = useState<string | null>(null);
  const [sel, setSel] = useState<ChartSegment<EnrichedReservierungen> | null>(null);
  const [showAll, setShowAll] = useState(false);

  const advance = (r: EnrichedReservierungen, to: 'bezahlt' | 'storniert') => flowActionFor('reservierungen', 'status', r.record_id, to);

  const crud = useEntityCrud(data, {
    footer: top => {
      if (top.type !== 'reservierungen') return undefined;
      if (top.record.fields.status?.key !== 'reserviert') return undefined;
      const go = advance(top.record, 'bezahlt');
      return go ? { label: tx('Als bezahlt abhaken'), onClick: go } : undefined;
    },
  });
  const enrichedReservierungen = crud.enriched.reservierungen;

  const startOf = (id: string | null | undefined) => {
    const a = auffuehrungen.find(x => x.record_id === id);
    return a?.fields.beginn ? parseISO(a.fields.beginn) : null;
  };
  const resStatus = (id: string | null) => reservierungen.find(r => r.record_id === id)?.fields.status?.key;

  // Freie Plätze: Plätze minus aktive Plätze einer noch gültigen Reservierung
  const evenings = useMemo(() => {
    const occupied = new Map<string, number>();
    for (const p of reserviertePlaetze) {
      if (p.fields.status?.key !== 'aktiv') continue;
      const rs = resStatus(extractRecordId(p.fields.reservierung));
      if (rs === 'storniert' || rs === 'verfallen') continue;
      const aid = extractRecordId(p.fields.auffuehrung);
      if (aid) occupied.set(aid, (occupied.get(aid) ?? 0) + 1);
    }
    return [...auffuehrungen]
      .sort((a, b) => (a.fields.beginn ?? '').localeCompare(b.fields.beginn ?? ''))
      .map(a => {
        const total = a.fields.anzahl_plaetze ?? DEFAULT_SEATS;
        const taken = occupied.get(a.record_id) ?? 0;
        return { a, total, taken, free: Math.max(0, total - taken) };
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auffuehrungen, reserviertePlaetze, reservierungen]);

  const todayEvenings = evenings.filter(e => e.a.fields.beginn && isSameDay(parseISO(e.a.fields.beginn), clock) && e.a.fields.status?.key !== 'abgesagt');
  const nextEvening = evenings.find(e => e.a.fields.beginn && parseISO(e.a.fields.beginn) >= clock && e.a.fields.status?.key !== 'abgesagt');
  const focus = todayEvenings.length > 0 ? todayEvenings : nextEvening ? [nextEvening] : [];
  const focusIds = new Set(focus.map(e => e.a.record_id));

  const aidOf = (r: EnrichedReservierungen) => extractRecordId(r.fields.auffuehrung);
  const nameOf = (r: EnrichedReservierungen) => [r.fields.besucher_vorname, r.fields.besucher_nachname].filter(Boolean).join(' ') || tx('Ohne Namen');
  const seatsOf = (r: EnrichedReservierungen) => (r.fields.anzahl_erwachsene ?? 0) + (r.fields.anzahl_ermaessigt ?? 0);

  const open = enrichedReservierungen.filter(r => r.fields.status?.key === 'reserviert');
  const expired = open.filter(r => {
    const s = startOf(aidOf(r));
    return s !== null && addMinutes(s, -GRACE_MIN) <= clock;
  });
  const expiredIds = new Set(expired.map(r => r.record_id));
  const openToday = open.filter(r => focusIds.has(aidOf(r) ?? '') && !expiredIds.has(r.record_id));

  const q = query.trim().toLowerCase();
  const baseRows = enrichedReservierungen.filter(r => {
    if (eveningId && aidOf(r) !== eveningId) return false;
    if (!q) return true;
    return [r.fields.reservierungscode, r.fields.besucher_vorname, r.fields.besucher_nachname, r.fields.email, r.fields.telefon]
      .some(v => (v ?? '').toLowerCase().includes(q));
  });
  const chartRows: ChartRow<EnrichedReservierungen>[] = baseRows.map(r => ({ id: `reservierungen:${r.record_id}`, data: r }));
  const listRows = baseRows
    .filter(r => !sel || sel.test({ id: `reservierungen:${r.record_id}`, data: r }))
    .sort((a, b) => {
      const ra = a.fields.status?.key === 'reserviert' ? 0 : 1;
      const rb = b.fields.status?.key === 'reserviert' ? 0 : 1;
      return ra - rb || (b.createdat ?? '').localeCompare(a.createdat ?? '');
    });
  const shownRows = showAll ? listRows : listRows.slice(0, 25);

  const statusWord = (r: EnrichedReservierungen) => {
    const k = r.fields.status?.key;
    const cls = k === 'bezahlt' ? 'text-emerald-600' : k === 'reserviert' ? 'text-amber-600' : k === 'verfallen' ? 'text-destructive' : 'text-muted-foreground';
    return <span className={`font-medium ${cls}`}>{r.fields.status?.label ?? '—'}</span>;
  };
  const fmtStart = (id: string | null) => {
    const s = startOf(id);
    return s ? format(s, 'EEE dd.MM. HH:mm', { locale: dateFnsLocale() }) : '';
  };

  const names = namen(openToday.map(r => r.fields.besucher_nachname ?? r.fields.besucher_vorname ?? ''));
  const contextLine = evenings.length === 0
    ? tx('Lege die erste Aufführung an, dann können Besucher Plätze reservieren.')
    : focus.length === 0
      ? tx('Alle Aufführungen sind vorbei.')
      : openToday.length > 0
        ? tx`${names} haben noch nicht bezahlt — ${countOf('reservierungen', openToday.length, appLabel('reservierungen'))} offen.`
        : tx`Für ${focus[0].a.fields.titel ?? ''} ist alles bezahlt — noch ${countOf('reserviertePlaetze', focus[0].free, appLabel('reservierte_plaetze'))} frei.`;

  const hero = auffuehrungen.length === 0 ? (
    crud.auffuehrungen.canWrite ? (
      <HeroBanner tone="primary" icon={<IconCalendarPlus size={18} />} action={{ label: tx('Erste Aufführung anlegen'), onClick: () => crud.auffuehrungen.openCreate({ anzahl_plaetze: DEFAULT_SEATS }) }}>
        {tx('Noch keine Aufführung — lege den ersten Abend an, damit Besucher reservieren können.')}
      </HeroBanner>
    ) : null
  ) : expired.length > 0 ? (
    <HeroBanner icon={<IconAlertTriangle size={18} />} action={{ label: tx('Verfallen setzen'), onClick: () => crud.reservierungen.openEdit(expired[0]) }}>
      <b>{namen(expired.map(r => r.fields.besucher_nachname ?? r.fields.besucher_vorname ?? ''))}</b>{' '}
      {tx`${countOf('reservierungen', expired.length, appLabel('reservierungen'))} nicht bezahlt — weniger als 15 Minuten vor Beginn, die Plätze verfallen und werden wieder frei.`}
    </HeroBanner>
  ) : null;

  const eveningCards = (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3">
      {evenings.map(({ a, total, free }) => {
        const active = eveningId === a.record_id;
        const cancelled = a.fields.status?.key === 'abgesagt';
        const pct = total > 0 ? Math.round(((total - free) / total) * 100) : 0;
        const d = a.fields.beginn ? parseISO(a.fields.beginn) : null;
        return (
          <button
            key={a.record_id}
            type="button"
            onClick={() => setEveningId(active ? null : a.record_id)}
            className={`min-w-0 overflow-hidden rounded-[27px] bg-card p-4 text-left shadow-lg transition ${active ? 'ring-2 ring-primary' : ''} ${cancelled ? 'opacity-60' : ''}`}
          >
            <div className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-medium text-muted-foreground">
                {d ? format(d, 'EEE dd.MM. · HH:mm', { locale: dateFnsLocale() }) : '—'}
              </span>
              {cancelled && <span className="text-xs font-medium text-destructive">{a.fields.status?.label}</span>}
              {!cancelled && free === 0 && <span className="text-xs font-medium text-amber-600">{a.fields.status?.label ?? tx('Ausverkauft')}</span>}
            </div>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight">{free}</span>
              <span className="text-sm text-muted-foreground">{tx`von ${total} Plätzen frei`}</span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div className={`h-full rounded-full ${pct >= 90 ? 'bg-amber-500' : 'bg-primary'}`} style={{ width: `${pct}%` }} />
            </div>
            <div className="mt-1 truncate text-xs text-muted-foreground">{a.fields.titel}</div>
          </button>
        );
      })}
    </div>
  );

  const finder = (
    <div className="overflow-hidden rounded-[27px] bg-card p-4 shadow-lg space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-0 flex-1 basis-56">
          <IconSearch size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder={tx('Code oder Name suchen …')}
            className="pl-9"
            aria-label={tx('Reservierung suchen')}
          />
        </div>
        {eveningId && (
          <Button variant="outline" size="sm" onClick={() => setEveningId(null)}>
            <IconX size={14} className="shrink-0" /> {tx('Alle Abende')}
          </Button>
        )}
      </div>
      {shownRows.length === 0 ? (
        <div className="py-10 text-center text-sm text-muted-foreground">
          <IconTicket size={48} className="mx-auto mb-2 text-muted-foreground" />
          {query ? tx('Keine Reservierung zu dieser Suche gefunden.') : tx('Noch keine Reservierungen.')}
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {shownRows.map(r => {
            const isOpen = r.fields.status?.key === 'reserviert';
            const pay = isOpen ? advance(r, 'bezahlt') : null;
            const cancel = isOpen || r.fields.status?.key === 'bezahlt' ? advance(r, 'storniert') : null;
            return (
              <li key={r.record_id} className="py-2">
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => crud.reservierungen.openDetail(r)}
                  onKeyDown={e => { if (e.key === 'Enter') crud.reservierungen.openDetail(r); }}
                  className="flex min-w-0 cursor-pointer flex-wrap items-center gap-x-3 gap-y-2 rounded-lg px-1 py-1 hover:bg-muted/50"
                >
                  <div className="min-w-0 flex-1 basis-48">
                    <div className="flex items-baseline gap-2">
                      <span className="truncate font-medium">{nameOf(r)}</span>
                      <span className="shrink-0 font-mono text-xs text-muted-foreground">{r.fields.reservierungscode}</span>
                    </div>
                    <div className="truncate text-xs text-muted-foreground">
                      {statusWord(r)} · {fmtStart(aidOf(r))} · {countOf('reserviertePlaetze', seatsOf(r), appLabel('reservierte_plaetze'))} · {formatCurrency(r.fields.gesamtpreis ?? 0)}
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2">
                    {pay && (
                      <Button size="sm" onClick={e => { e.stopPropagation(); pay(); }}>
                        <IconCheck size={14} className="shrink-0" /> {tx('Bezahlt')}
                      </Button>
                    )}
                    {cancel && (
                      <Button size="sm" variant="outline" onClick={e => { e.stopPropagation(); cancel(); }}>
                        {tx('Stornieren')}
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {listRows.length > 25 && (
        <Button variant="ghost" size="sm" onClick={() => setShowAll(v => !v)}>
          {showAll ? tx('Weniger anzeigen') : tx`Alle ${listRows.length} anzeigen`}
        </Button>
      )}
    </div>
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold tracking-tight">{tx('Abendkasse')}</h1>
          <p className="text-sm text-muted-foreground">{gruss(clock)} {contextLine}</p>
        </div>
        {crud.reservierungen.canWrite && auffuehrungen.length > 0 && (
          <Button onClick={() => crud.reservierungen.openCreate({ status: 'reserviert' })}>
            <IconTicket size={16} className="shrink-0" /> {tx('Reservierung erfassen')}
          </Button>
        )}
      </div>
      <DashboardGrid
        variant="split"
        hero={hero}
        kpis={evenings.length > 0 ? eveningCards : undefined}
        aside={
          <>
            <WorkList
              title={tx('Noch nicht bezahlt — heutiger Abend')}
              items={openToday.map(r => {
                const go = advance(r, 'bezahlt');
                return {
                  id: r.record_id,
                  title: nameOf(r),
                  secondLine: (
                    <>
                      <span className="font-medium text-amber-600">{r.fields.status?.label}</span>
                      <span className="text-muted-foreground"> · {r.fields.reservierungscode} · {formatCurrency(r.fields.gesamtpreis ?? 0)}</span>
                    </>
                  ),
                  action: go ? { label: tx('✓ Bezahlt'), onClick: go } : undefined,
                };
              })}
              onItemClick={id => { const r = enrichedReservierungen.find(x => x.record_id === id); if (r) crud.reservierungen.openDetail(r); }}
              empty={{ text: nextEvening ? tx`Alles bezahlt — nächster Abend: ${fmtStart(nextEvening.a.record_id)}` : tx('Keine offenen Reservierungen.') }}
            />
            <ChartWidget<EnrichedReservierungen>
              title={tx('Reservierungen nach Status')}
              rows={chartRows}
              dimension={{ kind: 'category', accessor: r => r.data.fields.status, label: tx('Status') }}
              interaction={{ mode: 'filter', selectedKey: sel?.key ?? null, onSelect: setSel }}
            />
          </>
        }
        primary={finder}
      />
      {crud.surfaces}
    </div>
  );
}
