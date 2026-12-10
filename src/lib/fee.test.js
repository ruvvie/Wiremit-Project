import { describe, expect, it } from 'vitest';
import { calculateFee, calculateTransfer, toCents, validateAmount } from './fee.js';

describe('calculateFee: the cases from the brief', () => {
	it.each([
		[10.0, 2.0],
		[50.0, 2.0],
		[66.67, 2.0],
		[100.0, 3.0],
		[1000.0, 30.0]
	])('amount %s has a fee of %s', (amount, expected) => {
		expect(calculateFee(amount)).toBe(expected);
	});
});

describe('calculateFee: minimum fee', () => {
	it('charges the 2.00 minimum while 3% is below 2.00', () => {
		expect(calculateFee(10)).toBe(2);
		expect(calculateFee(66.66)).toBe(2); // 3% is 1.9998
		expect(calculateFee(0.01)).toBe(2);
	});

	it('switches to 3% once it is above the minimum', () => {
		expect(calculateFee(66.67)).toBe(2); // 3% is 2.0001, rounds to 2.00
		expect(calculateFee(100.01)).toBe(3); // 3.0003, rounds to 3.00
	});
});

describe('calculateFee: rounding to the cent', () => {
	it('rounds half up, not to whole dollars', () => {
		expect(calculateFee(150.5)).toBe(4.52); // 4.515 rounds up
		expect(calculateFee(80.5)).toBe(2.42); // 2.415 rounds up
		expect(calculateFee(333.33)).toBe(10); // 9.9999 rounds to 10.00
		expect(calculateFee(999.99)).toBe(30); // 29.9997 rounds to 30.00
	});

	it('is not thrown off by floating-point error', () => {
		// 0.1 + 0.2 is 0.30000000000000004 as a float.
		expect(calculateFee(0.1 + 0.2 + 99.7)).toBe(3);
		expect(calculateFee(19.99 * 3)).toBe(2); // 59.97 → 1.7991 → minimum
	});

	it('accepts a numeric string', () => {
		expect(calculateFee('100')).toBe(3);
		expect(calculateFee('66.67')).toBe(2);
	});
});

describe('calculateFee: invalid input', () => {
	it.each([[0], [-5], [NaN], [Infinity], [10.005], ['abc'], [''], [null], [undefined], [{}]])(
		'rejects %s',
		(amount) => {
			// @ts-expect-error deliberately wrong types
			expect(() => calculateFee(amount)).toThrow(RangeError);
		}
	);
});

describe('calculateTransfer', () => {
	it('returns the amount, the fee and what the customer pays', () => {
		expect(calculateTransfer(100)).toEqual({ amount: 100, fee: 3, total: 103 });
		expect(calculateTransfer(50)).toEqual({ amount: 50, fee: 2, total: 52 });
		expect(calculateTransfer(1000)).toEqual({ amount: 1000, fee: 30, total: 1030 });
		expect(calculateTransfer(150.5)).toEqual({ amount: 150.5, fee: 4.52, total: 155.02 });
	});
});

describe('toCents', () => {
	it('converts dollars to whole cents', () => {
		expect(toCents(66.67)).toBe(6667);
		expect(toCents('10')).toBe(1000);
	});

	it('rejects more than 2 decimal places', () => {
		expect(toCents(10.001)).toBeNull();
	});
});

describe('validateAmount', () => {
	it('accepts amounts from 10 to 1,000 inclusive', () => {
		expect(validateAmount(10)).toEqual({ amount: 10 });
		expect(validateAmount(1000)).toEqual({ amount: 1000 });
		expect(validateAmount('250.50')).toEqual({ amount: 250.5 });
	});

	it('rejects amounts outside the limits with a clear message', () => {
		expect(validateAmount(9.99)).toEqual({ error: 'Amount must be between USD 10 and USD 1,000.' });
		expect(validateAmount(1000.01)).toEqual({ error: 'Amount must be between USD 10 and USD 1,000.' });
	});

	it('rejects missing and malformed amounts', () => {
		expect(validateAmount(undefined)).toHaveProperty('error');
		expect(validateAmount(null)).toHaveProperty('error');
		expect(validateAmount('')).toHaveProperty('error');
		expect(validateAmount('ten')).toHaveProperty('error');
		expect(validateAmount(10.555)).toHaveProperty('error');
	});
});
