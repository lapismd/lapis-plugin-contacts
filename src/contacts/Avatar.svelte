<script lang="ts">
  let { name, large = false }: { name: string; large?: boolean } = $props();
  const initials = $derived(
    name
      .trim()
      .split(/\s+/)
      .filter((_, i, a) => i === 0 || i === a.length - 1)
      .map((part) => part.charAt(0))
      .join("")
      .toUpperCase(),
  );
  const tone = $derived(
    [...name].reduce((sum, char) => sum + char.codePointAt(0)!, 0) % 6,
  );
</script>

<span class="avatar" class:large data-tone={tone} aria-hidden="true"
  >{initials}</span
>
