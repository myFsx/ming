<script setup>
import { computed, ref, onMounted } from 'vue'
import { asset, products, load, publishDraft } from '../catalog'
import Editor from './Editor.vue'
const emit = defineEmits(['close'])
const dialog = ref(null),
  editing = ref(null),
  busy = ref(false),
  notice = ref(''),
  approved = ref(new Set())
const drafts = computed(() =>
  products.value.filter((p) => p.status === 'draft'),
)
const selected = computed(() =>
  drafts.value.filter((p) => approved.value.has(JSON.stringify(p)) && ready(p)),
)
function ready(p) {
  return p.images.length && p.specs.length && p.description.trim() && p.pdf
}
onMounted(() => dialog.value.showModal())
async function refresh() {
  editing.value = null
  busy.value = true
  try {
    await load(true)
  } catch {
    notice.value = '刷新失败，请重新加载后台'
  } finally {
    busy.value = false
  }
}
async function publish() {
  const list = selected.value.slice()
  if (
    !list.length ||
    !confirm('确认公开这 ' + list.length + ' 款已审核商品及其图片、PDF？')
  )
    return
  busy.value = true
  const failures = []
  let count = 0
  for (const p of list) {
    notice.value = '正在上架 ' + p.model
    try {
      await publishDraft(p)
      approved.value.delete(JSON.stringify(p))
      count++
    } catch {
      failures.push(p.model)
    }
  }
  notice.value =
    '已上架 ' +
    count +
    ' 款。' +
    (failures.length ? '请重新核对或重试：' + failures.join('、') : '')
  await refresh()
}
</script>
<template>
  <dialog
    ref="dialog"
    aria-label="审核草稿"
    @cancel.prevent="!busy && !editing && emit('close')"
  >
    <div class="spread">
      <h2>审核草稿 · {{ drafts.length }}</h2>
      <button :disabled="busy" @click="emit('close')">关闭</button>
    </div>
    <p>
      逐一对照 PDF
      核对型号、图片和技术参数，再勾选审核通过。缺少图片、参数、简介或 PDF
      的商品请先编辑。
    </p>
    <div class="reviews">
      <article v-for="p in drafts" :key="p.id">
        <div class="spread">
          <b>{{ p.model }}</b
          ><a v-if="p.pdf" :href="asset(p.pdf)" target="_blank" rel="noopener"
            >核对 PDF ↗</a
          ><button :disabled="busy" @click="editing = p">编辑</button>
        </div>
        <img v-if="p.images.length" :src="asset(p.images[0])" alt="商品图" />
        <h3>{{ p.brand }} · {{ p.name }}</h3>
        <p>{{ p.description }}</p>
        <div class="specs">
          <span v-for="([k, v], i) in p.specs" :key="i">{{ k }} · {{ v }}</span>
        </div>
        <label
          ><input
            type="checkbox"
            :value="JSON.stringify(p)"
            v-model="approved"
            :disabled="busy || !ready(p)"
          />{{ ready(p) ? '已核对，审核通过' : '资料不完整' }}</label
        >
      </article>
      <p v-if="!drafts.length">当前没有待审核草稿。</p>
    </div>
    <footer>
      <p role="status">{{ notice }}</p>
      <button
        class="primary"
        :disabled="busy || !selected.length"
        @click="publish"
      >
        批量上架 ({{ selected.length }})
      </button>
    </footer>
    <Editor
      v-if="editing"
      :product="editing"
      @cancel="editing = null"
      @done="refresh"
    />
  </dialog>
</template>
<style scoped>
dialog[aria-label] {
  width: min(940px, 96vw);
  padding: 22px;
}
.reviews {
  max-height: 62vh;
  overflow: auto;
  background: #f4f7fc;
  margin-top: 16px;
  padding: 12px;
}
article {
  background: white;
  padding: 18px;
  margin-bottom: 12px;
  border-radius: 10px;
  overflow-wrap: anywhere;
}
img {
  float: left;
  width: 140px;
  height: 140px;
  object-fit: contain;
  margin-right: 22px;
}
h3 {
  margin: 14px 0 6px;
}
.specs {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(195px, 1fr));
  gap: 8px;
  font-size: 13px;
  margin: 14px 0;
}
label {
  clear: both;
  display: flex;
  align-items: center;
  margin: 0;
  color: var(--blue);
}
input {
  height: 17px;
  width: 17px;
}
</style>
