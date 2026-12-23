<script setup>
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import Icon from './components/Icon.vue'
import ProductCard from './components/ProductCard.vue'
import BrandDescription from './components/BrandDescription.vue'

const topLinks = ['Contacts', 'Articles', 'Reviews', 'About us', 'Delivery and payment', 'Exchange and return']

const categories = [
  {
    name: 'Connectors and terminals',
    children: ['Power connectors', 'Industrial and waterproof connectors', 'Signal and interface connectors'],
  },
  {
    name: 'Cable assemblies and adapters',
    children: [
      'Servo extensions and signal cables',
      'Power cable assemblies',
      'Interconnect adapters',
      'Battery cables and adapters',
    ],
  },
  {
    name: 'Cables and wires',
    children: [
      'Heat-resistant silicone wire',
      'High-temperature Teflon wire',
      'Electronic PVC wire',
      'Halogen-free / PE wire',
      'Flexible / drag chain cable',
    ],
  },
  {
    name: 'Connector accessories',
    children: ['Pins and contacts', 'Connector housings', 'Caps, plugs and dust covers', 'Industrial fasteners (bolts, nuts)'],
  },
  {
    name: 'Insulation and installation materials',
    children: [
      'Heat shrink tubing',
      'Cable sleeving',
      'Electrical & harness tapes',
      'Battery insulation materials',
      'Cable ties & mounts',
    ],
  },
]

const products = [
  {
    id: 1,
    name: 'XT60L-F Power Connector (Yellow)',
    sku: 'ID0000650',
    mpn: 'XT60L-F.G.Y',
    price: 35.76,
    popularity: 5,
    stickers: ['bestseller', 'popular'],
    image: '/images/p1.jpg',
  },
  {
    id: 2,
    name: 'AMASS XT150-M.G.R Male Power Connector, Red',
    sku: 'ID0000829',
    mpn: 'XT150-M.G.R',
    price: 30,
    popularity: 4,
    stickers: ['bestseller', 'popular'],
    image: '/images/p2.jpg',
  },
  {
    id: 3,
    name: 'AMASS AS120-M.G.Y (2+4) Male Power Connector – 1 pc.',
    sku: 'AMS_95',
    mpn: '',
    price: 340,
    popularity: 3,
    stickers: ['bestseller', 'popular'],
    image: '/images/p3.png',
  },
  {
    id: 4,
    name: 'AMASS AM-1015E-M Male Power Connector, Red – 1 pc.',
    sku: 'AMS_112',
    mpn: '',
    price: 15,
    popularity: 2,
    stickers: ['popular'],
    image: '/images/p4.png',
  },
  {
    id: 5,
    name: 'AMASS XT90PB-F.G.Y Connector',
    sku: 'XT90PB-F.G.Y',
    mpn: 'ID0000705',
    price: 65,
    popularity: 1,
    stickers: ['popular'],
    image: '/images/p5.png',
  },
]

const sortOptions = [
  { value: 'default-asc', label: 'Default order (ascending)' },
  { value: 'default-desc', label: 'Default order (descending)' },
  { value: 'name-asc', label: 'Name (A–Z)' },
  { value: 'name-desc', label: 'Name (Z–A)' },
  { value: 'price-asc', label: 'Price (low to high)' },
  { value: 'price-desc', label: 'Price (high to low)' },
  { value: 'sku-asc', label: 'Distributor SKU (ascending)' },
  { value: 'sku-desc', label: 'Distributor SKU (descending)' },
  { value: 'pop-asc', label: 'Popularity (ascending)' },
  { value: 'pop-desc', label: 'Popularity (descending)' },
]

const infoLinks = [
  'Store reviews',
  'Delivery and payment',
  'About us',
  'Exchange and return',
  'Public offer agreement',
  'Privacy policy',
  'Terms of use',
  'Contacts',
  'Sitemap',
]

const search = ref('')
const sort = ref('pop-asc')
const limit = ref(24)
const view = ref('grid')
const page = ref(3)
const catalogOpen = ref(false)
const mobileMenuOpen = ref(false)
const contactOpen = ref(false)
const showTop = ref(false)
const quickProduct = ref(null)
const toast = ref('')
const email = ref('')
const agreed = ref(false)
const subscribed = ref(false)
const openCats = reactive({ 0: false, 1: false, 2: false, 3: false, 4: false })
const cart = reactive({})
const wishlist = reactive({})
const compare = reactive({})

let toastTimer
function notify(message) {
  toast.value = message
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (toast.value = ''), 2200)
}

const cartCount = computed(() => Object.values(cart).reduce((a, b) => a + b, 0))
const cartTotal = computed(() =>
  products.reduce((sum, p) => sum + (cart[p.id] || 0) * p.price, 0),
)
const wishCount = computed(() => Object.values(wishlist).filter(Boolean).length)
const compareCount = computed(() => Object.values(compare).filter(Boolean).length)

const visibleProducts = computed(() => {
  const q = search.value.trim().toLowerCase()
  const list = products.filter(
    (p) => !q || [p.name, p.sku, p.mpn].some((v) => v.toLowerCase().includes(q)),
  )
  const [key, dir] = sort.value.split('-')
  const sign = dir === 'asc' ? 1 : -1
  const sorted = [...list].sort((a, b) => {
    if (key === 'name') return sign * a.name.localeCompare(b.name)
    if (key === 'price') return sign * (a.price - b.price)
    if (key === 'sku') return sign * a.sku.localeCompare(b.sku)
    if (key === 'pop') return sign * (b.popularity - a.popularity)
    return sign * (a.id - b.id)
  })
  return sorted.slice(0, limit.value)
})

function addToCart(product, qty = 1) {
  const amount = Math.max(1, Number(qty) || 1)
  cart[product.id] = (cart[product.id] || 0) + amount
  notify(`Added to cart: ${product.name}`)
}
function toggleWish(product) {
  wishlist[product.id] = !wishlist[product.id]
  notify(wishlist[product.id] ? 'Added to wishlist' : 'Removed from wishlist')
}
function toggleCompare(product) {
  compare[product.id] = !compare[product.id]
  notify(compare[product.id] ? 'Added to compare' : 'Removed from compare')
}
function openQuick(product) {
  quickProduct.value = product
}
function goPage(n) {
  page.value = Math.min(9, Math.max(1, n))
}
function subscribe() {
  if (!email.value) return notify('Please enter your e-mail')
  if (!agreed.value) return notify('Please accept the Terms of use')
  subscribed.value = true
  notify('Thank you for subscribing')
}
function onScroll() {
  showTop.value = window.scrollY > 400
}
function scrollTop() {
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
onMounted(() => window.addEventListener('scroll', onScroll, { passive: true }))
onBeforeUnmount(() => window.removeEventListener('scroll', onScroll))

const pages = [1, 2, 3, 4, 5, 6, 7, 8, 9]
</script>

<template>
  <div class="site">
    <nav class="top-nav">
      <div class="container top-nav-inner">
        <ul class="top-links">
          <li v-for="link in topLinks" :key="link"><a href="#">{{ link }}</a></li>
        </ul>
        <div class="top-account">
          <button type="button" class="lang">English <Icon name="chevron" :size="12" /></button>
          <a href="#">My account</a>
        </div>
      </div>
    </nav>

    <header class="header">
      <div class="container header-inner">
        <button type="button" class="icon-btn mobile-only menu-btn" aria-label="Menu" @click="mobileMenuOpen = !mobileMenuOpen">
          <Icon name="menu" :size="24" />
        </button>
        <a href="#" class="logo"><img src="/images/logo.jpg" alt="MotoRC" width="141" height="86" /></a>
        <button type="button" class="catalog-btn" @click="catalogOpen = !catalogOpen">
          <Icon name="grid" :size="18" />
          <span>Product catalog</span>
        </button>
        <form class="search" @submit.prevent>
          <Icon name="search" :size="20" class="search-icon" />
          <input v-model="search" type="search" placeholder="Find your products here" aria-label="Search products" />
        </form>
        <div class="phones">
          <Icon name="phone" :size="26" class="phone-icon" />
          <div>
            <a href="tel:0800336204">0 (800) 336 204</a>
            <a href="tel:0672204044">(067) 220 40 44</a>
            <a href="#" class="callback">Request a call</a>
          </div>
        </div>
        <button type="button" class="header-cart" aria-label="Cart">
          <span class="cart-icon">
            <Icon name="cart" :size="28" />
            <span class="badge">{{ cartCount }}</span>
          </span>
          <span class="cart-sum">{{ cartTotal.toFixed(2) }} UAH</span>
        </button>
      </div>

      <div v-if="catalogOpen" class="catalog-menu">
        <div class="container catalog-menu-inner">
          <div v-for="cat in categories" :key="cat.name" class="catalog-col">
            <strong>{{ cat.name }}</strong>
            <a v-for="child in cat.children" :key="child" href="#">{{ child }}</a>
          </div>
        </div>
      </div>

      <div v-if="mobileMenuOpen" class="mobile-menu">
        <a v-for="link in topLinks" :key="link" href="#">{{ link }}</a>
        <a href="#">My account</a>
      </div>
    </header>

    <div class="container main-wrap">
      <nav class="breadcrumb" aria-label="Breadcrumb">
        <a href="#" class="crumb-home"><Icon name="home" :size="14" filled /> Home</a>
        <span>/</span>
        <a href="#">Manufacturer</a>
        <span>/</span>
        <span>AMASS</span>
      </nav>

      <section class="page-intro">
        <h1>AMASS (Changzhou Amass Electronics Co., Ltd.) — official distributor in Ukraine</h1>
        <BrandDescription />
      </section>

      <div class="layout">
        <aside class="sidebar">
          <div class="sidebar-title">Categories</div>
          <ul class="cat-list">
            <li v-for="(cat, i) in categories" :key="cat.name">
              <button type="button" class="cat-row" @click="openCats[i] = !openCats[i]">
                <span>{{ cat.name }}</span>
                <Icon name="chevron" :size="14" :class="{ flip: openCats[i] }" />
              </button>
              <ul v-show="openCats[i]" class="cat-children">
                <li v-for="child in cat.children" :key="child"><a href="#">{{ child }}</a></li>
              </ul>
            </li>
          </ul>
        </aside>

        <main class="content">
          <div class="toolbar">
            <select v-model="sort" aria-label="Sort by">
              <option v-for="o in sortOptions" :key="o.value" :value="o.value">{{ o.label }}</option>
            </select>
            <select v-model.number="limit" aria-label="Products per page" class="limit">
              <option v-for="n in [24, 25, 50, 75, 100]" :key="n" :value="n">{{ n }}</option>
            </select>
            <div class="view-switch">
              <button type="button" aria-label="List view" :class="{ active: view === 'list' }" @click="view = 'list'">
                <Icon name="list" :size="18" />
              </button>
              <button type="button" aria-label="Grid view" :class="{ active: view === 'grid' }" @click="view = 'grid'">
                <Icon name="grid" :size="18" />
              </button>
            </div>
          </div>

          <div class="products" :class="'view-' + view">
            <ProductCard
              v-for="p in visibleProducts"
              :key="p.id"
              :product="p"
              :wished="!!wishlist[p.id]"
              :compared="!!compare[p.id]"
              @add="addToCart"
              @wish="toggleWish"
              @compare="toggleCompare"
              @quick="openQuick"
            />
            <p v-if="!visibleProducts.length" class="empty">No products found.</p>
          </div>

          <div class="load-more">
            <button type="button" class="btn-dark" @click="notify('All products on this page are already shown')">Show more</button>
          </div>

          <nav class="pagination" aria-label="Pagination">
            <button type="button" @click="goPage(1)">|&lt;</button>
            <button type="button" @click="goPage(page - 1)">&lt;</button>
            <button
              v-for="n in pages"
              :key="n"
              type="button"
              :class="{ active: n === page }"
              @click="goPage(n)"
            >{{ n }}</button>
            <button type="button" @click="goPage(page + 1)">&gt;</button>
            <button type="button" @click="goPage(9)">&gt;|</button>
          </nav>

          <div class="bottom-desc">
            <img src="/images/amass-brand.png" alt="AMASS" width="90" height="80" />
            <BrandDescription />
          </div>
        </main>
      </div>
    </div>

    <footer class="footer">
      <div class="container footer-inner">
        <div class="footer-col footer-news">
          <h3>Subscribe to our news:</h3>
          <form class="subscribe" @submit.prevent="subscribe">
            <input v-model="email" type="email" placeholder="Enter your e-mail" aria-label="E-mail" />
            <button type="submit" class="btn-dark">Subscribe</button>
          </form>
          <label class="agree">
            <input v-model="agreed" type="checkbox" />
            <span>I have read the <a href="#">Terms of use</a> and agree to the terms</span>
          </label>
          <h3>Our address:</h3>
          <p>Office No. 1, 4 Heroiv Ukrainy St., Poltava, Poltava region, 36040, Ukraine</p>
          <h3>Call us:</h3>
          <p class="footer-phone"><Icon name="phone" :size="13" /> 0 (800) 336 204</p>
          <p class="footer-phone"><Icon name="phone" :size="13" /> (067) 220 40 44</p>
          <a href="#" class="link-blue">Call me back</a>
        </div>
        <div class="footer-col">
          <h3>Working hours</h3>
          <p>Mon–Sun: 8:00 to 19:00</p>
          <a href="mailto:info@motorc.com.ua" class="link-blue">info@motorc.com.ua</a>
          <div class="payments">
            <span class="pay visa">VISA</span>
            <span class="pay liqpay">LiqPay</span>
            <span class="pay mc"><i></i><i></i></span>
          </div>
        </div>
        <div class="footer-col">
          <h3>Information</h3>
          <a v-for="link in infoLinks" :key="link" href="#" class="info-link">{{ link }}</a>
        </div>
      </div>
      <div class="container copyright">MotoRC © 2026</div>
    </footer>

    <aside class="fixed-bar">
      <button type="button" aria-label="Cart"><Icon name="cart" :size="24" /><span class="mini">{{ cartCount }}</span></button>
      <button type="button" aria-label="Compare"><Icon name="compare" :size="22" /><span class="mini">{{ compareCount }}</span></button>
      <button type="button" aria-label="Wishlist"><Icon name="heart" :size="22" /><span class="mini">{{ wishCount }}</span></button>
      <button type="button" aria-label="Account"><Icon name="user" :size="22" /></button>
    </aside>

    <button v-show="showTop" type="button" class="to-top" aria-label="Back to top" @click="scrollTop">
      <Icon name="up" :size="22" />
    </button>
    <div class="contact-float">
      <div v-if="contactOpen" class="contact-pop">
        <a href="tel:0800336204"><Icon name="phone" :size="16" /> 0 (800) 336 204</a>
        <a href="tel:0672204044"><Icon name="phone" :size="16" /> (067) 220 40 44</a>
        <a href="mailto:info@motorc.com.ua"><Icon name="mail" :size="16" /> info@motorc.com.ua</a>
      </div>
      <button type="button" class="contact-btn" aria-label="Contact" @click="contactOpen = !contactOpen">
        <Icon name="mail" :size="28" />
      </button>
    </div>

    <div v-if="quickProduct" class="modal-backdrop" @click.self="quickProduct = null">
      <div class="modal" role="dialog" aria-modal="true">
        <button type="button" class="modal-close" aria-label="Close" @click="quickProduct = null"><Icon name="close" :size="20" /></button>
        <img :src="quickProduct.image" :alt="quickProduct.name" />
        <div>
          <h3>{{ quickProduct.name }}</h3>
          <p class="stock"><Icon name="check" :size="10" /> In stock</p>
          <p class="sku">Distributor SKU: {{ quickProduct.sku }}</p>
          <p v-if="quickProduct.mpn" class="sku">Manufacturer SKU: {{ quickProduct.mpn }}</p>
          <p class="price">{{ quickProduct.price.toFixed(2) }} UAH</p>
          <button type="button" class="btn-primary" @click="addToCart(quickProduct); quickProduct = null">Add to cart</button>
        </div>
      </div>
    </div>

    <transition name="fade">
      <div v-if="toast" class="toast" role="status">{{ toast }}</div>
    </transition>
  </div>
</template>
