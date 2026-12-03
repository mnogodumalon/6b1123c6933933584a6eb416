/**
 * Reservierung stornieren — 2-Schritt-Wizard.
 * Steps: 1) Offene Reservierung wählen → 2) Stornierung prüfen & bestätigen.
 * Reads: reservierungen (Code, Besucher, Aufführung, Gesamtpreis, Status). Writes: reservierungen (status=storniert, updateReservierungenEntry via Flow-Hook).
 * Composes: IntentWizardShell, EntitySelectStep, SummaryStep, SuccessStep.
 */
import { useState } from 'react';
import { IntentWizardShell, WizardStep } from '@/components/blocks/IntentWizardShell';
import { EntitySelectStep } from '@/components/blocks/EntitySelectStep';
import { SummaryStep } from '@/components/blocks/SummaryStep';
import { SuccessStep } from '@/components/blocks/SuccessStep';
import { fieldText, fieldNumber, fieldLookup } from '@/lib/journey';
import { useReservierungStornierenFlow } from '@/lib/journey/flows/ReservierungStornieren';
import { formatCurrency } from '@/lib/formatters';
import { tx } from '@/i18n';

export default function ReservierungStornierenPage() {
  const [step, setStep] = useState(1);
  const flow = useReservierungStornierenFlow({
    steps: { reservierungen: 1 },
    items: {
      reservierungen: (r, ctx) => {
        const name = `${fieldText(r, 'besucher_vorname')} ${fieldText(r, 'besucher_nachname')}`.trim();
        const preis = fieldNumber(r, 'gesamtpreis');
        const auffuehrung = ctx.ref('auffuehrung');
        return {
          id: r.id,
          title: fieldText(r, 'reservierungscode') || name,
          subtitle: [name, auffuehrung, preis != null ? formatCurrency(preis) : null].filter(Boolean).join(' · '),
          status: fieldLookup(r, 'status') ?? undefined,
        };
      },
    },
    where: {
      reservierungen: r => fieldLookup(r, 'status')?.key === 'reserviert',
    },
  });

  return (
    <IntentWizardShell
      title={tx('Reservierung stornieren')}
      currentStep={step}
      onStepChange={setStep}
      forms={flow.formList}
      draftKey={flow.draftKey}
      intro={{
        description: tx('Eine Reservierung auf Wunsch stornieren, damit die Plätze wieder frei werden.'),
        needs: [tx('Reservierungscode oder Name des Besuchers')],
      }}
    >
      <WizardStep label={tx('Reservierung')} description={tx('Suche die offene Reservierung, die storniert werden soll.')}>
        <EntitySelectStep
          {...flow.picks.reservierungen.select}
          {...flow.pick('reservierungen')}
          searchPlaceholder={tx('Code oder Name …')}
          emptyText={tx('Es gibt keine offene Reservierung, die storniert werden kann.')}
        />
      </WizardStep>
      <WizardStep label={tx('Prüfen')} description={tx('Stimmt die Reservierung? Mit dem Bestätigen wird sie storniert.')}>
        {!flow.submit.done && (
          <SummaryStep
            forms={flow.formList}
            submit={flow.submit}
            items={[{ key: 'neuer_status', label: tx('Neuer Status'), value: tx('Storniert') }]}
            whatHappensNext={tx('Die Reservierung wird storniert, die Plätze der Reservierung werden freigegeben.')}
          />
        )}
      </WizardStep>
      {flow.submit.result && (
        <SuccessStep
          result={flow.submit.result}
          forms={flow.formList}
          submit={flow.submit}
          undo={flow.undo}
          title={tx('Reservierung storniert')}
          whatHappensNext={tx('Die Plätze werden wieder frei. Bis zur Rücknahme bleibt die Reservierung storniert.')}
          next={[
            { label: tx('Weitere Reservierung stornieren'), onClick: () => { flow.reset(); setStep(1); } },
            { label: tx('Reservierung als bezahlt abhaken'), href: '#/intents/reservierung-bezahlt-abhaken' },
            { label: tx('Zum Dashboard'), href: '#/' },
          ]}
        />
      )}
    </IntentWizardShell>
  );
}
