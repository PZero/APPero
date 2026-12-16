// Budget guard: Google's documented pattern to stop spending. When a budget notification says
// the cost reached the budget, billing is detached from the project (all paid services stop).
// https://cloud.google.com/billing/docs/how-to/notify#cap_disable_billing_to_stop_usage

/** Decision logic, pure. `message` is the parsed Pub/Sub payload of a budget notification. */
export function decideBudget(message) {
  const cost = Number(message?.costAmount);
  const budget = Number(message?.budgetAmount);
  if (!Number.isFinite(cost) || !Number.isFinite(budget) || budget <= 0) return { disable: false, reason: 'notification without usable cost/budget amounts' };
  if (cost >= budget) return { disable: true, reason: `cost ${cost} ${message.currencyCode ?? ''} reached the budget ${budget}` };
  return { disable: false, reason: `cost ${cost} is below the budget ${budget}` };
}

/** `request({ url, method, data })` is an authorised HTTP client (google-auth-library). */
export async function disableBilling({ projectId, request, log = console }) {
  const url = `https://cloudbilling.googleapis.com/v1/projects/${projectId}/billingInfo`;
  const info = await request({ url, method: 'GET' });
  if (!info.data?.billingEnabled) { log.warn?.(`Billing already disabled for ${projectId}`); return { changed: false }; }
  await request({ url, method: 'PUT', data: { billingAccountName: '' } });
  log.error?.(`BUDGET EXCEEDED: billing DISABLED for project ${projectId}. Re-enable it in the Cloud Console once the cause is understood.`);
  return { changed: true };
}

export async function handleBudgetMessage(message, { projectId, request, log = console }) {
  const d = decideBudget(message);
  log.info?.(`budgetGuard: ${message?.budgetDisplayName ?? 'budget'}: ${d.reason}`);
  if (!d.disable) return { disabled: false, reason: d.reason };
  if (!projectId) { log.error?.('budgetGuard: project id unknown, cannot disable billing'); return { disabled: false, reason: 'no project id' }; }
  const r = await disableBilling({ projectId, request, log });
  return { disabled: r.changed, reason: d.reason };
}
