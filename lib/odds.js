/**
 * Odds format conversion and implied probability.
 * All functions work with decimal odds internally (e.g. 2.50 = 150 profit per 100 staked).
 */
export function assertDecimal(odds) {
    if (!Number.isFinite(odds) || odds <= 1) {
        throw new RangeError(`Decimal odds must be a finite number > 1, got ${odds}`);
    }
}
/** Implied probability of decimal odds, including the bookmaker margin. */
export function impliedProbability(decimal) {
    assertDecimal(decimal);
    return 1 / decimal;
}
/** American (moneyline) odds → decimal. +150 → 2.5, -200 → 1.5 */
export function americanToDecimal(american) {
    if (!Number.isFinite(american) || Math.abs(american) < 100) {
        throw new RangeError(`American odds must be <= -100 or >= +100, got ${american}`);
    }
    return american > 0 ? 1 + american / 100 : 1 + 100 / -american;
}
/** Decimal → American (moneyline) odds, rounded to the nearest integer. */
export function decimalToAmerican(decimal) {
    assertDecimal(decimal);
    return decimal >= 2 ? Math.round((decimal - 1) * 100) : Math.round(-100 / (decimal - 1));
}
/** Fractional odds ("5/2", "evens") → decimal. */
export function fractionalToDecimal(fractional) {
    const s = fractional.trim().toLowerCase();
    if (s === "evens" || s === "evs")
        return 2;
    const m = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(s);
    if (!m)
        throw new RangeError(`Fractional odds must look like "5/2", got "${fractional}"`);
    const num = Number(m[1]);
    const den = Number(m[2]);
    if (den === 0 || num <= 0)
        throw new RangeError(`Invalid fractional odds "${fractional}"`);
    return 1 + num / den;
}
/** Fair probability → fair decimal odds. */
export function probabilityToDecimal(p) {
    if (!(p > 0 && p < 1))
        throw new RangeError(`Probability must be in (0, 1), got ${p}`);
    return 1 / p;
}
