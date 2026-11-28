// Fictional estimates only. Check the worker's state NHM rates before any real use.
export const incentiveRates = { registration: 100, deliveryEscort: 300, pnc: 50, immunisation: 75 };
export function earnedActivities(registrations, visits, worker, month) {
  const rows = [],
    seen = new Set();
  function add(key, id, at, name) {
    const d = new Date(at);
    if (
      !Number.isFinite(+d) ||
      d.getFullYear() !== month.getFullYear() ||
      d.getMonth() !== month.getMonth() ||
      seen.has(key + '/' + id)
    )
      return;
    seen.add(key + '/' + id);
    rows.push({ key, id, at, amount: incentiveRates[key], person: name });
  }
  for (const r of registrations)
    if (r.confirmed && r.worker === worker) add('registration', r.id, r.at, r.id);
  for (const v of visits) {
    if (v.extra?.deliveryEscort === true) add('deliveryEscort', v.id, v.at, v.person);
    if (v.type === 'pnc') add('pnc', v.id, v.at, v.person);
    if (v.type === 'immunisation' && v.extra?.doseStatus === 'given')
      add('immunisation', v.id, v.at, v.person);
  }
  return rows;
}
