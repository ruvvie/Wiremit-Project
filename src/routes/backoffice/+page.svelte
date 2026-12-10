<script>
	import { onMount } from 'svelte';
	import KenteStrip from '#lib/components/KenteStrip.svelte';
	import MudclothPattern from '#lib/components/MudclothPattern.svelte';

	let { data } = $props();

	const tabs = [
		{ id: 'pending', label: 'Pending' },
		{ id: 'completed', label: 'Completed' },
		{ id: 'failed', label: 'Failed' },
		{ id: 'cancelled', label: 'Cancelled' },
		{ id: 'all', label: 'All' }
	];

	/** Buttons shown on a pending transfer, and how each one asks for confirmation. */
	const actions = [
		{ status: 'completed', label: 'Complete', style: 'bg-forest-700 text-cream hover:bg-forest-900' },
		{ status: 'failed', label: 'Fail', style: 'border border-clay/40 text-clay hover:bg-clay/10' },
		{ status: 'cancelled', label: 'Cancel', style: 'border border-forest-900/15 text-forest-900/70 hover:bg-forest-900/5' }
	];

	/** @type {Record<string, string>} */
	const statusStyle = {
		pending: 'bg-gold/15 text-[#8a5f0b]',
		completed: 'bg-forest-100 text-forest-700',
		failed: 'bg-clay/10 text-clay',
		cancelled: 'bg-forest-900/5 text-forest-900/60'
	};

	/** @type {any[]} */
	let transfers = $state([]);
	let loading = $state(true);
	let loadError = $state('');
	let activeTab = $state('pending');
	let search = $state('');
	/** Id of the transfer being processed, so its buttons can be disabled. */
	let busyId = $state('');
	/** @type {{ kind: 'ok' | 'error', text: string } | null} */
	let notice = $state(null);

	/** @type {Record<string, number>} */
	let counts = $derived(
		Object.fromEntries(
			tabs.map((tab) => [
				tab.id,
				tab.id === 'all' ? transfers.length : transfers.filter((t) => t.status === tab.id).length
			])
		)
	);

	let visible = $derived.by(() => {
		const query = search.trim().toLowerCase();
		return transfers.filter((t) => {
			if (activeTab !== 'all' && t.status !== activeTab) return false;
			if (!query) return true;
			return [t.reference, t.sender.name, t.sender.phone, t.receiver.name, t.receiver.phone]
				.join(' ')
				.toLowerCase()
				.includes(query);
		});
	});

	onMount(loadTransfers);

	/** Session expired or revoked: send staff back to sign in. */
	function toLogin() {
		window.location.href = '/backoffice/login';
	}

	async function loadTransfers() {
		loading = true;
		loadError = '';
		try {
			const res = await fetch('/api/transfers');
			if (res.status === 401) return toLogin();
			if (!res.ok) throw new Error();
			transfers = (await res.json()).transfers;
		} catch {
			loadError = 'Could not load transfers. Please try again.';
		} finally {
			loading = false;
		}
	}

	/** @param {any} transfer @param {(typeof actions)[number]} action */
	async function process(transfer, action) {
		const amount = money(transfer.amount, transfer.currency);
		if (!confirm(`${action.label} ${transfer.reference} (${amount} to ${transfer.receiver.name})?`)) return;

		busyId = transfer.id;
		notice = null;
		try {
			const res = await fetch(`/api/transfers/${transfer.id}`, {
				method: 'PATCH',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ status: action.status })
			});
			if (res.status === 401) return toLogin();
			const body = await res.json();

			// 200 = processed; 409 = someone else processed it first. Either way, show its real status.
			if (body.transfer) {
				transfers = transfers.map((t) => (t.id === body.transfer.id ? body.transfer : t));
			}
			notice = res.ok
				? { kind: 'ok', text: `${transfer.reference} is now ${body.transfer.status}.` }
				: { kind: 'error', text: body.message ?? 'Could not process the transfer.' };
		} catch {
			notice = { kind: 'error', text: 'Network error. Please try again.' };
		} finally {
			busyId = '';
		}
	}

	/** @param {number} amount @param {string} currency */
	const money = (amount, currency) =>
		new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(amount);

	/** @param {string} iso */
	const when = (iso) =>
		new Date(iso).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
</script>

<svelte:head>
	<title>Back office · Wiremit</title>
</svelte:head>

<div class="min-h-screen bg-cream font-sans text-forest-950">
	<header class="relative overflow-hidden bg-forest-900 text-cream">
		<MudclothPattern class="text-cream/[0.07]" />
		<div class="relative mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-6 py-6">
			<div>
				<p class="flex items-center gap-2 text-xs font-medium tracking-[0.25em] text-gold uppercase">
					<span class="size-1.5 rotate-45 bg-gold"></span>
					Wiremit
				</p>
				<h1 class="mt-1 font-display text-3xl font-semibold">Back office</h1>
			</div>
			<div class="flex items-center gap-4 text-sm">
				<span class="text-cream/70">{data.staffEmail}</span>
				<form method="POST" action="/backoffice/logout">
					<button class="rounded-full border border-cream/30 px-4 py-1.5 transition hover:bg-cream/10">
						Sign out
					</button>
				</form>
			</div>
		</div>
		<KenteStrip />
	</header>

	<main class="mx-auto max-w-7xl px-6 py-10">
		<!-- Status counts -->
		<div class="grid grid-cols-2 gap-4 sm:grid-cols-4">
			{#each tabs.slice(0, 4) as tab (tab.id)}
				<button
					type="button"
					onclick={() => (activeTab = tab.id)}
					class="rounded-2xl bg-white p-5 text-left shadow-sm ring-1 transition hover:-translate-y-0.5 {activeTab === tab.id
						? 'ring-2 ring-forest-700'
						: 'ring-forest-900/5'}"
				>
					<span class="text-sm text-forest-900/60">{tab.label}</span>
					<span class="mt-1 block font-display text-3xl font-semibold">{loading ? '–' : counts[tab.id]}</span>
				</button>
			{/each}
		</div>

		<!-- Tabs, search and refresh -->
		<div class="mt-8 flex flex-wrap items-center justify-between gap-4">
			<div class="flex flex-wrap gap-1 rounded-full bg-forest-900/5 p-1" role="tablist">
				{#each tabs as tab (tab.id)}
					<button
						type="button"
						role="tab"
						aria-selected={activeTab === tab.id}
						onclick={() => (activeTab = tab.id)}
						class="rounded-full px-4 py-1.5 text-sm font-medium transition {activeTab === tab.id
							? 'bg-forest-900 text-cream'
							: 'text-forest-900/70 hover:text-forest-900'}"
					>
						{tab.label}
						<span class="ml-1 opacity-60">{loading ? '' : counts[tab.id]}</span>
					</button>
				{/each}
			</div>

			<div class="flex items-center gap-2">
				<input
					type="search"
					bind:value={search}
					placeholder="Search reference, name or phone"
					aria-label="Search transfers"
					class="w-72 max-w-full rounded-full border border-forest-900/15 bg-white px-4 py-2 text-sm focus:border-forest-700 focus:ring-4 focus:ring-forest-500/15 focus:outline-none"
				/>
				<button
					type="button"
					onclick={loadTransfers}
					disabled={loading}
					class="rounded-full border border-forest-900/15 bg-white px-4 py-2 text-sm font-medium transition hover:bg-forest-100 disabled:opacity-60"
				>
					Refresh
				</button>
			</div>
		</div>

		{#if notice}
			<p
				class="mt-6 rounded-2xl border p-4 text-sm {notice.kind === 'ok'
					? 'border-forest-500/30 bg-forest-100 text-forest-900'
					: 'border-clay/30 bg-clay/10 text-clay'}"
				role="status"
			>
				{notice.text}
			</p>
		{/if}

		<!-- Transfers table -->
		<div class="mt-6 overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-forest-900/5">
			{#if loading}
				<p class="p-10 text-center text-forest-900/60" aria-busy="true">Loading transfers…</p>
			{:else if loadError}
				<p class="p-10 text-center text-clay" role="alert">{loadError}</p>
			{:else if visible.length === 0}
				<div class="p-12 text-center">
					<div class="mx-auto flex w-fit gap-1.5" aria-hidden="true">
						<span class="size-2.5 rotate-45 bg-gold"></span>
						<span class="size-2.5 rotate-45 bg-clay"></span>
						<span class="size-2.5 rotate-45 bg-forest-500"></span>
					</div>
					<p class="mt-3 font-display text-lg">Nothing here</p>
					<p class="text-sm text-forest-900/60">
						{search ? 'No transfers match your search.' : 'No transfers with this status.'}
					</p>
				</div>
			{:else}
				<div class="overflow-x-auto">
					<table class="w-full min-w-[56rem] text-left text-sm">
						<thead class="bg-forest-900/[0.03] text-xs tracking-wider text-forest-900/55 uppercase">
							<tr>
								<th class="px-5 py-3 font-medium">Reference</th>
								<th class="px-5 py-3 font-medium">Sender</th>
								<th class="px-5 py-3 font-medium">Receiver</th>
								<th class="px-5 py-3 text-right font-medium">Amount</th>
								<th class="px-5 py-3 font-medium">Status</th>
								<th class="px-5 py-3 text-right font-medium">Actions</th>
							</tr>
						</thead>
						<tbody class="divide-y divide-forest-900/5">
							{#each visible as t (t.id)}
								<tr class="align-top transition hover:bg-cream/40">
									<td class="px-5 py-4">
										<span class="font-mono text-xs font-semibold tracking-wider">{t.reference}</span>
										<span class="mt-1 block text-xs text-forest-900/55">{when(t.createdAt)}</span>
									</td>
									<td class="px-5 py-4">
										<span class="block font-medium">{t.sender.name}</span>
										<span class="block text-xs text-forest-900/55">{t.sender.phone} · {t.sender.country}</span>
									</td>
									<td class="px-5 py-4">
										<span class="block font-medium">{t.receiver.name}</span>
										<span class="block text-xs text-forest-900/55">{t.receiver.phone} · {t.receiver.country}</span>
										{#if t.note}<span class="mt-1 block text-xs text-forest-900/55 italic">“{t.note}”</span>{/if}
									</td>
									<td class="px-5 py-4 text-right font-display text-base font-semibold whitespace-nowrap">
										{money(t.amount, t.currency)}
									</td>
									<td class="px-5 py-4">
										<span class="inline-block rounded-full px-2.5 py-0.5 text-xs font-medium capitalize {statusStyle[t.status]}">
											{t.status}
										</span>
										{#if t.processedAt}
											<span class="mt-1 block text-xs text-forest-900/55">{when(t.processedAt)}</span>
										{/if}
									</td>
									<td class="px-5 py-4">
										{#if t.status === 'pending'}
											<div class="flex justify-end gap-2">
												{#each actions as action (action.status)}
													<button
														type="button"
														disabled={busyId === t.id}
														onclick={() => process(t, action)}
														class="rounded-full px-3 py-1.5 text-xs font-medium transition disabled:cursor-wait disabled:opacity-50 {action.style}"
													>
														{action.label}
													</button>
												{/each}
											</div>
										{:else}
											<span class="block text-right text-xs text-forest-900/40">Processed</span>
										{/if}
									</td>
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{/if}
		</div>
		{#if !loading && transfers.length >= 200}
			<p class="mt-3 text-xs text-forest-900/50">Showing the 200 most recent transfers.</p>
		{/if}
	</main>
</div>
