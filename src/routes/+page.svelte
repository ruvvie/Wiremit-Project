<script>
	import MudclothPattern from '#lib/components/MudclothPattern.svelte';

	const currencies = ['USD', 'GBP', 'ZAR', 'KES', 'NGN', 'GHS'];
	const countries = [
		'Zimbabwe',
		'South Africa',
		'Kenya',
		'Nigeria',
		'Ghana',
		'Zambia',
		'Botswana',
		'United Kingdom',
		'United States'
	];

	const blankForm = () => ({
		sender: { name: '', phone: '', country: 'United Kingdom' },
		receiver: { name: '', phone: '', country: 'Zimbabwe' },
		amount: null,
		currency: 'USD',
		note: ''
	});

	let form = $state(blankForm());
	/** @type {Record<string, string>} */
	let errors = $state({});
	let submitting = $state(false);
	/** The transfer just created. While set, the confirmation replaces the form. @type {any} */
	let created = $state(null);

	/** @param {SubmitEvent} event */
	async function submit(event) {
		event.preventDefault();
		submitting = true;
		errors = {};
		created = null;
		try {
			const res = await fetch('/api/transfers', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ ...form, amount: Number(form.amount) })
			});
			const data = await res.json();
			if (!res.ok) {
				errors = { form: data.message ?? 'Something went wrong.', ...(data.errors ?? {}) };
				return;
			}
			created = data.transfer;
			form = blankForm();
		} catch {
			errors = { form: 'Network error. Please try again.' };
		} finally {
			submitting = false;
		}
	}

	/** @param {number} amount @param {string} currency */
	const money = (amount, currency) =>
		new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);

	/** @param {string} iso */
	const when = (iso) =>
		new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });

	const steps = [
		{ title: 'Tell us who is sending', body: 'Your name, phone number and country.', color: 'bg-gold', text: 'text-forest-950' },
		{ title: 'Tell us who receives it', body: 'The person collecting the money, and where.', color: 'bg-clay', text: 'text-cream' },
		{ title: 'Choose the amount', body: 'Pick a currency and add a note if you like.', color: 'bg-forest-500', text: 'text-cream' },
		{ title: 'We process it', body: 'You get a reference straight away, and our team completes the transfer.', color: 'bg-cream', text: 'text-forest-950' }
	];

	/** @param {string} key */
	const inputClass = (key) =>
		`mt-1.5 w-full rounded-xl border bg-cream/50 px-3.5 py-2.5 text-forest-950 placeholder:text-forest-900/35 transition focus:outline-none focus:ring-4 ${
			errors[key]
				? 'border-clay focus:border-clay focus:ring-clay/15'
				: 'border-forest-900/15 focus:border-forest-700 focus:ring-forest-500/15'
		}`;
</script>

<svelte:head>
	<title>Wiremit · Send money</title>
</svelte:head>

{#snippet fieldError(key)}
	{#if errors[key]}
		<p id="{key}-error" class="mt-1 text-sm text-clay">{errors[key]}</p>
	{/if}
{/snippet}

{#snippet party(/** @type {'sender' | 'receiver'} */ who, title, hint, step)}
	<fieldset class="space-y-4">
		<legend class="flex items-center gap-3">
			<span
				class="grid size-9 place-items-center rounded-full font-display text-lg {who === 'sender'
					? 'bg-forest-700 text-cream'
					: 'bg-gold text-forest-950'}">{step}</span
			>
			<span>
				<span class="block font-display text-xl">{title}</span>
				<span class="block text-sm text-forest-900/60">{hint}</span>
			</span>
		</legend>

		<div class="grid gap-4 sm:grid-cols-2">
			<label class="block sm:col-span-2">
				<span class="text-sm font-medium">Full name</span>
				<input
					id="{who}.name"
					class={inputClass(`${who}.name`)}
					placeholder={who === 'sender' ? 'Amara Okafor' : 'Tendai Moyo'}
					autocomplete={who === 'sender' ? 'name' : 'off'}
					bind:value={form[who].name}
					aria-invalid={!!errors[`${who}.name`]}
					aria-describedby="{who}.name-error"
				/>
				{@render fieldError(`${who}.name`)}
			</label>

			<label class="block">
				<span class="text-sm font-medium">Phone number</span>
				<input
					id="{who}.phone"
					type="tel"
					class={inputClass(`${who}.phone`)}
					placeholder={who === 'sender' ? '+44 7700 900123' : '+263 77 123 4567'}
					autocomplete={who === 'sender' ? 'tel' : 'off'}
					bind:value={form[who].phone}
					aria-invalid={!!errors[`${who}.phone`]}
					aria-describedby="{who}.phone-error"
				/>
				{@render fieldError(`${who}.phone`)}
			</label>

			<label class="block">
				<span class="text-sm font-medium">Country</span>
				<select
					id="{who}.country"
					class={inputClass(`${who}.country`)}
					bind:value={form[who].country}
				>
					{#each countries as country (country)}
						<option value={country}>{country}</option>
					{/each}
				</select>
				{@render fieldError(`${who}.country`)}
			</label>
		</div>
	</fieldset>
{/snippet}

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
					Enter the sender and receiver, choose an amount, and get a reference you can keep.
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
							{created.receiver.name}. They will need to present it when collecting the money.
						</p>
						<p
							class="mt-6 inline-block rounded-2xl border-2 border-dashed border-gold bg-cream px-6 py-3 font-mono text-2xl font-semibold tracking-widest"
						>
							{created.reference}
						</p>

						<dl class="mt-8 grid gap-3 text-left sm:grid-cols-2">
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">Amount</dt>
								<dd class="mt-1 font-display text-2xl font-semibold">{money(created.amount, created.currency)}</dd>
							</div>
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">Status</dt>
								<dd class="mt-1 text-lg font-medium capitalize">{created.status}</dd>
							</div>
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">From</dt>
								<dd class="mt-1 font-medium">{created.sender.name}</dd>
								<dd class="text-sm text-forest-900/60">{created.sender.country}</dd>
							</div>
							<div class="rounded-2xl bg-cream/60 p-4">
								<dt class="text-xs tracking-wider text-forest-900/55 uppercase">To</dt>
								<dd class="mt-1 font-medium">{created.receiver.name}</dd>
								<dd class="text-sm text-forest-900/60">{created.receiver.country}</dd>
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
				<p class="mt-1 text-forest-900/60">Every field is required except the note.</p>

				{#if errors.form}
					<div class="mt-6 rounded-2xl border border-clay/30 bg-clay/10 p-4 text-sm text-clay" role="alert">
						{errors.form}
					</div>
				{/if}

				<form class="mt-8 space-y-8" onsubmit={submit} novalidate>
					{@render party('sender', 'Sender', 'Who is sending the money', 1)}

					<!-- Divider motif -->
					<div class="flex items-center gap-3 text-gold" aria-hidden="true">
						<span class="h-px flex-1 bg-gradient-to-r from-transparent to-gold/60"></span>
						<span class="size-2 rotate-45 bg-clay"></span>
						<span class="size-3 rotate-45 border-2 border-gold"></span>
						<span class="size-2 rotate-45 bg-forest-700"></span>
						<span class="h-px flex-1 bg-gradient-to-l from-transparent to-gold/60"></span>
					</div>

					{@render party('receiver', 'Receiver', 'Who will collect the money', 2)}

					<fieldset class="space-y-4 rounded-2xl bg-forest-100/60 p-5">
						<legend class="sr-only">Amount</legend>
						<div class="grid gap-4 sm:grid-cols-[1fr_8rem]">
							<label class="block">
								<span class="text-sm font-medium">Amount</span>
								<input
									id="amount"
									type="number"
									inputmode="decimal"
									min="0"
									step="0.01"
									class="{inputClass('amount')} font-display text-2xl"
									placeholder="0.00"
									bind:value={form.amount}
									aria-invalid={!!errors.amount}
									aria-describedby="amount-error"
								/>
								{@render fieldError('amount')}
							</label>
							<label class="block">
								<span class="text-sm font-medium">Currency</span>
								<select id="currency" class="{inputClass('currency')} text-lg" bind:value={form.currency}>
									{#each currencies as currency (currency)}
										<option value={currency}>{currency}</option>
									{/each}
								</select>
								{@render fieldError('currency')}
							</label>
						</div>
						<label class="block">
							<span class="text-sm font-medium">Note <span class="font-normal text-forest-900/50">(optional)</span></span>
							<input
								id="note"
								maxlength="140"
								class={inputClass('note')}
								placeholder="School fees for January"
								bind:value={form.note}
								aria-describedby="note-error"
							/>
							{@render fieldError('note')}
						</label>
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

	<footer class="bg-forest-950 text-cream/60">
		<div class="h-1 bg-gold" aria-hidden="true"></div>
		<div class="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-6 py-6 text-sm">
			<p>Wiremit demo · Transfers are stored in Supabase.</p>
			<a href="/backoffice" class="hover:text-cream">Staff sign in →</a>
		</div>
	</footer>
</div>
