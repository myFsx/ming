<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import {
  X,
  Plus,
  ImagePlus,
  FileUp,
  ChevronLeft,
  ChevronRight,
} from '@lucide/vue'
import { categories, asset, upload, cleanup, save } from '../catalog'
const props = defineProps(['product'])
const emit = defineEmits(['cancel', 'done'])
const dialog = ref(null),
  error = ref(''),
  busy = ref(false),
  preview = ref(false)
const data = ref({
  id: crypto.randomUUID(),
  model: '',
  brand: 'AMASS',
  name: '',
  rank: 0,
  category_id: categories.value[0]?.id || '',
  specs: [],
  description: '',
  images: [],
  pdf: '',
  status: 'draft',
  ...JSON.parse(JSON.stringify(props.product)),
})
const files = new Map()
const initial = JSON.stringify(data.value)
onMounted(() => dialog.value.showModal())
onUnmounted(() => files.forEach((_, url) => URL.revokeObjectURL(url)))
function cancel() {
  if (
    !busy.value &&
    (JSON.stringify(data.value) === initial || confirm('放弃未保存的修改？'))
  )
    emit('cancel')
}
function src(path) {
  return files.has(path) ? path : asset(path)
}
function move(i, step) {
  const list = data.value.images
  list.splice(i + step, 0, list.splice(i, 1)[0])
}
async function pick(e, pdf = false) {
  const selected = Array.from(e.target.files)
  e.target.value = ''
  error.value = ''
  if (!pdf && selected.length + data.value.images.length > 8) {
    error.value = '最多上传 8 张图片'
    return
  }
  for (const file of selected) {
    const max = pdf ? 10 : 5
    if (!file.size || file.size > max * 1024 ** 2) {
      error.value = '文件为空或超过 ' + max + ' MB'
      return
    }
    if (pdf) {
      if (
        file.type !== 'application/pdf' ||
        (await file.slice(0, 5).text()) !== '%PDF-'
      ) {
        error.value = '请选择有效的 PDF 文件'
        return
      }
    } else {
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        error.value = '仅支持 JPG、PNG、WebP'
        return
      }
      try {
        ;(await createImageBitmap(file)).close()
      } catch {
        error.value = '图片无法读取'
        return
      }
    }
    const url = URL.createObjectURL(file)
    files.set(url, file)
    if (pdf) data.value.pdf = url
    else data.value.images.push(url)
  }
}
async function submit(e) {
  if (busy.value) return
  error.value = ''
  const row = JSON.parse(JSON.stringify(data.value))
  row.status = e.submitter.value
  if (!row.model || !row.name || !row.brand || !row.category_id) {
    error.value = '请填写基本信息并选择分类'
    return
  }
  if (row.specs.some((pair) => pair.some((v) => !v.trim()))) {
    error.value = '参数名和参数值都需要填写'
    return
  }
  if (row.status === 'published' && !row.images.length) {
    error.value = '请至少上传一张商品主图'
    return
  }
  busy.value = true
  const uploaded = []
  async function store(path) {
    if (!files.has(path)) return path
    const key = await upload(files.get(path))
    uploaded.push(key)
    return key
  }
  try {
    for (let i = 0; i < row.images.length; i++)
      row.images[i] = await store(row.images[i])
    row.pdf = await store(row.pdf)
    await save('products', row)
  } catch (err) {
    await cleanup(uploaded).catch(() => {})
    error.value = err.code === '23505' ? '该商品型号已存在' : err.message
    busy.value = false
    return
  }
  const previous = [...(props.product.images || []), props.product.pdf]
  const unused = previous.filter(
    (p) => !row.images.includes(p) && p !== row.pdf,
  )
  let msg = row.status === 'published' ? '商品已上架' : '已保存'
  try {
    await cleanup(unused)
  } catch {
    msg += '，旧文件未清理'
  }
  emit('done', msg)
}
</script>
<template>
  <dialog class="drawer" ref="dialog" @cancel.prevent="cancel">
    <form @submit.prevent="submit">
      <div class="spread">
        <h2>
          {{ preview ? '商品预览' : product.id ? '编辑商品' : '新增商品' }}
        </h2>
        <button type="button" aria-label="关闭" @click="cancel"><X /></button>
      </div>
      <div v-if="preview" class="preview">
        <img v-if="data.images.length" :src="src(data.images[0])" />
        <h2>{{ data.model }}</h2>
        <p>{{ data.brand }} {{ data.name }}</p>
        <p>{{ data.description }}</p>
        <div class="spread" v-for="([k, v], i) in data.specs" :key="i">
          {{ k }}<b>{{ v }}</b>
        </div>
        <a v-if="data.pdf" :href="src(data.pdf)" target="_blank" rel="noopener"
          >Download datasheet (PDF)</a
        >
      </div>
      <fieldset v-show="!preview" :disabled="busy">
        <h3>基本信息</h3>
        <div class="pair">
          <label
            >商品型号 *<input
              required
              v-model.trim="data.model"
              maxlength="80"
              placeholder="XT60L-F.G.Y"
          /></label>
          <label
            >品牌 *<input required v-model.trim="data.brand" maxlength="80"
          /></label>
        </div>
        <label
          >英文商品名称 *<input
            required
            v-model.trim="data.name"
            maxlength="160"
            placeholder="Female Power Connector"
        /></label>
        <div class="pair">
          <label
            >商品分类 *<select required v-model="data.category_id">
              <option value="" disabled>请先创建分类</option>
              <option v-for="c in categories" :key="c.id" :value="c.id">
                {{ c.name }}
              </option>
            </select></label
          >
          <label
            >排序（小值优先）<input
              type="number"
              min="0"
              required
              v-model="data.rank"
          /></label>
        </div>
        <label
          >英文产品介绍<textarea
            rows="3"
            v-model="data.description"
            placeholder="Product description"
          ></textarea>
        </label>
        <h3>商品图片</h3>
        <small>首张为主图，可调整顺序。最多 8 张，每张 ≤ 5 MB。</small>
        <div class="photos">
          <div v-for="(path, i) in data.images" :key="path">
            <img :src="src(path)" />
            <div class="ops">
              <button
                type="button"
                :disabled="i === 0"
                @click="move(i, -1)"
                title="左移"
              >
                <ChevronLeft /></button
              ><button
                type="button"
                title="移除图片"
                @click="data.images.splice(i, 1)"
              >
                <X /></button
              ><button
                type="button"
                :disabled="i === data.images.length - 1"
                title="右移"
                @click="move(i, 1)"
              >
                <ChevronRight />
              </button>
            </div>
          </div>
          <label v-if="data.images.length < 8" class="upload"
            ><ImagePlus />上传图片<input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              @change="pick($event)"
          /></label>
        </div>
        <h3>规格参数</h3>
        <div class="params" v-for="(pair, i) in data.specs" :key="i">
          <input
            required
            placeholder="参数名（英文）"
            v-model.trim="pair[0]"
          /><input
            required
            placeholder="参数值"
            v-model.trim="pair[1]"
          /><button type="button" @click="data.specs.splice(i, 1)">
            <X />
          </button>
        </div>
        <button type="button" @click="data.specs.push(['', ''])">
          <Plus />添加参数
        </button>
        <h3>技术资料</h3>
        <div v-if="data.pdf" class="spread">
          <a :href="src(data.pdf)" target="_blank" rel="noopener">{{
            files.get(data.pdf)?.name || 'Datasheet.pdf'
          }}</a
          ><button type="button" @click="data.pdf = ''">移除</button>
        </div>
        <label v-else class="upload"
          ><FileUp />上传 PDF 规格书（≤ 10 MB）<input
            type="file"
            accept="application/pdf"
            @change="pick($event, true)"
        /></label>
      </fieldset>
      <footer>
        <p v-if="error" class="error">{{ error }}</p>
        <button type="button" :disabled="busy" @click="preview = !preview">
          {{ preview ? '返回编辑' : '预览' }}
        </button>
        <template v-if="!preview"
          ><button
            v-if="data.status !== 'published'"
            :disabled="busy"
            :value="data.status"
          >
            {{ data.status === 'draft' ? '保存草稿' : '保存并保持下架' }}
          </button>
          <button class="primary" value="published" :disabled="busy">
            {{
              busy
                ? '保存中…'
                : data.status === 'published'
                  ? '保存修改'
                  : '确认上架'
            }}
          </button></template
        >
      </footer>
    </form>
  </dialog>
</template>
