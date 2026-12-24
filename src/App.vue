<script setup>
import { computed, ref } from 'vue'
import StickyNav from './components/StickyNav.vue'

import { onMounted } from 'vue'
import { products, categories as groups, load, asset, ready } from './catalog'
const categories = computed(() => [
  'All Products',
  ...groups.value.map((c) => c.name),
])
const failed = ref(false)
const photo = ref(0)
async function refresh() {
  try {
    await load()
    failed.value = false
  } catch {
    failed.value = true
  }
  if (!categories.value.includes(category.value))
    category.value = categories.value[0]
}
onMounted(() => {
  refresh()
  window.addEventListener('focus', refresh)
  setInterval(
    () => {
      if (!document.hidden) refresh()
    },
    45 * 60 * 1000,
  )
})
const category = ref(categories.value[0])
const search = ref('')
const filtered = computed(() =>
  products.value.filter(
    (p) =>
      (category.value === categories.value[0] || p.series === category.value) &&
      [p.model, p.name, p.series, p.brand, p.description, ...p.specs.flat()]
        .join(' ')
        .toLowerCase()
        .includes(search.value.trim().toLowerCase()),
  ),
)
const phone = '+86 153 6238 7678'
const phoneLink = 'tel:' + phone.replaceAll(' ', '')
const dialog = ref(null)
const item = ref(null)
const quote = ref(false)
function openPanel(product = null, contact = false) {
  photo.value = 0
  item.value = product
  quote.value = contact
  dialog.value.showModal()
}
</script>

<template>
  <svg class="icons" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <symbol id="arrow" viewBox="0 0 24 24">
      <path d="M3 12h17m-7-7 7 7-7 7" />
    </symbol>
    <symbol id="doc" viewBox="0 0 24 24">
      <path d="M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h5" />
    </symbol>
    <symbol id="phone" viewBox="0 0 24 24">
      <path
        d="M6 3h3l2 5-3 2a16 16 0 0 0 6 6l2-3 5 2v3a3 3 0 0 1-3 3A17 17 0 0 1 3 6a3 3 0 0 1 3-3Z"
      />
    </symbol>
  </svg>
  <StickyNav @contact="openPanel(null, true)" />
  <main>
    <section id="home" class="hero">
      <div class="wrap">
        <div class="label">Connector supplier in China</div>
        <h1>High-Current<br />Power Connectors</h1>
        <p>
          Source AMASS connectors for drones, robotics and battery systems
          directly from China.
        </p>
        <div class="actions">
          <a class="btn" href="#products"
            >Explore Products <svg><use href="#arrow" /></svg
          ></a>
          <a class="btn outline" href="#datasheets"
            ><svg><use href="#doc" /></svg>Datasheets</a
          >
        </div>
      </div>
    </section>
    <section class="wrap section" id="products">
      <div class="heading">
        <h2>Our Products</h2>
        <label
          ><svg viewBox="0 0 24 24">
            <circle cx="10" cy="10" r="7" />
            <path d="m15 15 6 6" /></svg
          ><input
            type="search"
            v-model="search"
            placeholder="Search by model or keyword"
            aria-label="Search products"
        /></label>
      </div>
      <div class="tabs">
        <button
          v-for="c in categories"
          :key="c"
          :aria-pressed="category === c"
          @click="category = c"
        >
          {{ c }}
        </button>
      </div>
      <div class="grid">
        <button
          class="card"
          v-for="p in filtered"
          :key="p.model"
          @click="openPanel(p)"
        >
          <img :src="asset(p.images[0])" :alt="p.model" />
          <strong
            >{{ p.model }} <svg><use href="#arrow" /></svg></strong
          >{{ p.name }}
        </button>
      </div>
      <p v-if="failed">
        Catalog unavailable.
        <button class="link" @click="refresh">Retry</button>
      </p>
      <p v-else-if="!ready">Loading products…</p>
      <p v-else-if="!filtered.length">
        No matching connectors.
        <button
          class="link"
          @click="
            category = categories[0];
            search = ''
          "
        >
          Clear filters
        </button>
      </p>
    </section>
    <section id="datasheets">
      <div class="wrap section">
        <h2>Datasheets</h2>
        <p>
          View model summaries below. Contact us for manufacturer drawings and
          electrical ratings.
        </p>
        <template v-for="p in products" :key="p.model">
          <a
            v-if="p.pdf"
            class="row"
            :href="asset(p.pdf)"
            target="_blank"
            rel="noopener"
            ><svg><use href="#doc" /></svg>{{ p.model }}<span>Download PDF</span
            ><svg><use href="#arrow" /></svg
          ></a>
          <button v-else class="row" @click="openPanel(p)">
            <svg><use href="#doc" /></svg>{{ p.model }}<span>View details</span
            ><svg><use href="#arrow" /></svg>
          </button>
        </template>
      </div>
    </section>
  </main>
  <footer id="about">
    <div class="wrap section">
      <h2>About Mingxin Electronic Technology Co., Ltd.</h2>
      <p>
        Based in China, we help international buyers source AMASS power
        connectors. Call us with your part numbers, quantities and delivery
        destination for a quote.
      </p>
      <a :href="phoneLink"
        ><svg><use href="#phone" /></svg>{{ phone }}</a
      >
    </div>
  </footer>
  <dialog ref="dialog" @click.self="dialog.close()">
    <article>
      <button class="close" aria-label="Close" @click="dialog.close()">
        ×
      </button>
      <template v-if="quote">
        <h2>Contact Sales</h2>
        <p>
          Call us for a quote{{ item ? ' on ' + item.model : '' }}. Please have
          your quantity and shipping destination ready. Let us know if you need
          a manufacturer datasheet.
        </p>
        <a class="btn" :href="phoneLink"
          ><svg><use href="#phone" /></svg> {{ phone }}</a
        >
      </template>
      <template v-else-if="item">
        <img :src="asset(item.images[photo])" :alt="item.model" />
        <div class="gallery" v-if="item.images.length > 1">
          <button
            v-for="(image, index) in item.images"
            :key="index"
            @click="photo = index"
            :aria-pressed="index === photo"
          >
            <img :src="asset(image)" :alt="'Photo ' + (index + 1)" />
          </button>
        </div>
        <h2>{{ item.model }}</h2>
        <p>{{ item.brand }} {{ item.name }}</p>
        <div class="row">
          Series<span>{{ item.series }}</span>
        </div>
        <p style="white-space: pre-line">{{ item.description }}</p>
        <div
          class="row"
          v-for="([key, value], index) in item.specs"
          :key="index"
        >
          {{ key }}<span>{{ value }}</span>
        </div>
        <a
          v-if="item.pdf"
          class="row link"
          :href="asset(item.pdf)"
          target="_blank"
          rel="noopener"
          >Download datasheet (PDF)</a
        >
        <p>
          Confirm current ratings and dimensions with sales before ordering.
        </p>
        <button class="btn" @click="quote = true">
          Request a Quote <svg><use href="#arrow" /></svg>
        </button>
      </template>
    </article>
  </dialog>
</template>
