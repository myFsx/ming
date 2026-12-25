<script setup>
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { FileUp, X } from '@lucide/vue'
import { products, categories, importSheet } from '../catalog'
import { readFiles, getPDF } from './sheets'

const emit = defineEmits(['close', 'changed'])
const dialog = ref(null),
  rows = ref([]),
  busy = ref(false),
  message = ref(''),
  progress = ref('')
const create = ref(true),
  category = ref(''),
  brand = ref('AMASS')
const readers = []
const urls = []
let english

function release() {
  urls.splice(0).forEach((url) => URL.revokeObjectURL(url))
  readers.splice(0).forEach((r) => r.close().catch(() => {}))
}
onMounted(() => dialog.value.showModal())
onUnmounted(release)
const normalize = (s) => s.trim().toUpperCase()
const entries = computed(() => {
  const catalog = new Map(products.value.map((p) => [normalize(p.model), p]))
  const counts = new Map()
  for (const r of rows.value) {
    const key = normalize(r.model)
    if (r.selected && !r.issue) counts.set(key, (counts.get(key) || 0) + 1)
  }
  return rows.value.map((row) => {
    const key = normalize(row.model)
    const product = catalog.get(key)
    const reason =
      row.issue ||
      (!key || key.length > 80
        ? '请修正型号'
        : row.selected && counts.get(key) > 1
          ? '型号重复，请只勾选一份'
          : product?.pdf
            ? '已有规格书，跳过'
            : !product && !create.value
              ? '未匹配商品'
              : !product && (!category.value || !brand.value.trim())
                ? '请选择分类并填写品牌'
                : '')
    return { row, product, reason }
  })
})
const pending = computed(() =>
  entries.value.filter((e) => e.row.selected && !e.row.done && !e.reason),
)
const drafts = computed(() => pending.value.filter((e) => !e.product).length)
const live = computed(
  () => pending.value.filter((e) => e.product?.status === 'published').length,
)
const completed = computed(() => rows.value.filter((r) => r.done).length)
async function select(event) {
  const files = Array.from(event.target.files)
  event.target.value = ''
  if (!files.length) return
  release()
  busy.value = true
  rows.value = []
  message.value = ''
  progress.value = '读取文件目录…'
  try {
    const list = await readFiles(files, readers)
    const parser = await import('./parseSheet')
    english = parser.english
    for (const [i, row] of list.entries()) {
      if (row.issue) continue
      if (/图纸|后盖/.test(row.name.split(/[\\/]/).pop())) {
        row.issue = '配件图纸，跳过'
        row.selected = false
        continue
      }
      progress.value = '解析规格书 ' + (i + 1) + ' / ' + list.length
      try {
        row.info = await parser.parseSheet(await getPDF(row))
        if (row.info.image) {
          row.preview = URL.createObjectURL(row.info.image)
          urls.push(row.preview)
        }
        if (
          row.info.model &&
          !row.info.model.includes('*') &&
          !/^XT/i.test(row.model)
        )
          row.model = row.info.model
        if (
          !row.info.image ||
          !row.info.model ||
          !row.info.specs.length ||
          (row.info.model &&
            !row.info.model.startsWith(row.model + '.') &&
            row.info.model !== row.model)
        ) {
          row.selected = false
          row.warning = '请核对型号、图片和参数，确认后勾选'
        }
      } catch (err) {
        row.issue = '解析失败：' + err.message
        row.selected = false
      }
    }
    rows.value = list
    const match = categories.value.find(
      (c) => c.name.toUpperCase() === 'XT SERIES',
    )
    if (match && list.every((r) => r.issue || /^XT/i.test(r.model)))
      category.value = match.id
  } catch (err) {
    message.value = '读取失败：' + err.message
    release()
  } finally {
    busy.value = false
    progress.value = ''
  }
}
async function submit() {
  const list = pending.value.slice()
  if (!list.length || busy.value) return
  if (
    !confirm(
      '本次导入 ' +
        list.length +
        ' 份，其中 ' +
        live.value +
        ' 份将立即在已上架商品中公开，新增 ' +
        drafts.value +
        ' 条草稿。确认继续？',
    )
  )
    return
  busy.value = true
  message.value = ''
  let success = 0
  for (const [i, { row, product }] of list.entries()) {
    progress.value = '正在导入 ' + (i + 1) + ' / ' + list.length
    row.error = ''
    try {
      const draft = {
        id: crypto.randomUUID(),
        model: row.model.trim(),
        category_id: category.value,
        brand: brand.value.trim(),
        ...english(row.model.trim(), brand.value.trim(), row.info),
        images: [],

        rank: products.value.length + i,
        status: 'draft',
      }
      await importSheet(product, draft, await getPDF(row), row.info.image)
      row.done = true
      success++
    } catch (err) {
      row.error = err.code === '23505' ? '型号已存在，请重新加载' : err.message
    }
  }
  if (success) emit('changed')
  message.value =
    '本次成功 ' +
    success +
    ' 份，失败 ' +
    (list.length - success) +
    ' 份。' +
    (list.length > success ? '请检查标红行，可重试。' : '')
  progress.value = ''
  busy.value = false
}
</script>
<template>
  <dialog
    ref="dialog"
    @cancel.prevent="!busy && emit('close')"
    aria-labelledby="batch-title"
  >
    <div class="spread">
      <h2 id="batch-title">批量导入规格书</h2>
      <button :disabled="busy" aria-label="关闭" @click="emit('close')">
        <X />
      </button>
    </div>
    <p>
      按文件名和内页核对型号，例如 XT60-F镀金规格书.pdf →
      XT60-F。请核对颜色、镀层和型号后缀。已有规格书不会被覆盖。
    </p>
    <label class="upload"
      ><FileUp />选择 ZIP、RAR 或多份 PDF（单份 PDF ≤ 10 MB）
      <input
        type="file"
        multiple
        accept=".zip,.rar,.pdf"
        :disabled="busy"
        @change="select"
    /></label>
    <template v-if="rows.length">
      <label class="check"
        ><input
          type="checkbox"
          v-model="create"
          :disabled="busy"
        />为未匹配的型号新建商品草稿</label
      >
      <div v-if="create" class="options">
        <select v-model="category" :disabled="busy" aria-label="草稿分类">
          <option disabled value="">选择草稿分类</option>
          <option v-for="c in categories" :key="c.id" :value="c.id">
            {{ c.name }}
          </option>
        </select>
        <input
          v-model="brand"
          maxlength="80"
          aria-label="草稿品牌"
          placeholder="品牌"
          :disabled="busy"
        />
        <small
          >自动生成英文详情。导入后请在「审核草稿」核对参数和主图，再批量上架。</small
        >
      </div>
      <p>
        共 {{ rows.length }} 份 · 待导入 {{ pending.length }} 份（含
        {{ drafts }} 条新草稿） · 已完成 {{ completed }} 份
      </p>
      <div class="scroll">
        <table>
          <thead>
            <tr>
              <th>
                <input
                  type="checkbox"
                  aria-label="全选"
                  :disabled="busy"
                  :checked="
                    rows.every(
                      (r) => r.done || r.issue || r.warning || r.selected,
                    )
                  "
                  @change="
                    rows.forEach((r) => {
                      if (!r.done && !r.issue && !r.warning)
                        r.selected = $event.target.checked
                    })
                  "
                />
              </th>
              <th>文件名</th>
              <th>商品型号（可修改）</th>
              <th>导入结果</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="({ row, product, reason }, i) in entries" :key="i">
              <td>
                <input
                  type="checkbox"
                  v-model="row.selected"
                  :aria-label="row.name"
                  :disabled="busy || row.done || !!row.issue"
                />
              </td>
              <td>
                <img
                  v-if="row.preview"
                  :src="row.preview"
                  alt="商品主图"
                  width="72"
                />
                {{ row.name }}
                <details v-if="row.info">
                  <summary>
                    {{ row.info.specs.length }} 项参数 ·
                    {{ row.preview ? '已提图' : '需补图' }}
                  </summary>
                  <p>{{ english(row.model, brand, row.info).description }}</p>
                  <small v-for="[k, v] in row.info.specs" :key="k"
                    >{{ k }} · {{ v }}</small
                  >
                </details>
              </td>
              <td>
                <input
                  v-model="row.model"
                  list="models"
                  :disabled="busy || row.done || !!row.issue"
                  aria-label="商品型号"
                  @input="row.error = ''"
                />
                <small v-if="row.info"
                  >内页：{{ row.info.model || '未识别' }}</small
                >
                <small class="warn">{{ row.warning }}</small>
              </td>
              <td
                :class="{
                  warn: row.error || (!row.done && reason && row.selected),
                }"
              >
                {{
                  row.done
                    ? '已导入'
                    : row.error ||
                      row.issue ||
                      (!row.selected
                        ? '已取消'
                        : reason ||
                          (!product
                            ? '新建草稿'
                            : product.status === 'published'
                              ? '关联并公开'
                              : '关联商品'))
                }}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <datalist id="models">
        <option v-for="p in products" :key="p.id" :value="p.model" />
      </datalist>
    </template>
    <p role="status">{{ progress || message }}</p>
    <footer>
      <button :disabled="busy" @click="emit('close')">关闭</button
      ><button
        class="primary"
        :disabled="busy || !pending.length"
        @click="submit"
      >
        确认导入 ({{ pending.length }})
      </button>
    </footer>
  </dialog>
</template>
<style scoped>
dialog {
  width: min(960px, 96vw);
  padding: 24px;
}
.upload {
  margin: 18px 0;
}
.check,
.options {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
input[type='checkbox'] {
  height: 16px;
  width: 16px;
  accent-color: var(--blue);
}
.scroll {
  max-height: 42vh;
  margin-top: 12px;
}
th {
  position: sticky;
  top: 0;
  z-index: 1;
}
td,
th {
  padding: 9px;
}
td {
  white-space: normal;
  overflow-wrap: anywhere;
  min-width: 140px;
}
td:first-child {
  min-width: 36px;
  width: 36px;
}
td:nth-child(2) {
  width: 34%;
}
summary {
  cursor: pointer;
  color: var(--blue);
  margin: 6px 0;
}
td img {
  display: block;
}
.warn {
  color: #b54023;
}
</style>
