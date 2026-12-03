import { redirect } from 'next/navigation';
import { getSetting } from './db';

/**
 * The couples' supplier marketplace (Find suppliers, My plan, Messages, Saved, Compare, Documents, Asteria Plus).
 * Off until Asteria has suppliers live — couples only see the planning tools that work today.
 * Switched on in Admin → Settings.
 */
export async function marketOpen() {
  return (await getSetting('couple_market')) === '1';
}
/** Use at the top of a marketplace-only couple page: sends couples to the "coming soon" page while it's off. */
export async function needMarket() {
  if (!(await marketOpen())) redirect('/platform/couple/explore');
}
