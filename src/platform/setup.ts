import { db } from './db';
import type { Supplier } from './data';

/**
 * Step-by-step listing set-up for new suppliers.
 * Each step saves as they go, so they can leave and finish another time; the % fills as they add things.
 */
export const STEPS = [
  { key: 'business', title: 'Your business', blurb: 'What you do and where you are' },
  { key: 'about', title: 'About you', blurb: 'Tell couples what makes you special' },
  { key: 'photos', title: 'Photos', blurb: 'Show off your best work' },
  { key: 'packages', title: 'Packages & prices', blurb: 'What couples can book' },
  { key: 'extras', title: 'Extras & brochure', blurb: 'Optional add-ons' },
  { key: 'contact', title: 'Contact details', blurb: 'Shared once a couple books' },
  { key: 'review', title: 'Check & submit', blurb: 'Send it to Asteria for approval' },
] as const;
export type StepKey = (typeof STEPS)[number]['key'];
export const isStep = (k: string): k is StepKey => STEPS.some((s) => s.key === k);

export type Setup = {
  pct: number;
  done: Record<StepKey, boolean>;
  missing: string[]; // what still has to be done before it can be submitted
  photos: number; packages: number; extras: number;
  next: StepKey;
  submitted: boolean;
};

export async function setupOf(sup: Supplier): Promise<Setup> {
  const sql = await db();
  const [c] = await sql<{ photos: number; packages: number; extras: number }[]>`
    select (select count(*)::int from photos where supplier_id = ${sup.id}) as photos,
           (select count(*)::int from packages where supplier_id = ${sup.id}) as packages,
           (select count(*)::int from extras where supplier_id = ${sup.id}) as extras`;
  const about = sup.about.trim().length;
  // weights add up to 100; creating the account is the first 5%
  const parts: [boolean, number][] = [
    [true, 5],
    [!!sup.category, 10],
    [!!sup.region && !!sup.town, 10],
    [about >= 60, 15],
    [!!sup.style || !!sup.capacity || sup.travels, 5],
    [c.photos >= 1, 10],
    [c.photos >= 3, 10],
    [c.packages >= 1, 20],
    [c.extras > 0 || !!sup.brochure_url, 5],
    [!!sup.phone, 5],
    [!!sup.website, 5],
  ];
  const pct = Math.min(100, parts.reduce((t, [ok, w]) => t + (ok ? w : 0), 0));
  const done: Record<StepKey, boolean> = {
    business: !!sup.category && !!sup.region && !!sup.town,
    about: about >= 60,
    photos: c.photos >= 3,
    packages: c.packages >= 1,
    extras: c.extras > 0 || !!sup.brochure_url,
    contact: !!sup.phone,
    review: !!sup.setup_submitted_at,
  };
  const missing = [
    !sup.category && 'choose your category',
    !sup.region && 'add your region',
    about < 60 && 'write a short description (a couple of sentences)',
    c.photos < 1 && 'add at least one photo',
    c.packages < 1 && 'add at least one package with a price',
  ].filter(Boolean) as string[];
  const next = (STEPS.find((s) => s.key !== 'review' && s.key !== 'extras' && !done[s.key])?.key ?? 'review') as StepKey;
  return { pct, done, missing, photos: c.photos, packages: c.packages, extras: c.extras, next, submitted: !!sup.setup_submitted_at };
}

/** The tutorial: the features a supplier uses every week. */
export const TOUR = [
  { icon: 'grid', title: 'Your dashboard', img: '/tour/dashboard.jpg', href: '/platform/supplier', body: 'Your home on Asteria. See new enquiries, upcoming weddings, payments due and your income after commission — by month, year or any dates you pick.', tips: ['New enquiries show at the top', 'Use the income panel at tax time', 'Pages update by themselves — no need to refresh'] },
  { icon: 'layers', title: 'Your listing', img: '/tour/listing.jpg', href: '/platform/supplier/listing', body: 'This is what couples see. Keep your photos, packages and prices up to date — listings with 6+ photos and clear packages get the most enquiries.', tips: ['The first photo is your cover', 'Add extras couples can tick when they enquire', 'Upload a PDF brochure for couples to download'] },
  { icon: 'calendar', title: 'Calendar & day prices', img: '/tour/calendar.jpg', href: '/platform/supplier/calendar', body: 'Close dates you’re not available, add bookings you take outside Asteria, and set different prices for busy days — for example Saturdays +20%.', tips: ['Booked dates block themselves', 'Closed dates stop couples enquiring', 'Day prices update your packages automatically'] },
  { icon: 'inbox', title: 'Enquiries & bookings', img: '/tour/enquiries.jpg', href: '/platform/supplier/enquiries', body: 'Every enquiry moves through the same simple steps: enquiry → contract sent → deposit paid (date held) → fully paid. You can decline or cancel at any point.', tips: ['Reply quickly — couples book who answers first', 'Send your contract in one click', 'Messages for each booking live in one thread'] },
  { icon: 'sign', title: 'Contracts & payments', img: '/tour/booking.jpg', href: '/platform/supplier/enquiries', body: 'Couples sign your contract online. Deposits, instalments and final balances are tracked for you, with reminders sent to the couple before each one is due.', tips: ['Record a payment if a couple pays you directly', 'Receipts and confirmations are created for you', 'Card payments go straight to your own Stripe account'] },
  { icon: 'star', title: 'Reviews', img: '/tour/reviews.jpg', href: '/platform/supplier/listing#reviews', body: 'After the wedding, couples who booked through Asteria can leave a review. Reply publicly to thank them — great reviews move you up in search.', tips: ['Your star rating shows on your card', 'Reply to every review', 'Only real Asteria bookings can review'] },
  { icon: 'user', title: 'Account & plan', img: '/tour/account.jpg', href: '/platform/supplier/account', body: 'Change your plan, switch on card payments and boost your listing with Featured or Spotlight. Founding Partners pay no monthly fee for their first 12 months.', tips: ['See which plan is cheapest for your bookings', 'Featured shows you first in your category', 'Spotlight puts you at the top of the page'] },
] as const;
