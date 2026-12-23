<script setup>
import { ref } from 'vue'
import Icon from './Icon.vue'

defineProps({
  product: { type: Object, required: true },
  wished: { type: Boolean, default: false },
  compared: { type: Boolean, default: false },
})
const emit = defineEmits(['add', 'wish', 'compare', 'quick'])
const qty = ref(1)

function changeQty(delta) {
  qty.value = Math.max(1, qty.value + delta)
}
</script>

<template>
  <article class="product-card">
    <div class="product-media">
      <div class="stickers">
        <span v-for="s in product.stickers" :key="s" class="sticker" :class="'sticker-' + s">
          {{ s === 'bestseller' ? 'Bestseller' : 'Popular' }}
        </span>
      </div>
      <div class="product-actions">
        <button type="button" aria-label="Quick view" title="Quick view" @click="emit('quick', product)">
          <Icon name="eye" :size="16" />
        </button>
        <button
          type="button"
          aria-label="Wishlist"
          title="Add to wishlist"
          :class="{ on: wished }"
          @click="emit('wish', product)"
        >
          <Icon name="heart" :size="16" :filled="wished" />
        </button>
        <button
          type="button"
          aria-label="Compare"
          title="Compare"
          :class="{ on: compared }"
          @click="emit('compare', product)"
        >
          <Icon name="compare" :size="16" />
        </button>
      </div>
      <a href="#" class="product-image" @click.prevent="emit('quick', product)">
        <img :src="product.image" :alt="product.name" width="228" height="228" />
      </a>
      <div class="qty">
        <button type="button" aria-label="Decrease quantity" @click="changeQty(-1)">−</button>
        <input v-model.number="qty" type="number" min="1" aria-label="Quantity" />
        <button type="button" aria-label="Increase quantity" @click="changeQty(1)">+</button>
      </div>
    </div>
    <div class="product-body">
      <a href="#" class="product-title" @click.prevent="emit('quick', product)">{{ product.name }}</a>
      <span class="stock"><Icon name="check" :size="10" /> In stock</span>
      <p class="sku">Distributor SKU: {{ product.sku }}</p>
      <p v-if="product.mpn" class="sku">Manufacturer SKU: {{ product.mpn }}</p>
      <div class="price-row">
        <span class="price">{{ product.price.toFixed(2) }} UAH</span>
        <button type="button" class="cart-btn" aria-label="Add to cart" @click="emit('add', product, qty)">
          <Icon name="cart" :size="20" />
          <span class="cart-label">Add to cart</span>
        </button>
      </div>
    </div>
  </article>
</template>
