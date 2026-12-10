<script>
	/** Savanna sunset with a baobab tree, framed in an arch. */
	let { class: className = '' } = $props();
	const uid = $props.id();
</script>

<div
	class="overflow-hidden rounded-t-full border-4 border-gold/70 bg-forest-700 shadow-2xl shadow-black/30 {className}"
>
	<svg viewBox="0 0 400 300" class="block h-auto w-full" role="img" aria-label="A baobab tree against a setting sun">
		<defs>
			<linearGradient id="sky-{uid}" x1="0" y1="0" x2="0" y2="1">
				<stop offset="0" stop-color="#2f9e64" />
				<stop offset="1" stop-color="#1f7a4d" />
			</linearGradient>
		</defs>

		<rect width="400" height="300" fill="url(#sky-{uid})" />

		<!-- Sun, in concentric bands -->
		<circle cx="212" cy="165" r="100" fill="#e3a92b" opacity="0.35" />
		<circle cx="212" cy="165" r="82" fill="#e3a92b" />
		<circle cx="212" cy="165" r="62" fill="#ecbd52" />
		<circle cx="212" cy="165" r="40" fill="#f3d27e" />

		<!-- Birds -->
		<g fill="none" stroke="#0b2a1c" stroke-width="2" stroke-linecap="round" opacity="0.8">
			<path d="M300 70q5-5 10 0q5-5 10 0" />
			<path d="M326 88q4-4 8 0q4-4 8 0" />
			<path d="M88 96q4-4 8 0q4-4 8 0" />
		</g>

		<!-- Distant hills -->
		<path
			d="M0 222C80 192 150 207 220 216C290 226 340 196 400 206V300H0Z"
			fill="#0f3d2a"
			opacity="0.75"
		/>

		<!-- Baobab -->
		<g fill="#0b2a1c" stroke="#0b2a1c" stroke-linecap="round">
			<path
				stroke="none"
				d="M196 252C199 228 195 205 192 188C190 178 194 171 202 169H220C228 171 232 178 229 188C226 205 222 228 225 252Z"
			/>
			<g fill="none">
				<path stroke-width="7" d="M203 172C196 158 186 150 170 146" />
				<path stroke-width="4" d="M170 146C163 145 156 141 150 136" />
				<path stroke-width="3" d="M170 146C166 138 166 132 168 126" />
				<path stroke-width="6" d="M211 170C210 156 211 144 214 132" />
				<path stroke-width="3" d="M214 132C210 126 205 122 200 120" />
				<path stroke-width="3" d="M214 132C218 126 222 123 228 121" />
				<path stroke-width="7" d="M219 172C228 158 240 150 256 147" />
				<path stroke-width="4" d="M256 147C263 146 270 142 276 137" />
				<path stroke-width="3" d="M256 147C260 140 260 133 258 127" />
			</g>
			<g stroke="none">
				<ellipse cx="147" cy="134" rx="13" ry="5" />
				<ellipse cx="168" cy="123" rx="10" ry="4.5" />
				<ellipse cx="199" cy="117" rx="11" ry="4.5" />
				<ellipse cx="229" cy="118" rx="11" ry="4.5" />
				<ellipse cx="258" cy="124" rx="10" ry="4.5" />
				<ellipse cx="279" cy="134" rx="13" ry="5" />
			</g>
		</g>

		<!-- Foreground ground -->
		<path d="M0 250C100 240 300 245 400 252V300H0Z" fill="#0b2a1c" />

		<!-- Grass -->
		<g fill="none" stroke="#e3a92b" stroke-width="1.5" stroke-linecap="round" opacity="0.55">
			<path d="M40 262l-3-10M44 262l1-12M48 262l4-9" />
			<path d="M120 258l-2-9M124 258l1-11M128 258l3-8" />
			<path d="M300 262l-3-10M304 262l1-12M308 262l4-9" />
			<path d="M360 266l-2-9M364 266l1-11M368 266l3-8" />
		</g>

		<!-- Mudcloth border along the ground -->
		<g fill="none" stroke="#f7f1e3" stroke-width="1.5" stroke-linecap="round" opacity="0.35">
			<path d="M0 285l10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6 10-6 10 6" />
		</g>
	</svg>
</div>
