// Generated from the plan — the page „reservieren“: its workings are the hook, its look the block list.
import { DesignedPage, type BlockDrawers } from '@/components/public/DesignedPage';
import { DesignedEntry } from '@/components/public/DesignedEntry';
import { PAGE_BLOCKS } from '@/config/designs';
import { useReservierenPage } from '@/lib/journey/pages/Reservieren';

// the drawers of the block types this page has — nothing else is loaded with it
const DRAW = { entry: DesignedEntry } as unknown as BlockDrawers;

export default function Reservieren() {
  return <DesignedPage slug="reservieren" blocks={PAGE_BLOCKS['reservieren']} page={useReservierenPage()} draw={DRAW} />;
}
