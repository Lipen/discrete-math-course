<script>
  import RichText from "./RichText.svelte";

  let { cells } = $props();
</script>

<section class="card">
  <h2>Почему кодировка работает</h2>
  <div class="theory-grid" id="theory">
    {#each cells as cell}
      <div>
        <h3>{cell.title}</h3>
        <RichText text={cell.text} />
      </div>
    {/each}
  </div>
</section>
