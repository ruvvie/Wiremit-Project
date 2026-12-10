<script>
	import MudclothPattern from '#lib/components/MudclothPattern.svelte';

	let { data, form } = $props();
</script>

<svelte:head>
	<title>Staff sign in · Wiremit back office</title>
</svelte:head>

<div class="relative flex min-h-screen flex-col bg-forest-900 font-sans text-forest-950">
	<MudclothPattern class="text-cream/[0.07]" />
	<div class="relative h-1 bg-gold" aria-hidden="true"></div>

	<main class="relative flex flex-1 items-center justify-center p-6">
		<div class="w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl shadow-black/30">
			<div class="bg-forest-950 px-8 py-6 text-cream">
				<p class="flex items-center gap-2 text-xs font-medium tracking-[0.25em] text-gold uppercase">
					<span class="size-1.5 rotate-45 bg-gold"></span>
					Wiremit
				</p>
				<h1 class="mt-2 font-display text-2xl font-semibold">Back office</h1>
				<p class="mt-1 text-sm text-cream/70">Staff sign in to process transfers.</p>
			</div>

			{#if !data.configured}
				<div class="space-y-4 p-8">
					<p class="rounded-xl border border-gold/40 bg-gold/10 px-3.5 py-3 text-sm" role="status">
						The back office is switched off on this server because staff sign-in (Supabase Auth) has not been set up.
						See the README.
					</p>
					<a href="/" class="block text-center text-sm text-forest-900/60 hover:text-forest-900">← Back to the customer page</a>
				</div>
			{:else}
			<form method="POST" class="space-y-4 p-8">
				{#if form?.message}
					<p class="rounded-xl border border-clay/30 bg-clay/10 px-3.5 py-2.5 text-sm text-clay" role="alert">
						{form.message}
					</p>
				{/if}

				<label class="block">
					<span class="text-sm font-medium">Email</span>
					<input
						name="email"
						type="email"
						autocomplete="username"
						required
						value={form?.email ?? ''}
						class="mt-1.5 w-full rounded-xl border border-forest-900/15 bg-cream/50 px-3.5 py-2.5 focus:border-forest-700 focus:ring-4 focus:ring-forest-500/15 focus:outline-none"
					/>
				</label>

				<label class="block">
					<span class="text-sm font-medium">Password</span>
					<input
						name="password"
						type="password"
						autocomplete="current-password"
						required
						class="mt-1.5 w-full rounded-xl border border-forest-900/15 bg-cream/50 px-3.5 py-2.5 focus:border-forest-700 focus:ring-4 focus:ring-forest-500/15 focus:outline-none"
					/>
				</label>

				<button
					type="submit"
					class="w-full rounded-full bg-forest-700 px-6 py-3 font-medium text-cream transition hover:bg-forest-900"
				>
					Sign in
				</button>

				<a href="/" class="block text-center text-sm text-forest-900/60 hover:text-forest-900">
					← Back to the customer page
				</a>
			</form>
			{/if}
		</div>
	</main>
</div>
