/**
 * Transfer amounts and fees (USD).
 *
 * Wiremit charges 3% of the amount, with a minimum fee of USD 2.00.
 * The customer pays the amount plus the fee. Amounts must be USD 10 to USD 1,000.
 *
 * This file has no dependencies, so the API and the web page share it and always agree.
 *
 * Money is calculated in whole cents (integers), never in floating-point dollars,
 * so results cannot drift: 0.1 + 0.2 style errors cannot happen here.
 */

export const MIN_AMOUNT = 10;
export const MAX_AMOUNT = 1000;
export const FEE_PERCENT = 3;
export const MIN_FEE = 2;

/**
 * Convert a money value to whole cents.
 * Returns null if it is not a finite number or has more than 2 decimal places.
 * @param {unknown} value A number, or a numeric string such as "66.67".
 * @returns {number | null}
 */
export function toCents(value) {
	const number = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
	if (typeof number !== 'number' || !Number.isFinite(number)) return null;

	const cents = Math.round(number * 100);
	// 66.67 * 100 is 6667.000000000001, so allow a tiny tolerance, but reject 10.005.
	if (Math.abs(number * 100 - cents) > 1e-6) return null;
	return cents;
}

/**
 * The fee in cents: 3% of the amount rounded half up to the nearest cent, but at least 2.00.
 * @param {number} amountCents A positive whole number of cents.
 */
export function calculateFeeCents(amountCents) {
	// amountCents * 3 / 100 is the 3% fee in cents. Adding 50 before the integer
	// division rounds half up (4.515 dollars becomes 4.52).
	const percentFee = Math.floor((amountCents * FEE_PERCENT + 50) / 100);
	return Math.max(percentFee, MIN_FEE * 100);
}

/**
 * The fee in dollars, e.g. calculateFee(100) is 3 and calculateFee(50) is 2.
 * Throws a RangeError if the amount is not a positive number with at most 2 decimals.
 * It does not check the 10 to 1,000 limits: use validateAmount for that.
 * @param {number | string} amount
 */
export function calculateFee(amount) {
	const cents = toCents(amount);
	if (cents === null || cents <= 0) {
		throw new RangeError('Amount must be a positive number with at most 2 decimal places.');
	}
	return calculateFeeCents(cents) / 100;
}

/**
 * Amount, fee and total (what the customer pays), all in dollars.
 * @param {number | string} amount
 */
export function calculateTransfer(amount) {
	const cents = toCents(amount);
	if (cents === null || cents <= 0) {
		throw new RangeError('Amount must be a positive number with at most 2 decimal places.');
	}
	const feeCents = calculateFeeCents(cents);
	return { amount: cents / 100, fee: feeCents / 100, total: (cents + feeCents) / 100 };
}

/**
 * Check an amount against the transfer limits.
 * @param {unknown} value
 * @returns {{ amount: number } | { error: string }}
 */
export function validateAmount(value) {
	if (value === undefined || value === null || value === '') {
		return { error: 'Amount is required.' };
	}
	const cents = toCents(value);
	if (cents === null) {
		return { error: 'Amount must be a number with at most 2 decimal places.' };
	}
	if (cents < MIN_AMOUNT * 100 || cents > MAX_AMOUNT * 100) {
		return { error: `Amount must be between USD ${MIN_AMOUNT} and USD ${MAX_AMOUNT.toLocaleString('en-US')}.` };
	}
	return { amount: cents / 100 };
}
