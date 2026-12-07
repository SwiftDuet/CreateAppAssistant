<script lang="ts">
  import { onMount } from 'svelte'
  import { MainWindow } from './bridge/MainWindow'

  // In a browser, with Scripts/HotRunFrontend.py, there's no application to talk to.
  const connected = 'be' in globalThis

  // The count lives in Swift: the page shows it whenever it changes, and asks Swift to change it.
  let count = $state(0)
  onMount(() => (connected ? MainWindow.listen('count', (value) => (count = value)) : undefined))
</script>

<main>
  <output class="count">{count}</output>
  <div class="buttons">
    <button type="button" aria-label="Count down" onclick={() => connected && MainWindow.down()}>▼</button>
    <button type="button" aria-label="Count up" onclick={() => connected && MainWindow.up()}>▲</button>
  </div>
  {#if connected}
    <p class="note">The count lives in Swift, in <code>{{WindowFile}}</code>.</p>
  {:else}
    <p class="note">Run it in the application, with Scripts/Run.py: in a browser, there's no Swift to count.</p>
  {/if}
</main>
