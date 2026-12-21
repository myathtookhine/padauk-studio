<script lang="ts">
	import { getSocialIcon } from '$lib/config/social-icons';

	interface Props {
		icon?: string;
		size?: number;
		weight?: 'thin' | 'light' | 'regular' | 'bold' | 'fill' | 'duotone';
	}

	let { icon = 'globe', size = 18, weight = 'regular' }: Props = $props();

	const resolved = $derived(getSocialIcon(icon));
</script>

<resolved.component {size} {weight} />
