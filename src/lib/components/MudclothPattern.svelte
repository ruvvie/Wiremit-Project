<script>
	/** Mudcloth-inspired line pattern that fills its positioned parent. Colour comes from `currentColor`. */
	let { class: className = '' } = $props();
	const uid = $props.id();
</script>

<svg class="pointer-events-none absolute inset-0 h-full w-full {className}" aria-hidden="true">
	<defs>
		<pattern id="mud-{uid}" width="48" height="48" patternUnits="userSpaceOnUse">
			<g fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round">
				<path d="M4 10h12M10 4v12" />
				<path d="M36 4l6 6-6 6-6-6Z" />
				<path d="M0 30l6-5 6 5 6-5 6 5 6-5 6 5 6-5 6 5" />
			</g>
			<g fill="currentColor">
				<circle cx="10" cy="42" r="1.6" />
				<circle cx="24" cy="42" r="1.6" />
				<circle cx="38" cy="42" r="1.6" />
			</g>
		</pattern>
	</defs>
	<rect width="100%" height="100%" fill="url(#mud-{uid})" />
</svg>
