/** A CSV template couples can fill in (Excel, Google Sheets, Numbers) and paste back into the guest list. */
export function GET() {
  const csv = 'Name,Side,Plus-ones,Email,Dietary needs\r\nJane Smith,Sophie’s family,1,jane@example.com,Vegetarian\r\nTom Brown,James’s friends,0,,\r\n';
  return new Response('﻿' + csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="asteria-guest-list-template.csv"' } });
}
