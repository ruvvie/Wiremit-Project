<script>
	import { onMount } from 'svelte';
	import MudclothPattern from '#lib/components/MudclothPattern.svelte';
	import { MAX_AMOUNT, MIN_AMOUNT, MIN_FEE, FEE_PERCENT, calculateTransfer, validateAmount } from '#lib/fee.js';

	const countries = [
		'Zimbabwe',
		'South Africa',
		'Kenya',
		'Nigeria',
		'Ghana',
		'Zambia',
		'Botswana',
		'Eswatini',
		'United Kingdom',
		'United States'
	];

	/** @type {{ id: string, name: string, country: string }[]} */
	let customers = $state([]);
	let customersLoading = $state(true);
	let customersError = $state('');
	let customerId = $state('');

	/** @type {{ id: string, name: string, phone: string, country: string }[]} */
	let recipients = $state([]);
	let recipientsLoading = $state(false);
	let recipientId = $state('');

	/** The amount typed in, in dollars. Empty is null. @type {number | null} */
	let amount = $state(null);

	/** @type {Record<string, string>} */
	let errors = $state({});
	let submitting = $state(false);
	/** The transfer just created. While set, the confirmation replaces the form. @type {any} */
	let created = $state(null);

	// Adding a new saved recipient
	let addingRecipient = $state(false);
	let newRecipient = $state({ name: '', phone: '', country: 'Zimbabwe' });
	/** @type {Record<string, string>} */
	let recipientErrors = $state({});
	let savingRecipient = $state(false);

	// The chosen sender's transfers (GET /customers/{id}/transfers)
	const filters = ['ALL', 'PENDING', 'PAID', 'FAILED', 'CANCELLED'];
	let statusFilter = $state('ALL');
	/** @type {any[]} */
	let history = $state([]);
	let historyLoading = $state(false);
	let historyError = $state('');
	/** Id of the transfer being cancelled, so only its button shows progress. */
	let cancellingId = $state('');
	/** Counts each load, so an older, slower response cannot overwrite a newer one. */
	let historyRequest = 0;

	/** What the sender will pay, worked out as they type, with the same code the server uses. */
	let breakdown = $derived.by(() => {
		const checked = validateAmount(amount);
		return 'error' in checked ? null : calculateTransfer(checked.amount);
	});
	/** Shown under the amount once something has been typed that is not valid. */
	let amountHint = $derived.by(() => {
		if (amount === null) return '';
		const checked = validateAmount(amount);
		return 'error' in checked ? checked.error : '';
	});

	onMount(async () => {
		try {
			const res = await fetch('/customers');
			if (!res.ok) throw new Error();
			customers = (await res.json()).customers;
		} catch {
			customersError = 'Could not load customers. Please refresh the page.';
		} finally {
			customersLoading = false;
		}
	});

	/** When a sender is chosen, load their saved recipients. */
	async function loadRecipients() {
		recipientId = '';
		recipients = [];
		addingRecipient = false;
		errors = {};
		created = null;
		statusFilter = 'ALL';
		loadHistory();
		if (!customerId) return;

		recipientsLoading = true;
		try {
			const res = await fetch(`/customers/${customerId}/recipients`);
			if (!res.ok) throw new Error();
			recipients = (await res.json()).recipients;
		} catch {
			errors = { recipientId: 'Could not load saved recipients. Please try again.' };
		} finally {
			recipientsLoading = false;
		}
	}

	/** Load the chosen sender's transfers, newest first, with the status filter applied by the API. */
	async function loadHistory() {
		const request = ++historyRequest;
		historyError = '';
		if (!customerId) {
			history = [];
			return;
		}
		historyLoading = true;
		try {
			const query = statusFilter === 'ALL' ? '' : `?status=${statusFilter}`;
			const res = await fetch(`/customers/${customerId}/transfers${query}`);
			if (!res.ok) throw new Error();
			const data = await res.json();
			if (request === historyRequest) history = data.transfers;
		} catch {
			if (request === historyRequest) historyError = 'Could not load transfers. Please try again.';
		} finally {
			if (request === historyRequest) historyLoading = false;
		}
	}

	/** @param {string} filter */
	function showStatus(filter) {
		statusFilter = filter;
		loadHistory();
	}

	/** Cancel a PENDING transfer. The API answers 409 if staff already processed it. @param {any} transfer */
	async function cancel(transfer) {
		if (!confirm(`Cancel transfer ${transfer.reference} of ${money(transfer.amount)} to ${transfer.recipient.name}?`)) return;
		cancellingId = transfer.id;
		historyError = '';
		try {
			const res = await fetch(`/transfers/${transfer.id}/cancel`, { method: 'PATCH' });
			const data = await res.json();
			if (!res.ok) historyError = data.message ?? 'Could not cancel this transfer.';
			if (created?.id === transfer.id && data.transfer) created = data.transfer;
		} catch {
			historyError = 'Network error. Please try again.';
		} finally {
			cancellingId = '';
			await loadHistory();
		}
	}

	/** Badge colours per status. @type {Record<string, string>} */
	const statusStyle = {
		PENDING: 'bg-gold/25 text-forest-950',
		PAID: 'bg-forest-100 text-forest-900',
		FAILED: 'bg-clay/15 text-clay',
		CANCELLED: 'bg-forest-900/10 text-forest-900/70'
	};

	/** @param {SubmitEvent} event */
	async function saveRecipient(event) {
		event.preventDefault();
		savingRecipient = true;
		recipientErrors = {};
		try {
			const res = await fetch(`/customers/${customerId}/recipients`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(newRecipient)
			});
			const data = await res.json();
			if (!res.ok) {
				recipientErrors = data.errors ?? { form: data.message ?? 'Something went wrong.' };
				return;
			}
			recipients = [...recipients, data.recipient].sort((a, b) => a.name.localeCompare(b.name));
			recipientId = data.recipient.id;
			addingRecipient = false;
			newRecipient = { name: '', phone: '', country: 'Zimbabwe' };
			delete errors.recipientId;
		} catch {
			recipientErrors = { form: 'Network error. Please try again.' };
		} finally {
			savingRecipient = false;
		}
	}

	/** @param {SubmitEvent} event */
	async function submit(event) {
		event.preventDefault();
		errors = {};

		// Quick checks so obvious mistakes are caught before a round trip. The server checks everything again.
		if (!customerId) errors.customerId = 'Choose who is sending.';
		if (!recipientId) errors.recipientId = 'Choose a recipient.';
		const checked = validateAmount(amount);
		if ('error' in checked) errors.amount = checked.error;
		if (Object.keys(errors).length > 0) return;

		submitting = true;
		try {
			const res = await fetch('/transfers', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ customerId, recipientId, amount })
			});
			const data = await res.json();
			if (!res.ok) {
				errors = { form: data.message ?? 'Something went wrong.', ...(data.errors ?? {}) };
				return;
			}
			created = data.transfer;
			recipientId = '';
			amount = null;
			loadHistory();
		} catch {
			errors = { form: 'Network error. Please try again.' };
		} finally {
			submitting = false;
		}
	}

	const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
	/** @param {number} value */
	const money = (value) => usd.format(value);

	/** @param {string} iso */
	const when = (iso) =>
		new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

	/** @param {string} name */
	const initials = (name) =>
		name
			.split(/\s+/)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? '')
			.join('');

	const steps = [
		{ title: 'Choose who is sending', body: 'Pick the sender from the list.', color: 'bg-gold', text: 'text-forest-950' },
		{ title: 'Pick a saved recipient', body: 'Or add a new one in a few seconds.', color: 'bg-clay', text: 'text-cream' },
		{ title: 'Enter the amount', body: `US dollars, from ${money(MIN_AMOUNT)} to ${money(MAX_AMOUNT)}. The fee is ${FEE_PERCENT}% (minimum ${money(MIN_FEE)}) and is shown before you send.`, color: 'bg-forest-500', text: 'text-cream' },
		{ title: 'We process it', body: 'You get a reference straight away, and our team completes the transfer.', color: 'bg-cream', text: 'text-forest-950' }
	];

	/**
	 * @param {string} key
	 * @param {Record<string, string>} [errs]
	 */
	const inputClass = (key, errs = errors) =>
		`mt-1.5 w-full rounded-xl border bg-cream/50 px-3.5 py-2.5 text-forest-950 placeholder:text-forest-900/35 transition focus:outline-none focus:ring-4 ${
			errs[key]
				? 'border-clay focus:border-clay focus:ring-clay/15'
				: 'border-forest-900/15 focus:border-forest-700 focus:ring-forest-500/15'
		}`;
</script>

<svelte:head>
	<title>Wiremit · Send money</title>
</svelte:head>

<div class="min-h-screen bg-cream font-sans text-forest-950">
	<!-- Hero -->
	<header class="relative overflow-hidden bg-forest-900 text-cream">
		<MudclothPattern class="text-cream/[0.07]" />
		<div
			class="relative mx-auto grid max-w-6xl items-center gap-10 px-6 pt-12 pb-14 md:grid-cols-[1.1fr_1fr] md:pt-16"
		>
			<div>
				<p
					class="inline-flex items-center gap-2 rounded-full border border-gold/40 bg-forest-950/40 px-3.5 py-1 text-xs font-medium tracking-[0.25em] text-gold uppercase"
				>
					<span class="size-1.5 rotate-45 bg-gold"></span>
					Wiremit
				</p>
				<h1 class="mt-6 font-display text-4xl leading-[1.1] font-semibold md:text-6xl">
					Send love home,
					<span class="block font-accent text-[1.12em] leading-tight font-medium text-gold italic">across the continent.</span>
				</h1>
				<p class="mt-5 max-w-md text-lg text-cream/75">
					Pick a saved recipient, enter an amount, and see the fee before you send.
				</p>
				<a
					href="#new-transfer"
					class="mt-8 inline-flex items-center gap-2 rounded-full bg-gold px-6 py-3 font-medium text-forest-950 shadow-lg shadow-black/20 transition hover:-translate-y-0.5 hover:bg-[#ecbd52]"
				>
					Start a transfer
					<svg class="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
						<path d="M10 3a1 1 0 0 1 1 1v9.59l3.3-3.3a1 1 0 1 1 1.4 1.42l-5 5a1 1 0 0 1-1.4 0l-5-5a1 1 0 1 1 1.4-1.42l3.3 3.3V4a1 1 0 0 1 1-1Z" />
					</svg>
				</a>
			</div>
			<img
				src="/images/hero-sending-money.jpg"
				alt="A smiling woman looking at her phone with her bank card in hand, about to send money"
				width="1200"
				height="800"
				fetchpriority="high"
				class="mx-auto aspect-[3/2] w-full max-w-md rounded-3xl object-cover shadow-2xl ring-4 shadow-black/30 ring-gold/60 md:max-w-lg"
			/>
		</div>
		<div class="h-1 bg-gold" aria-hidden="true"></div>
	</header>

	<main class="mx-auto grid max-w-6xl items-start gap-6 px-4 py-8 sm:px-6 md:gap-10 md:py-14 lg:grid-cols-[1.15fr_1fr]">
		<!-- Create transfer -->
		<section
			id="new-transfer"
			class="relative overflow-hidden rounded-3xl bg-white shadow-xl ring-1 shadow-forest-900/10 ring-forest-900/5"
		>
			<div class="h-1 bg-gold" aria-hidden="true"></div>
			<div class="p-6 md:p-9">
				{#if created}
					<!-- Confirmation: replaces the form until the customer starts another transfer -->
					<div class="text-center" role="status">
						<span class="mx-auto grid size-16 place-items-center rounded-full bg-forest-100 text-forest-700">
							<svg class="size-8" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
								<path d="M16.7 5.3a1 1 0 0 1 0 1.4l-8 8a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.4L8 12.58l7.3-7.3a1 1 0 0 1 1.4 0Z" />
							</svg>
						</span>
						<h2 class="mt-5 font-display text-3xl font-semibold">Transfer created</h2>
						<p class="mt-2 text-forest-900/60">
							Our team will now process your transfer. Keep this reference and share it with
							{created.recipient.name}. They will need to present it when collecting the money.
						</p>
						<p
							class="mt-6 inline-block rounded-2xl border-2 border-dashed border-gold bg-cream px-6 py-3 font-mono text-2xl font-semibold tracking-widest"
						>
							{created.reference}
						</p>

						<dl class="mt-8 grid gap-3 text-left sm:grid-cols-2">
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">Amount sent</dt>
								<dd class="mt-1 font-display text-2xl font-semibold">{money(created.amount)}</dd>
							</div>
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">Fee</dt>
								<dd class="mt-1 font-display text-2xl font-semibold">{money(created.fee)}</dd>
							</div>
							<div class="rounded-2xl bg-forest-100/70 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">Total you pay</dt>
								<dd class="mt-1 font-display text-2xl font-semibold text-forest-900">{money(created.total)}</dd>
							</div>
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">Status</dt>
								<dd class="mt-1 text-lg font-medium capitalize">{created.status.toLowerCase()}</dd>
							</div>
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">From</dt>
								<dd class="mt-1 font-medium">{created.customer.name}</dd>
							</div>
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">To</dt>
								<dd class="mt-1 font-medium">{created.recipient.name}</dd>
								<dd class="text-sm text-forest-900/60">{created.recipient.country}</dd>
							</div>
						</dl>
						<p class="mt-4 text-sm text-forest-900/55">Created {when(created.createdAt)}</p>

						<button
							type="button"
							onclick={() => (created = null)}
							class="mt-8 rounded-full bg-forest-700 px-6 py-3 font-medium text-cream shadow-lg shadow-forest-700/25 transition hover:bg-forest-900"
						>
							Send another transfer
						</button>
					</div>
				{:else}
					<h2 class="font-display text-3xl font-semibold">New transfer</h2>
					<p class="mt-1 text-forest-900/60">Amounts are in US dollars.</p>

					{#if errors.form}
						<div class="mt-6 rounded-2xl border border-clay/30 bg-clay/10 p-4 text-sm text-clay" role="alert">
							{errors.form}
						</div>
					{/if}

					<form class="mt-8 space-y-8" onsubmit={submit} novalidate>
						<!-- 1. Sender -->
						<fieldset class="space-y-4">
							<legend class="flex items-center gap-3">
								<span class="grid size-9 place-items-center rounded-full bg-forest-700 font-display text-lg text-cream">1</span>
								<span>
									<span class="block font-display text-xl">Sender</span>
									<span class="block text-sm text-forest-900/60">Who is sending the money</span>
								</span>
							</legend>

							<label class="block">
								<span class="text-sm font-medium">Customer</span>
								<select
									id="customerId"
									class={inputClass('customerId')}
									bind:value={customerId}
									onchange={loadRecipients}
									disabled={customersLoading}
									aria-invalid={!!errors.customerId}
									aria-describedby="customerId-help"
								>
									<option value="" disabled>{customersLoading ? 'Loading…' : 'Choose who is sending'}</option>
									{#each customers as customer (customer.id)}
										<option value={customer.id}>{customer.name} · {customer.country}</option>
									{/each}
								</select>
								{#if errors.customerId}<p class="mt-1 text-sm text-clay">{errors.customerId}</p>{/if}
								{#if customersError}<p class="mt-1 text-sm text-clay" role="alert">{customersError}</p>{/if}
								<p id="customerId-help" class="mt-1.5 text-xs text-forest-900/50">
									Demo: there is no customer sign-in yet, so choose one of the sample customers.
								</p>
							</label>
						</fieldset>

						<!-- Divider motif -->
						<div class="flex items-center gap-3 text-gold" aria-hidden="true">
							<span class="h-px flex-1 bg-gradient-to-r from-transparent to-gold/60"></span>
							<span class="size-2 rotate-45 bg-clay"></span>
							<span class="size-3 rotate-45 border-2 border-gold"></span>
							<span class="size-2 rotate-45 bg-forest-700"></span>
							<span class="h-px flex-1 bg-gradient-to-l from-transparent to-gold/60"></span>
						</div>

						<!-- 2. Recipient -->
						<fieldset class="space-y-4">
							<legend class="flex items-center gap-3">
								<span class="grid size-9 place-items-center rounded-full bg-gold font-display text-lg text-forest-950">2</span>
								<span>
									<span class="block font-display text-xl">Recipient</span>
									<span class="block text-sm text-forest-900/60">Who will collect the money</span>
								</span>
							</legend>

							{#if !customerId}
								<p class="rounded-xl bg-cream/70 px-4 py-3 text-sm text-forest-900/60">Choose a sender first to see their saved recipients.</p>
							{:else if recipientsLoading}
								<div class="space-y-2" aria-busy="true">
									<div class="h-16 animate-pulse rounded-2xl bg-forest-100"></div>
									<div class="h-16 animate-pulse rounded-2xl bg-forest-100"></div>
								</div>
							{:else}
								{#if recipients.length === 0}
									<p class="rounded-xl bg-cream/70 px-4 py-3 text-sm text-forest-900/60">No saved recipients yet. Add one below.</p>
								{/if}

								<div class="space-y-2" role="radiogroup" aria-label="Saved recipients">
									{#each recipients as recipient (recipient.id)}
										<label class="relative block cursor-pointer">
											<input type="radio" name="recipient" value={recipient.id} bind:group={recipientId} class="peer sr-only" />
											<span
												class="flex items-center gap-3 rounded-2xl border border-forest-900/15 bg-white p-3.5 transition hover:border-forest-700/50 peer-checked:border-forest-700 peer-checked:bg-forest-100 peer-checked:ring-2 peer-checked:ring-forest-700 peer-focus-visible:ring-4 peer-focus-visible:ring-forest-500/30"
											>
												<span class="grid size-10 shrink-0 place-items-center rounded-full bg-gold text-sm font-semibold text-forest-950">{initials(recipient.name)}</span>
												<span class="min-w-0">
													<span class="block truncate font-medium">{recipient.name}</span>
													<span class="block truncate text-sm text-forest-900/60">{recipient.phone} · {recipient.country}</span>
												</span>
											</span>
										</label>
									{/each}
								</div>
								{#if errors.recipientId}<p class="text-sm text-clay" role="alert">{errors.recipientId}</p>{/if}

								{#if addingRecipient}
									<div class="space-y-4 rounded-2xl border border-dashed border-forest-700/40 bg-cream/50 p-4">
										<p class="font-medium">New recipient</p>
										{#if recipientErrors.form}<p class="text-sm text-clay" role="alert">{recipientErrors.form}</p>{/if}
										<div class="grid gap-4 sm:grid-cols-2">
											<label class="block sm:col-span-2">
												<span class="text-sm font-medium">Full name</span>
												<input class={inputClass('name', recipientErrors)} placeholder="Tendai Moyo" bind:value={newRecipient.name} aria-invalid={!!recipientErrors.name} />
												{#if recipientErrors.name}<p class="mt-1 text-sm text-clay">{recipientErrors.name}</p>{/if}
											</label>
											<label class="block">
												<span class="text-sm font-medium">Phone number</span>
												<input type="tel" class={inputClass('phone', recipientErrors)} placeholder="+263 77 123 4567" bind:value={newRecipient.phone} aria-invalid={!!recipientErrors.phone} />
												{#if recipientErrors.phone}<p class="mt-1 text-sm text-clay">{recipientErrors.phone}</p>{/if}
											</label>
											<label class="block">
												<span class="text-sm font-medium">Country</span>
												<select class={inputClass('country', recipientErrors)} bind:value={newRecipient.country}>
													{#each countries as country (country)}
														<option value={country}>{country}</option>
													{/each}
												</select>
												{#if recipientErrors.country}<p class="mt-1 text-sm text-clay">{recipientErrors.country}</p>{/if}
											</label>
										</div>
										<div class="flex gap-2">
											<button
												type="button"
												onclick={saveRecipient}
												disabled={savingRecipient}
												class="rounded-full bg-forest-700 px-5 py-2 text-sm font-medium text-cream transition hover:bg-forest-900 disabled:cursor-wait disabled:opacity-70"
											>
												{savingRecipient ? 'Saving…' : 'Save recipient'}
											</button>
											<button
												type="button"
												onclick={() => ((addingRecipient = false), (recipientErrors = {}))}
												class="rounded-full border border-forest-900/15 px-5 py-2 text-sm font-medium transition hover:bg-forest-900/5"
											>
												Cancel
											</button>
										</div>
									</div>
								{:else}
									<button
										type="button"
										onclick={() => (addingRecipient = true)}
										class="text-sm font-medium text-forest-700 underline decoration-gold decoration-2 underline-offset-4 hover:text-forest-900"
									>
										+ Add a new recipient
									</button>
								{/if}
							{/if}
						</fieldset>

						<!-- 3. Amount -->
						<fieldset class="space-y-4 rounded-2xl bg-forest-100/60 p-5">
							<legend class="sr-only">Amount</legend>
							<label class="block">
								<span class="text-sm font-medium">Amount (US dollars)</span>
								<span class="relative mt-1.5 block">
									<span class="pointer-events-none absolute inset-y-0 left-3.5 flex items-center font-display text-2xl text-forest-900/50">$</span>
									<input
										id="amount"
										type="number"
										inputmode="decimal"
										min={MIN_AMOUNT}
										max={MAX_AMOUNT}
										step="0.01"
										class="{inputClass('amount')} !mt-0 pl-9 font-display text-2xl"
										placeholder="0.00"
										bind:value={amount}
										aria-invalid={!!(errors.amount || amountHint)}
										aria-describedby="amount-help"
									/>
								</span>
								<p id="amount-help" class="mt-1.5 text-sm {errors.amount || amountHint ? 'text-clay' : 'text-forest-900/55'}">
									{errors.amount || amountHint || `Between ${money(MIN_AMOUNT)} and ${money(MAX_AMOUNT)}.`}
								</p>
							</label>

							<dl class="space-y-2 border-t border-dashed border-forest-900/15 pt-4 text-sm">
								<div class="flex justify-between">
									<dt class="text-forest-900/65">Amount</dt>
									<dd class="font-medium">{breakdown ? money(breakdown.amount) : '—'}</dd>
								</div>
								<div class="flex justify-between">
									<dt class="text-forest-900/65">Fee ({FEE_PERCENT}%, minimum {money(MIN_FEE)})</dt>
									<dd class="font-medium">{breakdown ? money(breakdown.fee) : '—'}</dd>
								</div>
								<div class="flex items-baseline justify-between border-t border-forest-900/10 pt-2">
									<dt class="font-medium">Total you pay</dt>
									<dd class="font-display text-xl font-semibold text-forest-900">{breakdown ? money(breakdown.total) : '—'}</dd>
								</div>
							</dl>
						</fieldset>

						<button
							type="submit"
							disabled={submitting}
							class="flex w-full items-center justify-center gap-2 rounded-full bg-forest-700 px-6 py-3.5 text-lg font-medium text-cream shadow-lg shadow-forest-700/25 transition hover:bg-forest-900 disabled:cursor-wait disabled:opacity-70"
						>
							{#if submitting}
								<span class="size-4 animate-spin rounded-full border-2 border-cream/40 border-t-cream"></span>
								Sending…
							{:else}
								Send transfer
							{/if}
						</button>
					</form>
				{/if}
			</div>
		</section>

		<!-- How it works -->
		<aside class="relative order-first overflow-hidden rounded-3xl bg-forest-900 text-cream lg:sticky lg:top-8 lg:order-none">
			<MudclothPattern class="text-cream/[0.06]" />
			<div class="relative p-5 md:p-10">
				<h2 class="font-display text-xl font-semibold md:text-3xl">How it works</h2>
				<p class="mt-2 hidden text-cream/70 md:block">Four simple steps from you to your loved ones.</p>

				<ol class="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 md:mt-8 md:block md:space-y-7">
					{#each steps as step, i (step.title)}
						<li class="flex items-center gap-2 md:items-start md:gap-4">
							<span class="relative grid size-8 shrink-0 place-items-center md:size-10" aria-hidden="true">
								<span class="absolute inset-1 rotate-45 rounded-md {step.color}"></span>
								<span class="relative text-sm font-display font-semibold md:text-base {step.text}">{i + 1}</span>
							</span>
							<span>
								<span class="block text-sm leading-snug font-medium md:text-base">{step.title}</span>
								<span class="mt-0.5 hidden text-sm text-cream/65 md:block">{step.body}</span>
							</span>
						</li>
					{/each}
				</ol>
			</div>
			<div class="relative h-1 bg-gold" aria-hidden="true"></div>
		</aside>
	</main>

	<!-- The sender's transfers. Outside the grid above, so the sticky panel cannot slide over it. -->
	<div class="mx-auto max-w-6xl px-4 pb-8 sm:px-6 md:pb-14">
		<section
			id="transfers"
			class="overflow-hidden rounded-3xl bg-white shadow-xl ring-1 shadow-forest-900/10 ring-forest-900/5"
			aria-labelledby="transfers-title"
		>
			<div class="h-1 bg-gold" aria-hidden="true"></div>
			<div class="p-6 md:p-9">
				<div class="flex flex-wrap items-end justify-between gap-4">
					<div>
						<h2 id="transfers-title" class="font-display text-3xl font-semibold">Your transfers</h2>
						<p class="mt-1 text-forest-900/60">
							{customerId ? 'Newest first. You can cancel a transfer while it is still pending.' : 'Choose a sender above to see their transfers.'}
						</p>
					</div>
					{#if customerId}
						<div class="flex flex-wrap gap-1.5" role="group" aria-label="Filter by status">
							{#each filters as filter (filter)}
								<button
									type="button"
									onclick={() => showStatus(filter)}
									aria-pressed={statusFilter === filter}
									class="rounded-full px-3.5 py-1.5 text-sm font-medium capitalize transition {statusFilter === filter
										? 'bg-forest-700 text-cream'
										: 'border border-forest-900/15 text-forest-900/70 hover:bg-forest-900/5'}"
								>
									{filter.toLowerCase()}
								</button>
							{/each}
						</div>
					{/if}
				</div>

				{#if historyError}
					<div class="mt-6 rounded-2xl border border-clay/30 bg-clay/10 p-4 text-sm text-clay" role="alert">{historyError}</div>
				{/if}

				{#if customerId}
					{#if historyLoading && history.length === 0}
						<div class="mt-6 space-y-2" aria-busy="true">
							<div class="h-16 animate-pulse rounded-2xl bg-forest-100"></div>
							<div class="h-16 animate-pulse rounded-2xl bg-forest-100"></div>
						</div>
					{:else if history.length === 0}
						<p class="mt-6 rounded-xl bg-cream/70 px-4 py-3 text-sm text-forest-900/60">
							{statusFilter === 'ALL' ? 'No transfers yet.' : `No ${statusFilter.toLowerCase()} transfers.`}
						</p>
					{:else}
						<ul class="mt-6 divide-y divide-forest-900/10" aria-busy={historyLoading}>
							{#each history as transfer (transfer.id)}
								<!-- Phone: two lines (who + amount, then status + cancel). Wider screens: one line. -->
								<li class="grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 py-4 sm:grid-cols-[auto_1fr_auto_auto] sm:gap-x-5">
									<span class="grid size-10 shrink-0 place-items-center rounded-full bg-gold text-sm font-semibold text-forest-950" aria-hidden="true">
										{initials(transfer.recipient.name)}
									</span>
									<div class="min-w-0">
										<p class="truncate font-medium">{transfer.recipient.name} <span class="font-normal text-forest-900/55">· {transfer.recipient.country}</span></p>
										<p class="text-sm text-forest-900/55">
											<span class="font-mono">{transfer.reference}</span>
											<span class="block sm:inline"><span class="hidden sm:inline">·</span> {when(transfer.createdAt)}</span>
										</p>
									</div>
									<div class="text-right">
										<p class="font-display text-lg font-semibold">{money(transfer.amount)}</p>
										<p class="text-xs text-forest-900/55">
											<span class="block sm:inline">Fee {money(transfer.fee)}</span>
											<span class="hidden sm:inline">·</span>
											<span class="block sm:inline">Total {money(transfer.total)}</span>
										</p>
									</div>
									<div class="col-span-2 col-start-2 flex items-center justify-between gap-4 sm:col-span-1 sm:col-start-auto sm:justify-end">
										<span class="w-24 rounded-full px-2.5 py-1 text-center text-xs font-semibold tracking-wide uppercase {statusStyle[transfer.status]}">
											{transfer.status.toLowerCase()}
										</span>
										<div class="w-20 text-right">
											{#if transfer.status === 'PENDING'}
												<button
													type="button"
													onclick={() => cancel(transfer)}
													disabled={cancellingId === transfer.id}
													class="text-sm font-medium text-clay underline decoration-clay/40 underline-offset-4 hover:decoration-clay disabled:cursor-wait disabled:opacity-60"
												>
													{cancellingId === transfer.id ? 'Cancelling…' : 'Cancel'}
												</button>
											{/if}
										</div>
									</div>
								</li>
							{/each}
						</ul>
					{/if}
				{/if}
			</div>
		</section>
	</div>

	<footer class="bg-forest-950 text-cream/60">
		<div class="h-1 bg-gold" aria-hidden="true"></div>
		<div class="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-6 py-6 text-sm">
			<p>Wiremit demo · US dollars only. Fee: 3% of the amount, minimum $2.00.</p>
			<a href="/backoffice" class="hover:text-cream">Staff sign in →</a>
		</div>
	</footer>
</div>
