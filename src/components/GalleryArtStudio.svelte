<script lang="ts">
  import type { Locale } from "../i18n/translations";
  import ArtStudio from "../features/art-studio/components/ArtStudio.svelte";
  import { createGalleryDataSource } from "../features/art-studio/galleryAdapter";

  interface Props {
    locale?: Locale;
    yearlyUrl: string;
  }

  let { locale = "zh-TW", yearlyUrl }: Props = $props();
  const dataSource = createGalleryDataSource();
</script>

<ArtStudio {locale} {dataSource} yearlyBackUrl={yearlyUrl} />
