/**
 * Working with several bookmakers at once, and pricing derived markets.
 *
 * These are the pieces BetGenius uses to compare prices across books:
 * a consensus fair price, the best available price per outcome,
 * draw-no-bet / double-chance prices built from a 1X2 market,
 * and closing-line value (CLV) to check a bet after kick-off.
 */
import { assertDecimal } from "./odds.js";
import { removeMargin } from "./margin.js";
/**
 * Average the fair probabilities of the same market across several books.
 * Each row is one bookmaker, columns are outcomes in the same order.
 */
export function consensusFair(books, method = "multiplicative") {
    if (books.length === 0)
        throw new RangeError("Need at least one bookmaker");
    const n = books[0].length;
    if (books.some((b) => b.length !== n))
        throw new RangeError("Every bookmaker must quote the same outcomes");
    const sums = new Array(n).fill(0);
    for (const b of books) {
        removeMargin(b, method).probabilities.forEach((p, i) => (sums[i] += p));
    }
    return sums.map((s) => s / books.length);
}
/** Highest price per outcome across bookmakers, with the index of the book offering it. */
export function bestPrices(books) {
    if (books.length === 0)
        throw new RangeError("Need at least one bookmaker");
    const n = books[0].length;
    return Array.from({ length: n }, (_, i) => {
        let best = { odds: 0, book: -1 };
        books.forEach((b, k) => {
            const o = b[i];
            if (o === undefined)
                throw new RangeError("Every bookmaker must quote the same outcomes");
            assertDecimal(o);
            if (o > best.odds)
                best = { odds: o, book: k };
        });
        return best;
    });
}
/**
 * Draw-no-bet price for one side, built from that side's win price and the draw price.
 * A DNB bet is a win bet with the stake hedged on the draw: price = s · (1 − 1/d).
 */
export function drawNoBetPrice(sideOdds, drawOdds) {
    assertDecimal(sideOdds);
    assertDecimal(drawOdds);
    return sideOdds * (1 - 1 / drawOdds);
}
/** Double-chance price covering two outcomes (e.g. home or draw): 1 / (1/a + 1/b). */
export function doubleChancePrice(a, b) {
    assertDecimal(a);
    assertDecimal(b);
    return 1 / (1 / a + 1 / b);
}
/**
 * Closing-line value: how much better the price you took was than the fair
 * closing price. 0.03 = you beat the close by 3 %. Over many bets, positive CLV
 * is the most reliable sign that a selection process has an edge.
 */
export function closingLineValue(takenOdds, closingFairProbability) {
    assertDecimal(takenOdds);
    if (!(closingFairProbability > 0 && closingFairProbability < 1)) {
        throw new RangeError(`Probability must be in (0, 1), got ${closingFairProbability}`);
    }
    return takenOdds * closingFairProbability - 1;
}
