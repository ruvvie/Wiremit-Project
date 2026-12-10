import { randomInt } from 'node:crypto';
import { supabase } from './supabase.js';

export const CURRENCIES = ['USD', 'GBP', 'ZAR', 'KES', 'NGN', 'GHS'];
export const MAX_AMOUNT = 10000;
/** Statuses a pending transfer can be moved to in the back office. */
export const PROCESSED_STATUSES = ['completed', 'failed', 'cancelled'];

const PHONE = /^\+?[0-9]{7,15}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Columns to read back for a transfer, with sender and receiver joined in. */
const TRANSFER_COLUMNS = `
	id, reference, amount, fee, total, currency, note, status, created_at, processed_at,
	sender:customers!transfers_sender_id_fkey ( full_name, phone, country ),
	receiver:customers!transfers_receiver_id_fkey ( full_name, phone, country )
`;

/** @param {unknown} value */
const text = (value) => (typeof value === 'string' ? value.trim() : '');

/** Remove spaces and dashes, so "+263 77-123 4567" becomes "+263771234567". */
export const normalisePhone = (/** @type {string} */ phone) => phone.replace(/[\s-]/g, '');

/**
 * @param {any} input
 * @param {'sender' | 'receiver'} prefix
 * @param {Record<string, string>} errors
 */
function readParty(input, prefix, errors) {
	const party = {
		name: text(input?.name),
		phone: normalisePhone(text(input?.phone)),
		country: text(input?.country)
	};
	if (party.name.length < 2 || party.name.length > 80) {
		errors[`${prefix}.name`] = 'Enter a full name (2–80 characters).';
	}
	if (!PHONE.test(party.phone)) {
		errors[`${prefix}.phone`] = 'Enter a valid phone number, e.g. +263 77 123 4567.';
	}
	if (!party.country) {
		errors[`${prefix}.country`] = 'Choose a country.';
	}
	return party;
}

/**
 * Check a request body. Returns `{ errors }` keyed by field, or `{ data }` with clean values.
 * @param {any} body
 */
export function validateTransfer(body) {
	/** @type {Record<string, string>} */
	const errors = {};

	const sender = readParty(body?.sender, 'sender', errors);
	const receiver = readParty(body?.receiver, 'receiver', errors);
	if (!errors['receiver.phone'] && sender.phone === receiver.phone) {
		errors['receiver.phone'] = 'The receiver must be a different person from the sender.';
	}

	const amount = Number(body?.amount);
	if (!Number.isFinite(amount) || amount <= 0) {
		errors.amount = 'Enter an amount greater than 0.';
	} else if (amount > MAX_AMOUNT) {
		errors.amount = `The maximum per transfer is ${MAX_AMOUNT.toLocaleString('en')}.`;
	}

	const currency = text(body?.currency).toUpperCase();
	if (!CURRENCIES.includes(currency)) {
		errors.currency = 'Choose a supported currency.';
	}

	const note = text(body?.note);
	if (note.length > 140) {
		errors.note = 'Keep the note under 140 characters.';
	}

	if (Object.keys(errors).length > 0) return { errors };
	return {
		data: { sender, receiver, amount: Math.round(amount * 100) / 100, currency, note }
	};
}

function makeReference() {
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	let ref = 'WM-';
	for (let i = 0; i < 8; i++) ref += chars[randomInt(chars.length)];
	return ref;
}

/**
 * Find the customer with this phone number, or create them. Returns their id.
 * If the phone number already exists, the latest name and country are kept.
 * @param {{ name: string, phone: string, country: string }} party
 */
async function saveCustomer(party) {
	const { data, error } = await supabase()
		.from('customers')
		.upsert(
			{ full_name: party.name, phone: party.phone, country: party.country },
			{ onConflict: 'phone' }
		)
		.select('id')
		.single();
	if (error) throw new Error(`Could not save customer: ${error.message}`);
	return data.id;
}

/** Turn a database row into the shape the web page uses. @param {any} row */
function toTransfer(row) {
	/** @param {any} c */
	const party = (c) => ({ name: c.full_name, phone: c.phone, country: c.country });
	return {
		id: row.id,
		reference: row.reference,
		sender: party(row.sender),
		receiver: party(row.receiver),
		amount: Number(row.amount),
		fee: Number(row.fee),
		total: Number(row.total),
		currency: row.currency,
		note: row.note ?? '',
		status: row.status,
		createdAt: row.created_at,
		processedAt: row.processed_at
	};
}

/** @param {any} body */
export async function createTransfer(body) {
	const result = validateTransfer(body);
	if (result.errors) return { errors: result.errors };
	const { sender, receiver, amount, currency, note } = result.data;

	const senderId = await saveCustomer(sender);
	const receiverId = await saveCustomer(receiver);

	// References are random, so a clash is very unlikely; retry if one happens.
	for (let attempt = 0; attempt < 3; attempt++) {
		const { data, error } = await supabase()
			.from('transfers')
			.insert({
				reference: makeReference(),
				sender_id: senderId,
				receiver_id: receiverId,
				amount,
				currency,
				note: note || null
			})
			.select(TRANSFER_COLUMNS)
			.single();
		if (!error) return { transfer: toTransfer(data) };
		if (error.code !== '23505') throw new Error(`Could not save transfer: ${error.message}`);
	}
	throw new Error('Could not generate a unique transfer reference.');
}

export async function listTransfers() {
	const { data, error } = await supabase()
		.from('transfers')
		.select(TRANSFER_COLUMNS)
		.order('created_at', { ascending: false })
		.limit(200);
	if (error) throw new Error(`Could not load transfers: ${error.message}`);
	return data.map(toTransfer);
}

/** @param {string} id */
export async function getTransfer(id) {
	if (!UUID.test(id)) return undefined;
	const { data, error } = await supabase()
		.from('transfers')
		.select(TRANSFER_COLUMNS)
		.eq('id', id)
		.maybeSingle();
	if (error) throw new Error(`Could not load transfer: ${error.message}`);
	return data ? toTransfer(data) : undefined;
}

/**
 * Move a pending transfer to completed, failed or cancelled.
 *
 * The update only matches rows that are still pending, so two staff members
 * processing the same transfer at once cannot both succeed: the second gets
 * `{ conflict }` with the transfer as the first one left it.
 *
 * @param {string} id
 * @param {unknown} status
 * @param {string} staffId
 */
export async function processTransfer(id, status, staffId) {
	if (typeof status !== 'string' || !PROCESSED_STATUSES.includes(status)) {
		return { errors: { status: 'Status must be completed, failed or cancelled.' } };
	}
	if (!UUID.test(id)) return { notFound: true };

	const { data, error } = await supabase()
		.from('transfers')
		.update({ status, processed_by: staffId, processed_at: new Date().toISOString() })
		.eq('id', id)
		.eq('status', 'pending')
		.select(TRANSFER_COLUMNS)
		.maybeSingle();
	if (error) throw new Error(`Could not update transfer: ${error.message}`);
	if (data) return { transfer: toTransfer(data) };

	// Nothing was updated: either the transfer does not exist or it is no longer pending.
	const existing = await getTransfer(id);
	return existing ? { conflict: existing } : { notFound: true };
}
