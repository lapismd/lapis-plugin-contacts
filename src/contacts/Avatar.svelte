<script module lang="ts">
  const palette = [
    "#e2dfef",
    "#d8e8e5",
    "#f2e0cf",
    "#dbe6f2",
    "#eddee4",
    "#e2e8d6",
  ];
  export function avatarColor(name: string) {
    return palette[
      [...name].reduce((sum, char) => sum + char.codePointAt(0)!, 0) %
        palette.length
    ];
  }
</script>

<script lang="ts">
  import { Avatar } from "@lapismd/design-core/shadcn/avatar";
  import { displayPhoto } from "./person";
  import type { Contact } from "./model";
  let { contact, large = false }: { contact: Contact; large?: boolean } =
    $props();
</script>

<span class="avatar" class:large>
  <Avatar
    src={displayPhoto(contact.photos)}
    name={contact.name}
    shape="rounded"
    size={large ? "xl" : "sm"}
    background={contact.avatarBackground ?? avatarColor(contact.name)}
    decorative
  />
</span>
