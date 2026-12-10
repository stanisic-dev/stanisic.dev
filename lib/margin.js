/**
 * Bookmaker margin (overround / vig) and methods to remove it.
 *
 * A bookmaker prices a market so that implied probabilities sum to more than 1.
 * The excess is the margin. To estimate the "true" probabilities you must decide
 * HOW the margin was spread across outcomes; each method below is a different
 * assumption. Shin and power usually beat multiplicative on favourite–longshot bias.
 */
import { assertDecimal } from "./odds.js";
function validate(odds) {
    if (odds.length < 2)
        throw new RangeError("A market needs at least 2 outcomes");
    odds.forEach(assertDecimal);
    return odds.map((o) => 1 / o);
}
/** Overround: sum of implied probabilities minus 1. */
export function margin(odds) {
    return validate(odds).reduce((a, b) => a + b, 0) - 1;
}
/** Bisection on a monotone function f over [lo, hi] for f(x) = 0. */
function solve(f, lo, hi) {
    let flo = f(lo);
    for (let i = 0; i < 200; i++) {
        const mid = (lo + hi) / 2;
        const fm = f(mid);
        if (Math.abs(fm) < 1e-13 || hi - lo < 1e-15)
            return mid;
        if (Math.sign(fm) === Math.sign(flo)) {
            lo = mid;
            flo = fm;
        }
        else {
            hi = mid;
        }
    }
    return (lo + hi) / 2;
}
/** Proportional normalisation: p_i = q_i / Σq. Simple, ignores longshot bias. */
function multiplicative(q) {
    const s = q.reduce((a, b) => a + b, 0);
    return { p: q.map((x) => x / s) };
}
/** Subtract an equal share of the margin from every outcome. Can go negative on big longshots. */
function additive(q) {
    const s = q.reduce((a, b) => a + b, 0);
    const cut = (s - 1) / q.length;
    const p = q.map((x) => x - cut);
    if (p.some((x) => x <= 0)) {
        throw new RangeError("Additive method gives a non-positive probability; use 'power' or 'shin'");
    }
    return { p };
}
/** p_i = q_i^k with k chosen so Σp = 1. Removes more margin from longshots. */
function power(q) {
    const f = (k) => q.reduce((a, x) => a + Math.pow(x, k), 0) - 1;
    const k = solve(f, 1, 100);
    return { p: q.map((x) => Math.pow(x, k)), k };
}
/**
 * Shin (1993): models a share z of insider money.
 * p_i = (sqrt(z² + 4(1−z)·q_i²/S) − z) / (2(1−z)),  S = Σq,  z chosen so Σp = 1.
 */
function shin(q) {
    const S = q.reduce((a, b) => a + b, 0);
    const probs = (z) => q.map((x) => (Math.sqrt(z * z + (4 * (1 - z) * x * x) / S) - z) / (2 * (1 - z)));
    if (S <= 1)
        return { p: multiplicative(q).p, z: 0 };
    const z = solve((z) => probs(z).reduce((a, b) => a + b, 0) - 1, 0, 0.999999);
    return { p: probs(z), z };
}
/** Remove the margin from a market of decimal odds (all outcomes of ONE event). */
export function removeMargin(odds, method = "shin") {
    const q = validate(odds);
    const m = q.reduce((a, b) => a + b, 0) - 1;
    let p;
    let parameter;
    switch (method) {
        case "multiplicative":
            ({ p } = multiplicative(q));
            break;
        case "additive":
            ({ p } = additive(q));
            break;
        case "power": {
            const r = power(q);
            p = r.p;
            parameter = r.k;
            break;
        }
        case "shin": {
            const r = shin(q);
            p = r.p;
            parameter = r.z;
            break;
        }
        default:
            throw new RangeError(`Unknown method ${String(method)}`);
    }
    return { method, margin: m, probabilities: p, odds: p.map((x) => 1 / x), parameter };
}
