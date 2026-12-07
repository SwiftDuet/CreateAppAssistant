<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { MainWindow } from './bridge/MainWindow'

// In a browser, with Scripts/HotRunFrontend.py, there's no application to talk to.
const connected = 'be' in globalThis

// The count lives in Swift: the page shows it whenever it changes, and asks Swift to change it.
const count = ref(0)
let stop: (() => void) | undefined
onMounted(() => {
  if (connected) {
    stop = MainWindow.listen('count', (value) => (count.value = value))
  }
})
onUnmounted(() => stop?.())

function up() {
  if (connected) MainWindow.up()
}

function down() {
  if (connected) MainWindow.down()
}
</script>

<template>
  <main>
    <output class="count">{{ count }}</output>
    <div class="buttons">
      <button type="button" aria-label="Count down" @click="down">▼</button>
      <button type="button" aria-label="Count up" @click="up">▲</button>
    </div>
    <p v-if="connected" class="note">The count lives in Swift, in <code>{{WindowFile}}</code>.</p>
    <p v-else class="note">Run it in the application, with Scripts/Run.py: in a browser, there's no Swift to count.</p>
  </main>
</template>
