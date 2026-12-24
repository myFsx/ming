<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'

const emit = defineEmits(['contact'])
const tabs = [
  ['home', 'Home'],
  ['products', 'Products'],
  ['datasheets', 'Datasheets'],
  ['about', 'About Us'],
]
const menu = ref(false)
const active = ref('home')
const header = ref(null)

const navigation = ref(null)
const indicator = ref({})
let settleTimer
let observer

function positionLine() {
  const link = navigation.value.querySelector('[aria-current]')
  if (!link?.offsetWidth) return
  indicator.value = {
    transform: 'translateX(' + link.offsetLeft + 'px)',
    width: link.offsetWidth + 'px',
  }
}
watch(active, positionLine, { flush: 'post' })

function waitForScrollEnd() {
  clearTimeout(settleTimer)
  settleTimer = setTimeout(() => {
    settleTimer = undefined
    updateActive()
  }, 160)
}

function selectTab(event, id) {
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  menu.value = false
  active.value = id
  waitForScrollEnd()
}

function updateActive() {
  if (settleTimer !== undefined) {
    waitForScrollEnd()
    return
  }
  const top = header.value.offsetHeight + 1
  const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 1
  if (atEnd && window.scrollY > 0) {
    // Both short sections can share the same final scroll position.
    active.value = location.hash === '#datasheets' &&
      document.getElementById('datasheets').getBoundingClientRect().top >= top - 2
      ? 'datasheets' : 'about'
    return
  }
  active.value = tabs.findLast(([id]) =>
    document.getElementById(id).getBoundingClientRect().top <= top
  )?.[0] ?? 'home'
}

function contact() {
  menu.value = false
  emit('contact')
}

const events = ['scroll', 'resize', 'hashchange']
onMounted(() => {
  observer = new ResizeObserver(positionLine)
  observer.observe(navigation.value)
  updateActive()
  events.forEach(event => window.addEventListener(event, updateActive, { passive: true }))
})
onUnmounted(() => {
  clearTimeout(settleTimer)
  observer.disconnect()
  events.forEach(event => window.removeEventListener(event, updateActive))
})
</script>

<template>
  <header ref="header" @keydown.esc="menu = false">
    <div class="wrap bar">
      <a class="brand" href="#home" @click="selectTab($event, 'home')"><img src="/favicon.svg" alt="">Ming<span>Link</span></a>
      <nav ref="navigation" id="navigation" aria-label="Main" :class="{ expanded: menu }" @click="menu = false">
        <a v-for="[id, label] in tabs" :key="id" :href="'#' + id"
           @click="selectTab($event, id)"
           :aria-current="active === id ? 'location' : undefined">{{ label }}</a>
        <span class="indicator" aria-hidden="true" :style="indicator"></span>
        <button @click="contact">Contact Us</button>
      </nav>
      <button class="btn" @click="contact">Get a Quote <svg><use href="#arrow"/></svg></button>
      <button class="toggle" aria-label="Toggle navigation" aria-controls="navigation"
              :aria-expanded="menu" @click="menu = !menu">☰</button>
    </div>
  </header>
</template>

<style scoped>
header {
  position: sticky;
  top: 0;
  z-index: 10;
  background: white;
  box-shadow: 0 1px 6px #101e3514;
}
nav a[aria-current] {
  color: var(--blue);
}
@media (min-width: 971px) {
  nav { position: relative; }
  .indicator {
    position: absolute;
    left: 0;
    bottom: -9px;
    height: 3px;
    background: var(--blue);
    pointer-events: none;
  }
}
@media (min-width: 971px) and (prefers-reduced-motion: no-preference) {
  .indicator { transition: transform .32s ease, width .32s ease; }
}
@media (max-width: 970px) {
  .indicator { display: none; }
  nav a[aria-current] { text-decoration: underline 3px; text-underline-offset: 9px; }
}
</style>
