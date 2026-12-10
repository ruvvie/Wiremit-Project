import { afterAll, describe, expect, it } from 'vitest';
import { closeDb } from '../src/lib/server/db.js';
import { GET as health } from '../src/routes/health/+server.js';
import { POST as createTransfer } from '../src/routes/transfers/+server.js';
import { GET as getTransfer } from '../src/routes/transfers/[id]/+server.js';
import { PATCH as cancelTransfer } from '../src/routes/transfers/[id]/cancel/+server.js';
import { GET as listCustomerTransfers } from '../src/routes/customers/[id]/transfers/+server.js';

/**
 * Integration tests: the real route handlers against a real PostgreSQL database that has
 * db/schema.sql and db/sample_data.sql loaded (docker compose does this, and so does CI).
 *
 *   docker compose up -d db
 *   npm test
 *
 * Uses TEST_DATABASE_URL (default: the docker compose database on localhost:5432).
 */

// Ids from db/sample_data.sql
const AMARA = '11111111-1111-4111-8111-111111111111';
const KWAME = '22222222-2222-4222-8222-222222222222';
const CHIPO = '44444444-4444-4444-8444-444444444444';
const AMARA_RECIPIENT = 'aaaaaaa1-aaaa-4aaa-8aaa-aaaaaaaaaaa1'; // Tendai Moyo, Amara's recipient
const KWAME_RECIPIENT = 'bbbbbbb1-bbbb-4bbb-8bbb-bbbbbbbbbbb1'; // Ama Mensah, Kwame's recipient
const UNKNOWN_ID = '99999999-9999-4999-8999-999999999999';

afterAll(closeDb);

/** Call a route handler the way SvelteKit would. */
function call(handler, { url = 'http://localhost/', method = 'GET', body, params = {} } = {}) {
	const init = { method };
	if (body !== undefined) {
		init.headers = { 'content-type': 'application/json' };
		init.body = typeof body === 'string' ? body : JSON.stringify(body);
	}
	return handler({ request: new Request(url, init), url: new URL(url), params, locals: {} });
}

const newTransfer = (body) => call(createTransfer, { method: 'POST', url: 'http://localhost/transfers', body });

describe('GET /health', () => {
	it('returns {"status":"ok"} when the database is reachable', async () => {
		const response = await call(health);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({ status: 'ok' });
	});
});

describe('POST /transfers', () => {
	it('creates a PENDING transfer and works out the fee and total', async () => {
		const response = await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount: 100 });
		expect(response.status).toBe(201);

		const { transfer } = await response.json();
		expect(transfer).toMatchObject({
			customerId: AMARA,
			recipientId: AMARA_RECIPIENT,
			amount: 100,
			fee: 3,
			total: 103,
			status: 'PENDING',
			processedAt: null
		});
		expect(transfer.reference).toMatch(/^WM-[A-Z0-9]{8}$/);
		expect(response.headers.get('location')).toBe(`/transfers/${transfer.id}`);
	});

	it('charges the 2.00 minimum fee on small amounts', async () => {
		const response = await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount: 10 });
		expect((await response.json()).transfer).toMatchObject({ amount: 10, fee: 2, total: 12 });
	});

	it('accepts the limits: 10 and 1000', async () => {
		const top = await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount: 1000 });
		expect(top.status).toBe(201);
		expect((await top.json()).transfer).toMatchObject({ fee: 30, total: 1030 });
	});

	it.each([
		['below the minimum', 9.99],
		['above the maximum', 1000.01],
		['zero', 0],
		['negative', -50],
		['not a number', 'ten'],
		['more than 2 decimals', 10.555],
		['missing', undefined]
	])('rejects an amount that is %s with 400 and a clear message', async (_name, amount) => {
		const response = await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount });
		expect(response.status).toBe(400);

		const body = await response.json();
		expect(body.message).toMatch(/amount/i);
		expect(body.errors).toHaveProperty('amount');
	});

	it('rejects a missing customerId and recipientId', async () => {
		const response = await newTransfer({ amount: 100 });
		expect(response.status).toBe(400);
		const { errors } = await response.json();
		expect(errors).toHaveProperty('customerId');
		expect(errors).toHaveProperty('recipientId');
	});

	it('rejects a customer that does not exist', async () => {
		const response = await newTransfer({ customerId: UNKNOWN_ID, recipientId: AMARA_RECIPIENT, amount: 100 });
		expect(response.status).toBe(400);
		expect((await response.json()).errors.customerId).toBe('Customer not found.');
	});

	it("rejects a recipient that belongs to a different customer", async () => {
		// Kwame is trying to send to Amara's saved recipient.
		const response = await newTransfer({ customerId: KWAME, recipientId: AMARA_RECIPIENT, amount: 100 });
		expect(response.status).toBe(400);
		expect((await response.json()).errors.recipientId).toBe('Recipient not found for this customer.');
	});

	it('rejects a body that is not valid JSON', async () => {
		const response = await newTransfer('{not json');
		expect(response.status).toBe(400);
		expect((await response.json()).message).toMatch(/JSON/);
	});

	it('does not save anything when the input is invalid', async () => {
		const before = await (await call(listCustomerTransfers, { params: { id: CHIPO } })).json();
		await newTransfer({ customerId: CHIPO, recipientId: AMARA_RECIPIENT, amount: 100 });
		await newTransfer({ customerId: CHIPO, recipientId: 'ddddddd1-dddd-4ddd-8ddd-ddddddddddd1', amount: 5 });
		const after = await (await call(listCustomerTransfers, { params: { id: CHIPO } })).json();
		expect(after.transfers).toHaveLength(before.transfers.length);
	});
});

describe('GET /transfers/{id}', () => {
	it('returns a transfer with its customer and recipient', async () => {
		const created = (await (await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount: 50 })).json()).transfer;

		const response = await call(getTransfer, { params: { id: created.id } });
		expect(response.status).toBe(200);
		const { transfer } = await response.json();
		expect(transfer.id).toBe(created.id);
		expect(transfer.customer.name).toBe('Amara Okafor');
		expect(transfer.recipient.name).toBe('Tendai Moyo');
	});

	it('returns 404 for a transfer that does not exist', async () => {
		const response = await call(getTransfer, { params: { id: UNKNOWN_ID } });
		expect(response.status).toBe(404);
		expect((await response.json()).message).toBe('Transfer not found.');
	});

	it('returns 404 for an id that is not a valid id', async () => {
		const response = await call(getTransfer, { params: { id: 'abc' } });
		expect(response.status).toBe(404);
	});
});

describe('PATCH /transfers/{id}/cancel', () => {
	it('cancels a PENDING transfer', async () => {
		const created = (await (await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount: 75 })).json()).transfer;

		const response = await call(cancelTransfer, { method: 'PATCH', params: { id: created.id } });
		expect(response.status).toBe(200);
		const { transfer } = await response.json();
		expect(transfer.status).toBe('CANCELLED');
		expect(transfer.processedAt).not.toBeNull();
	});

	it('returns 409 if the transfer is no longer PENDING', async () => {
		const created = (await (await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount: 75 })).json()).transfer;
		await call(cancelTransfer, { method: 'PATCH', params: { id: created.id } });

		const again = await call(cancelTransfer, { method: 'PATCH', params: { id: created.id } });
		expect(again.status).toBe(409);
		const body = await again.json();
		expect(body.message).toMatch(/Only PENDING transfers can be cancelled/);
		expect(body.transfer.status).toBe('CANCELLED');
	});

	it('returns 409 for a transfer that has been PAID', async () => {
		const paid = (await (await call(listCustomerTransfers, { params: { id: AMARA }, url: 'http://localhost/?status=paid' })).json()).transfers[0];
		expect(paid.status).toBe('PAID');

		const response = await call(cancelTransfer, { method: 'PATCH', params: { id: paid.id } });
		expect(response.status).toBe(409);
		// and it was not changed
		const after = await (await call(getTransfer, { params: { id: paid.id } })).json();
		expect(after.transfer.status).toBe('PAID');
	});

	it('only one of two simultaneous cancels succeeds', async () => {
		const created = (await (await newTransfer({ customerId: AMARA, recipientId: AMARA_RECIPIENT, amount: 60 })).json()).transfer;
		const results = await Promise.all([
			call(cancelTransfer, { method: 'PATCH', params: { id: created.id } }),
			call(cancelTransfer, { method: 'PATCH', params: { id: created.id } })
		]);
		expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
	});

	it('returns 404 for a transfer that does not exist', async () => {
		const response = await call(cancelTransfer, { method: 'PATCH', params: { id: UNKNOWN_ID } });
		expect(response.status).toBe(404);
	});
});

describe('GET /customers/{id}/transfers', () => {
	it('lists the customer\'s transfers, newest first', async () => {
		const response = await call(listCustomerTransfers, { params: { id: AMARA } });
		expect(response.status).toBe(200);

		const { transfers } = await response.json();
		expect(transfers.length).toBeGreaterThanOrEqual(5);
		expect(transfers.every((t) => t.customerId === AMARA)).toBe(true);
		const times = transfers.map((t) => Date.parse(t.createdAt));
		expect(times).toEqual([...times].sort((a, b) => b - a));
	});

	it('filters with ?status=, ignoring case', async () => {
		for (const status of ['PAID', 'paid']) {
			const response = await call(listCustomerTransfers, { params: { id: AMARA }, url: `http://localhost/?status=${status}` });
			const { transfers } = await response.json();
			expect(transfers.length).toBeGreaterThan(0);
			expect(transfers.every((t) => t.status === 'PAID')).toBe(true);
		}
	});

	it('returns 400 for an unknown status', async () => {
		const response = await call(listCustomerTransfers, { params: { id: AMARA }, url: 'http://localhost/?status=DONE' });
		expect(response.status).toBe(400);
		expect((await response.json()).message).toMatch(/PENDING, PAID, FAILED, CANCELLED/);
	});

	it('returns an empty list for a customer with no transfers', async () => {
		const response = await call(listCustomerTransfers, { params: { id: CHIPO } });
		expect(response.status).toBe(200);
		expect((await response.json()).transfers).toEqual([]);
	});

	it('returns 404 for a customer that does not exist', async () => {
		const response = await call(listCustomerTransfers, { params: { id: UNKNOWN_ID } });
		expect(response.status).toBe(404);
		expect((await response.json()).message).toBe('Customer not found.');
	});

	it('does not include other customers\' transfers', async () => {
		const { transfers } = await (await call(listCustomerTransfers, { params: { id: KWAME } })).json();
		expect(transfers.length).toBeGreaterThan(0);
		expect(transfers.every((t) => t.customerId === KWAME && t.recipientId === KWAME_RECIPIENT)).toBe(true);
	});
});
