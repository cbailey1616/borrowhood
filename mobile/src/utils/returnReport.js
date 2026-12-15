// Reply deadlines are instants. Unlike a loan date, they include a local time and zone.
export function needsReturnResponse(transaction) {
  const report = transaction?.returnReport;
  return !!transaction?.isBorrower && report?.status === 'open' && !report.responded && !report.resolved;
}

export function returnResponseLabel(transaction, now = new Date()) {
  const timestamp = transaction?.returnReport?.responseDueAt;
  return returnDeadlineLabel(timestamp, true, now);
}

export function returnDeadlineLabel(timestamp, borrower, now = new Date()) {
  const deadline = timestamp && new Date(timestamp);
  if (!deadline || Number.isNaN(deadline.getTime())) return borrower ? 'Reply to the return report' : 'Awaiting a reply';
  const local = deadline.toLocaleString(undefined, {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
  });
  if (!borrower) return `Borrower’s reply due ${local}`;
  // The server still accepts a response until the case is reviewed.
  return deadline < now ? `Reply was due ${local}` : `Reply by ${local}`;
}
