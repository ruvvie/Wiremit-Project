<script>
	/** A woven, kente-inspired band. */
	let { class: className = '' } = $props();
	const uid = $props.id();
</script>

<svg class="block h-4 w-full {className}" aria-hidden="true">
	<defs>
		<pattern id="kente-{uid}" width="96" height="16" patternUnits="userSpaceOnUse">
			<rect width="96" height="16" fill="#0b2a1c" />
			<rect width="24" height="16" fill="#e3a92b" />
			<rect x="4" y="4" width="16" height="8" fill="#0f3d2a" />
			<rect x="8" y="6" width="8" height="4" fill="#c2592f" />
			<rect x="26" width="6" height="16" fill="#c2592f" />
			<rect x="35" width="2" height="16" fill="#e3a92b" />
			<rect x="40" width="24" height="16" fill="#1f7a4d" />
			<path d="M40 8 52 2l12 6-12 6Z" fill="#f7f1e3" />
			<path d="M46 8l6-3 6 3-6 3Z" fill="#0b2a1c" />
			<rect x="67" width="2" height="16" fill="#e3a92b" />
			<rect x="72" width="6" height="16" fill="#c2592f" />
			<rect x="82" width="14" height="16" fill="#2f9e64" />
			<path d="M82 4h14M82 8h14M82 12h14" stroke="#0b2a1c" stroke-width="1" />
		</pattern>
	</defs>
	<rect width="100%" height="100%" fill="url(#kente-{uid})" />
</svg>
