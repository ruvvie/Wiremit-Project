import { randomInt } from 'node:crypto';
import { calculateTransfer, validateAmount } from '#lib/fee.js';
import { db } from './db.js';

export const STATUSES = ['PENDING', 'PAID', 'FAILED', 'CANCELLED'];
/** What staff can move a PENDING transfer to. */
export const PROCESSED_STATUSES = ['PAID', 'FAILED', 'CANCELLED'];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PHONE = /^\+?[0-9]{7,15}$/;

/** @param {unknown} value */
const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** Remove spaces and dashes, so "+263 77-123 4567" becomes "+263771234567". @param {string} phone */
export const normalisePhone = (phone) => phone.replace(/[\s-]/g, '');

/**
 * Every function below returns a plain object describing what happened, so callers
 * (the routes) decide the HTTP status:
 *   { transfer } / { transfers } / ...   success
 *   { errors }                            invalid input, one message per field
 *   { notFound: true }                    no such record
 *   { conflict }                          the transfer is not PENDING; holds its current state
 */

// ---------------------------------------------------------------------------
// Reading transfers
// ---------------------------------------------------------------------------

const TRANSFER_SELECT = `
	select t.id, t.reference, t.customer_id, t.recipient_id,
	       t.amount, t.fee, t.total, t.status, t.created_at, t.processed_at,
	       c.full_name as customer_name, c.phone as customer_phone,
	       r.full_name as recipient_name, r.phone as recipient_phone, r.country as recipient_country
	from transfers t
	join customers  c on c.id = t.customer_id
	join recipients r on r.id = t.recipient_id`;

/** Turn a database row into the JSON the API returns. @param {any} row */
function toTransfer(row) {
	return {
		id: row.id,
		reference: row.reference,
		customerId: row.customer_id,
		recipientId: row.recipient_id,
		amount: Number(row.amount),
		fee: Number(row.fee),
		total: Number(row.total),
		status: row.status,
		createdAt: row.created_at.toISOString(),
		processedAt: row.processed_at ? row.processed_at.toISOString() : null,
		customer: { id: row.customer_id, name: row.customer_name, phone: row.customer_phone },
		recipient: {
			id: row.recipient_id,
			name: row.recipient_name,
			phone: row.recipient_phone,
			country: row.recipient_country
		}
	};
}

/** @param {string} id */
export async function getTransfer(id) {
	if (!UUID.test(id)) return undefined;
	const { rows } = await db().query(`${TRANSFER_SELECT} where t.id = $1`, [id]);
	return rows[0] ? toTransfer(rows[0]) : undefined;
}

/**
 * A customer's transfers, newest first, optionally only one status.
 * @param {string} customerId
 * @param {string | null} [status] e.g. "pending" or "PENDING"
 */
export async function listCustomerTransfers(customerId, status = null) {
	if (!UUID.test(customerId) || !(await customerExists(customerId))) return { notFound: true };

	/** @type {string[]} */
	const params = [customerId];
	let filter = '';
	if (status !== null && status !== '') {
		const wanted = status.trim().toUpperCase();
		if (!STATUSES.includes(wanted)) {
			return { errors: { status: `Status must be one of ${STATUSES.join(', ')}.` } };
		}
		params.push(wanted);
		filter = 'and t.status = $2';
	}

	const { rows } = await db().query(
		`${TRANSFER_SELECT} where t.customer_id = $1 ${filter} order by t.created_at desc, t.id desc`,
		params
	);
	return { transfers: rows.map(toTransfer) };
}

/** Every transfer, newest first. For the back office. */
export async function listAllTransfers() {
	const { rows } = await db().query(`${TRANSFER_SELECT} order by t.created_at desc, t.id desc limit 200`);
	return rows.map(toTransfer);
}

// ---------------------------------------------------------------------------
// Creating a transfer
// ---------------------------------------------------------------------------

function makeReference() {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	let reference = 'WM-';
	for (let i = 0; i < 8; i++) reference += chars[randomInt(chars.length)];
	return reference;
}

/**
 * Validate the body, check the customer and recipient, work out the fee, save as PENDING.
 * @param {any} body { customerId, recipientId, amount }
 */
export async function createTransfer(body) {
	/** @type {Record<string, string>} */
	const errors = {};

	const customerId = text(body?.customerId);
	const recipientId = text(body?.recipientId);
	if (!customerId) errors.customerId = 'customerId is required.';
	else if (!UUID.test(customerId)) errors.customerId = 'customerId must be a valid id.';
	if (!recipientId) errors.recipientId = 'recipientId is required.';
	else if (!UUID.test(recipientId)) errors.recipientId = 'recipientId must be a valid id.';

	const checked = validateAmount(body?.amount);
	if ('error' in checked) errors.amount = checked.error;

	if (Object.keys(errors).length > 0 || 'error' in checked) return { errors };

	if (!(await customerExists(customerId))) {
		return { errors: { customerId: 'Customer not found.' } };
	}
	const { rowCount } = await db().query(
		'select 1 from recipients where id = $1 and customer_id = $2',
		[recipientId, customerId]
	);
	if (!rowCount) {
		return { errors: { recipientId: 'Recipient not found for this customer.' } };
	}

	const { amount, fee, total } = calculateTransfer(checked.amount);

	// References are random, so a clash is very unlikely; retry if one happens.
	for (let attempt = 0; attempt < 3; attempt++) {
		try {
			const { rows } = await db().query(
				`insert into transfers (reference, customer_id, recipient_id, amount, fee, total)
				 values ($1, $2, $3, $4, $5, $6) returning id`,
				[makeReference(), customerId, recipientId, amount, fee, total]
			);
			return { transfer: await getTransfer(rows[0].id) };
		} catch (err) {
			if (isUniqueViolation(err, 'transfers_reference_key')) continue;
			throw err;
		}
	}
	throw new Error('Could not generate a unique transfer reference.');
}

// ---------------------------------------------------------------------------
// Changing a transfer's status
// ---------------------------------------------------------------------------

/**
 * Move a PENDING transfer to a new status.
 *
 * The update only matches rows that are still PENDING, in one statement, so two people
 * acting on the same transfer at once cannot both succeed: the second gets { conflict }
 * with the transfer as the first one left it.
 *
 * @param {string} id
 * @param {'PAID' | 'FAILED' | 'CANCELLED'} status
 * @param {string | null} staffId the staff member's user id, or null for a customer action
 */
async function moveFromPending(id, status, staffId) {
	if (!UUID.test(id)) return { notFound: true };

	const { rowCount } = await db().query(
		`update transfers
		 set status = $2, processed_at = now(), processed_by = $3
		 where id = $1 and status = 'PENDING'`,
		[id, status, staffId]
	);
	const transfer = await getTransfer(id);
	if (!transfer) return { notFound: true };
	return rowCount ? { transfer } : { conflict: transfer };
}

/** Cancel a PENDING transfer (PATCH /transfers/{id}/cancel). @param {string} id */
export function cancelTransfer(id) {
	return moveFromPending(id, 'CANCELLED', null);
}

/**
 * Back office: mark a PENDING transfer PAID, FAILED or CANCELLED.
 * @param {string} id
 * @param {unknown} status
 * @param {string} staffId
 */
export async function processTransfer(id, status, staffId) {
	if (typeof status !== 'string' || !PROCESSED_STATUSES.includes(status)) {
		return { errors: { status: `Status must be one of ${PROCESSED_STATUSES.join(', ')}.` } };
	}
	return moveFromPending(id, /** @type {'PAID' | 'FAILED' | 'CANCELLED'} */ (status), staffId);
}

// ---------------------------------------------------------------------------
// Customers and their saved recipients (used by the web page)
// ---------------------------------------------------------------------------

/** @param {string} id */
async function customerExists(id) {
	const { rowCount } = await db().query('select 1 from customers where id = $1', [id]);
	return rowCount === 1;
}

/** Names only: the page needs a list to choose from, and no phone numbers are exposed. */
export async function listCustomers() {
	const { rows } = await db().query('select id, full_name, country from customers order by full_name');
	return rows.map((r) => ({ id: r.id, name: r.full_name, country: r.country }));
}

/** @param {string} customerId */
export async function listRecipients(customerId) {
	if (!UUID.test(customerId) || !(await customerExists(customerId))) return { notFound: true };
	const { rows } = await db().query(
		'select id, full_name, phone, country from recipients where customer_id = $1 order by full_name',
		[customerId]
	);
	return { recipients: rows.map(toRecipient) };
}

/**
 * Save a new recipient for a customer.
 * @param {string} customerId
 * @param {any} body { name, phone, country }
 */
export async function createRecipient(customerId, body) {
	if (!UUID.test(customerId) || !(await customerExists(customerId))) return { notFound: true };

	/** @type {Record<string, string>} */
	const errors = {};
	const name = text(body?.name);
	const phone = normalisePhone(text(body?.phone));
	const country = text(body?.country);
	if (name.length < 2 || name.length > 80) errors.name = 'Enter a full name (2–80 characters).';
	if (!PHONE.test(phone)) errors.phone = 'Enter a valid phone number, e.g. +263 77 123 4567.';
	if (country.length < 2 || country.length > 60) errors.country = 'Choose a country.';
	if (Object.keys(errors).length > 0) return { errors };

	try {
		const { rows } = await db().query(
			`insert into recipients (customer_id, full_name, phone, country)
			 values ($1, $2, $3, $4) returning id, full_name, phone, country`,
			[customerId, name, phone, country]
		);
		return { recipient: toRecipient(rows[0]) };
	} catch (err) {
		if (isUniqueViolation(err, 'recipients_customer_phone_key')) {
			return { errors: { phone: 'You have already saved a recipient with this phone number.' } };
		}
		throw err;
	}
}

/** @param {any} row */
const toRecipient = (row) => ({ id: row.id, name: row.full_name, phone: row.phone, country: row.country });

/**
 * @param {unknown} err
 * @param {string} constraint
 */
function isUniqueViolation(err, constraint) {
	const e = /** @type {any} */ (err);
	return e?.code === '23505' && e?.constraint === constraint;
}
