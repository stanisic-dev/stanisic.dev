/**
 * Value detection and stake sizing.
 * Use fair probabilities from a sharp reference market (e.g. after removeMargin)
 * and compare them with the odds another bookmaker offers.
 */
import { assertDecimal } from "./odds.js";
function assertProb(p) {
    if (!(p > 0 && p < 1))
        throw new RangeError(`Probability must be in (0, 1), got ${p}`);
}
/** Expected value per 1 unit staked: p·(odds−1) − (1−p). 0.05 = +5 %. */
export function expectedValue(offeredOdds, fairProbability) {
    assertDecimal(offeredOdds);
    assertProb(fairProbability);
    return fairProbability * offeredOdds - 1;
}
/** Edge in percent of the fair price: offered / fair − 1. */
export function edge(offeredOdds, fairOdds) {
    assertDecimal(offeredOdds);
    assertDecimal(fairOdds);
    return offeredOdds / fairOdds - 1;
}
/**
 * Kelly stake as a share of bankroll: f* = (b·p − (1−p)) / b, b = odds − 1.
 * Returns 0 when there is no positive edge. Full Kelly is aggressive; most
 * practitioners use a fraction (¼–½) because p is only an estimate.
 */
export function kellyStake(offeredOdds, fairProbability, opts = {}) {
    assertDecimal(offeredOdds);
    assertProb(fairProbability);
    const { fraction = 1, maxShare = 1 } = opts;
    if (!(fraction > 0 && fraction <= 1))
        throw new RangeError("fraction must be in (0, 1]");
    if (!(maxShare > 0 && maxShare <= 1))
        throw new RangeError("maxShare must be in (0, 1]");
    const b = offeredOdds - 1;
    const full = (b * fairProbability - (1 - fairProbability)) / b;
    if (full <= 0)
        return 0;
    return Math.min(full * fraction, maxShare);
}
/**
 * Compare offered odds with fair probabilities outcome by outcome and
 * return the ones with EV above `minEv` (default 0), best first.
 */
export function findValue(offeredOdds, fairProbabilities, opts = {}) {
    if (offeredOdds.length !== fairProbabilities.length) {
        throw new RangeError("offeredOdds and fairProbabilities must have the same length");
    }
    const minEv = opts.minEv ?? 0;
    const out = [];
    offeredOdds.forEach((o, i) => {
        const p = fairProbabilities[i];
        const ev = expectedValue(o, p);
        if (ev > minEv) {
            out.push({ outcome: i, offeredOdds: o, fairOdds: 1 / p, fairProbability: p, expectedValue: ev, kelly: kellyStake(o, p, opts) });
        }
    });
    return out.sort((a, b) => b.expectedValue - a.expectedValue);
}
