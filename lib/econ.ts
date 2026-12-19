import type { Settings } from "./constants";

export type UE = NonNullable<Settings["ue"]>;
export const DEFAULT_UE: UE = { aov: 999, cogs: 300, ship: 80, fee: 2, rto: 10, cpa: 250 };

/** Per-order economics. RTO = returned-to-origin / returns share of orders. */
export function unitEconomics(u: UE) {
  const rto = Math.min(Math.max(u.rto, 0), 95) / 100;
  const feeAmt = (u.aov * u.fee) / 100;
  // A returned order loses forward + return shipping and some product damage, and brings no revenue.
  const rtoLoss = (rto / (1 - rto)) * (u.ship * 2 + u.cogs * 0.1);
  const contribution = u.aov - u.cogs - u.ship - feeAmt - rtoLoss;
  const profit = contribution - u.cpa;
  return {
    feeAmt,
    rtoLoss,
    contribution,
    profit,
    margin: u.aov ? (profit / u.aov) * 100 : 0,
    breakEvenCpa: Math.max(0, contribution),
    breakEvenRoas: contribution > 0 ? u.aov / contribution : 0,
  };
}

export function breakEvenRoas(s: Settings) {
  if (s.ue) return unitEconomics(s.ue).breakEvenRoas;
  if (s.margin) return 100 / s.margin;
  return 0;
}
