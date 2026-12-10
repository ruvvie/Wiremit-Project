<script>
	import './layout.css';
	import favicon from '#lib/assets/favicon.svg';

	let { children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<link rel="preconnect" href="https://fonts.googleapis.com" />
	<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin="anonymous" />
	<link
		rel="stylesheet"
		href="https://fonts.googleapis.com/css2?family=Rethink+Sans:ital,wght@0,500..700;1,500..700&family=Playfair+Display:ital,wght@1,500;1,600&family=Outfit:wght@400;500;600&display=swap"
	/>
</svelte:head>

{@render children()}
