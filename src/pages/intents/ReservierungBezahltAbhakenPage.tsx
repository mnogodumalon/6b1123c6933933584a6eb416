/**
 * Reservierung als bezahlt abhaken — 3-Schritt-Wizard für die Abendkasse.
 * Steps: 1) Reservierung per Code finden → 2) Reservierung prüfen → 3) Als bezahlt abhaken.
 * Reads: reservierungen (open ones, via the flow hook). Writes: reservierungen (status, bezahlt_am — updated by the hook's plan).
 * Composes: IntentWizardShell, EntitySelectStep, StepNav, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { StepNav } from '@/components/blocks/StepNav';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldLookup } from '@/lib/journey';
import { useReservierungBezahltAbhakenFlow } from '@/lib/journey/flows/ReservierungBezahltAbhaken';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

export default function ReservierungBezahltAbhakenPage() {
  const [step, setStep] = useState(1);
  const flow = useReservierungBezahltAbhakenFlow({
    steps: { reservierungen: 1 },
    items: {
      reservierungen: (r, ctx) => ({
        id: r.id,
        title: `${fieldText(r, 'reservierungscode') || '—'} · ${fieldText(r, 'besucher_vorname')} ${fieldText(r, 'besucher_nachname')}`.trim(),
        subtitle: ctx.ref('auffuehrung'),
      }),
    },
    where: {
      reservierungen: r => {
        const s = fieldLookup(r, 'status')?.key;
        return !s || s === 'reserviert';
      },
    },
  });

  const selectedId = flow.pick('reservierungen').selectedId;
  const record = selectedId ? flow.picks.reservierungen.recordOf(selectedId) : undefined;

  const rows: { label: string; value: string }[] = record
    ? [
        { label: tx('Reservierungscode'), value: fieldText(record, 'reservierungscode') || '—' },
        { label: tx('Aufführung'), value: flow.picks.reservierungen.refLabel(record, 'auffuehrung') ?? '—' },
        { label: tx('Name'), value: `${fieldText(record, 'besucher_vorname')} ${fieldText(record, 'besucher_nachname')}`.trim() || '—' },
        { label: tx('Erwachsene (14 €)'), value: String(fieldNumber(record, 'anzahl_erwachsene') ?? 0) },
        { label: tx('Ermäßigt (9 €)'), value: String(fieldNumber(record, 'anzahl_ermaessigt') ?? 0) },
        { label: tx('Status'), value: fieldLookup(record, 'status')?.label ?? '—' },
      ]
    : [];
  const total = record ? fieldNumber(record, 'gesamtpreis') : null;

  return (
    <IntentWizardShell
      title={tx('Reservierung als bezahlt abhaken')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Reservierung per Code finden und an der Abendkasse als bezahlt markieren.'),
        needs: [tx('Reservierungscode des Besuchers')],
      }}
    >
      <WizardStep label={tx('Reservierung')} description={tx('Gib den Reservierungscode ein oder wähle aus den offenen Reservierungen.')}>
        <EntitySelectStep
          {...flow.picks.reservierungen.select}
          {...flow.pick('reservierungen')}
          searchPlaceholder={tx('Code oder Name …')}
          emptyText={tx('Keine offene Reservierung gefunden.')}
        />
      </WizardStep>

      <WizardStep label={tx('Prüfen')} description={tx('Stimmen Aufführung, Name, Plätze und Preis?')} needs={['reservierungen']}>
        <div className="space-y-4">
          <div className="rounded-2xl border border-border bg-card p-4 overflow-hidden">
            <dl className="divide-y divide-border">
              {rows.map(r => (
                <div key={r.label} className="flex flex-wrap justify-between gap-2 py-2">
                  <dt className="text-sm text-muted-foreground">{r.label}</dt>
                  <dd className="min-w-0 truncate text-sm font-medium text-foreground">{r.value}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className="rounded-2xl bg-primary/10 p-4 text-center overflow-hidden">
            <p className="text-sm text-muted-foreground">{tx('Zu kassieren')}</p>
            <p className="text-3xl font-bold text-foreground">{total != null ? formatCurrency(total) : '—'}</p>
          </div>
          <StepNav onBack={() => setStep(1)} onNext={() => flow.validateStep(2)} nextStepLabel={tx('Als bezahlt abhaken')} />
        </div>
      </WizardStep>

      <WizardStep label={tx('Abhaken')} description={tx('Bestätige, dass der Betrag bezahlt wurde.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[
              { key: 'neuer_status', label: tx('Neuer Status'), value: tx('Bezahlt') },
              { key: 'betrag', label: tx('Gesamtpreis'), value: total != null ? formatCurrency(total) : '—' },
            ]}
            whatHappensNext={tx('Die Reservierung wird als bezahlt markiert, die Zahlungszeit wird jetzt festgehalten.')}
          />
        )}
      </WizardStep>

      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          actions={{ copy: false, print: false }}
          next={[
            { label: tx('Reservierung stornieren'), href: '#/intents/reservierung-stornieren' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
