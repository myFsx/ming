<script setup>
import { defineAsyncComponent, computed, ref, onMounted, watch } from 'vue'
import {
  Package,
  Layers,
  ExternalLink,
  LogOut,
  Plus,
  Search,
  Trash2,
  ChevronRight,
  Database,
  PanelLeft,
  FileText,
  ArrowUpRight,
  Box,
  Cloud,
  CheckCircle2,
} from '@lucide/vue'
import {
  db,
  cloud,
  demo,
  load,
  products,
  categories,
  asset,
  save,
  cleanup,
  publishDraft,
} from '../catalog'
import PasswordDialog from './PasswordDialog.vue'
import Editor from './Editor.vue'
import './admin.css'

const passwordChanged = sessionStorage.getItem('passwordChanged') === 'yes'
sessionStorage.removeItem('passwordChanged')
const BatchImport = defineAsyncComponent(() => import('./BatchImport.vue'))
const importing = ref(false)
const reviewing = ref(false)
const ReviewDrafts=defineAsyncComponent(()=>import('./ReviewDrafts.vue'))
const user = ref(''),
  email = ref(''),
  password = ref(''),
  busy = ref(false),
  error = ref(''),
  notice = ref('')
const section = ref('商品管理'),
  term = ref(''),
  status = ref(''),
  category = ref(''),
  page = ref(1)
const editing = ref(null),
  group = ref(null),
  groupDialog = ref(null),
  groupError = ref('')
const labels = { published: '已上架', draft: '草稿', offline: '已下架' }
const cards = computed(() => [
  ['全部商品', products.value.length, Box, 'blue'],
  [
    '已上架',
    products.value.filter((p) => p.status === 'published').length,
    CheckCircle2,
    'green',
  ],
  [
    '草稿',
    products.value.filter((p) => p.status === 'draft').length,
    FileText,
    'amber',
  ],
  [
    '已下架',
    products.value.filter((p) => p.status === 'offline').length,
    Package,
    'gray',
  ],
])
const results = computed(() =>
  products.value.filter(
    (p) =>
      (!status.value || p.status === status.value) &&
      (!category.value || category.value === p.category_id) &&
      [p.name, p.brand, p.model]
        .join(' ')
        .toLowerCase()
        .includes(term.value.trim().toLowerCase()),
  ),
)
const pages = computed(() => Math.max(1, Math.ceil(results.value.length / 10)))
const rows = computed(() =>
  results.value.slice((page.value - 1) * 10, page.value * 10),
)
const checked = ref(new Set())
const publishing = ref('')
function eligible(p) {
  return ['draft', 'offline'].includes(p.status) && p.images.length && p.name && p.brand
}
const available = computed(() => results.value.filter(eligible))
const current = computed(() => rows.value.filter(eligible))
const pageCount = computed(() => current.value.filter(p => checked.value.has(p.id)).length)
function togglePage(event) {
  for (const p of current.value) {
    if (event.target.checked) checked.value.add(p.id)
    else checked.value.delete(p.id)
  }
}
watch([section, term, category, status, products], () => checked.value.clear())
async function publishChecked() {
  const list = available.value.filter(p => checked.value.has(p.id))
  if (!list.length || busy.value) return
  const offline = list.filter(p => p.status === 'offline').length
  if (!confirm('已核对所选 ' + list.length + ' 款商品（含 ' + offline + ' 款已下架商品），确认公开商品、图片和规格书？')) return
  await run(async () => {
    const failed = []
    try {
      for (const [i, p] of list.entries()) {
        publishing.value = '上架中 ' + (i + 1) + ' / ' + list.length
        try {
          await publishDraft(p)
          checked.value.delete(p.id)
        } catch (e) {
          failed.push(p.model + '（' + message(e) + '）')
        }
      }
      await reload()
      const summary = '成功上架 ' + (list.length - failed.length) + ' 款'
      if (failed.length) error.value = summary + '，未能上架：' + failed.join('、')
      else toast(summary)
    } finally {
      publishing.value = ''
    }
  })
}
let timer
function toast(msg) {
  notice.value = msg
  clearTimeout(timer)
  timer = setTimeout(() => (notice.value = ''), 3000)
}
function reset() {
  checked.value.clear()
  term.value = status.value = category.value = ''
  page.value = 1
}
function message(e) {
  return (
    {
      23505: '商品型号或分类名已存在',
      23503: '分类仍在使用，请先移动商品',
      42501: '无操作权限，请联系管理员',
    }[e.code] || e.message
  )
}
async function run(action) {
  if (busy.value) return
  busy.value = true
  error.value = groupError.value = ''
  try {
    await action()
  } catch (e) {
    if (groupDialog.value?.open) groupError.value = message(e)
    else error.value = message(e)
  } finally {
    busy.value = false
  }
}
async function enter(login = false) {
  if (demo) {
    await load(true)
    user.value = '本地运营'
    return
  }
  const api = await db()
  if (login) {
    const { error } = await api.auth.signInWithPassword({
      email: email.value.trim(),
      password: password.value,
    })
    password.value = ''
    if (error) throw Error('登录失败，请检查账号、密码和网络')
  }
  const { data } = await api.auth.getSession()
  if (!data.session) return
  const access = await api.rpc('is_catalog_admin')
  if (access.error) throw access.error
  if (!access.data) {
    await api.auth.signOut()
    throw Error('账号没有运营权限')
  }
  await load(true)
  user.value = data.session.user.email
}
const publicDemo = demo && import.meta.env.PROD
onMounted(() => {
  if (publicDemo) return run(() => enter())
  if (cloud)
    run(async () => {
      const api = await db()
      api.auth.onAuthStateChange((event) => {
        if (event === 'SIGNED_OUT') location.reload()
      })
      await enter()
    })
})
function editGroup(c) {
  group.value = c
    ? { ...c }
    : { id: crypto.randomUUID(), name: '', rank: categories.value.length }
  groupError.value = ''
  groupDialog.value.showModal()
}
async function reload() {
  await load(true)
  page.value = Math.min(page.value, pages.value)
}
function change(table, row, remove = false) {
  if (
    table === 'categories' &&
    !remove &&
    (!row.name.trim() || row.name.toLowerCase() === 'all products')
  ) {
    groupError.value = '请填写有效分类名，All Products 为保留名称'
    return
  }
  if (
    remove &&
    !confirm('确认删除「' + (row.model || row.name) + '」？删除后无法恢复。')
  )
    return
  run(async () => {
    await save(table, row, remove)
    groupDialog.value.close()
    if (remove && table === 'products')
      await cleanup([...row.images, row.pdf]).catch(() =>
        toast('商品已删除，文件清理失败'),
      )
    await reload()
    toast(remove ? '已删除' : '保存成功')
  })
}
function toggle(p) {
  if (p.status !== 'published' && (!p.images.length || !p.name || !p.brand))
    return edit(p)
  change('products', {
    ...p,
    status: p.status === 'published' ? 'offline' : 'published',
  })
}
function edit(p) {
  editing.value = p || {}
  error.value = ''
}
function done(msg) {
  editing.value = null
  reset()
  toast(msg)
  run(reload)
}
</script>
<template>
  <div v-if="!user" class="gate">
    <form class="panel" @submit.prevent="run(() => enter(true))">
      <div class="brand"><img src="/favicon.svg" />Ming<b>xin</b></div>
      <h1>运营管理后台</h1>
      <p v-if="passwordChanged" role="status" style="color:#07805e">密码已修改，请使用新密码登录。</p>
      <template v-if="cloud">
        <label
          >工作邮箱<input
            type="email"
            autocomplete="username"
            v-model="email"
            required
        /></label>
        <label
          >密码<input
            type="password"
            autocomplete="current-password"
            required
            v-model="password"
        /></label>
        <button class="primary" :disabled="busy">登录</button>
      </template>
      <template v-else-if="demo"
        ><p>本地预览仅保存在当前浏览器，不会同步到线上。</p>
        <button class="primary" :disabled="busy">进入本地预览</button></template
      >
      <p v-else>尚未连接 Supabase。请按项目部署说明配置后台。</p>
      <p class="error" v-if="error">{{ error }}</p>
      <a href="/">返回英文网站</a>
    </form>
  </div>
  <div v-else class="shell">
    <aside>
      <div class="brand"><img src="/favicon.svg" />Ming<b>xin</b></div>
      <small>运营管理</small>
      <button
        v-for="[name, icon] in [
          ['商品管理', Package],
          ['分类管理', Layers],
        ]"
        :key="name"
        :class="{ selected: section === name }"
        @click="
          section = name;
          reset()
        "
      >
        <component :is="icon" />{{ name }}
      </button>
      <div class="bottom">
        <span
          ><Database v-if="demo" /><Cloud v-else />{{
            demo ? '本地预览' : '云端数据'
          }}</span
        ><small>{{ demo ? '仅保存在当前浏览器' : user }}</small>
      </div>
    </aside>
    <main>
      <header>
        <PanelLeft />{{ demo ? '演示后台' : '运营后台' }} <ChevronRight /> {{ section }}
        <a :href="publicDemo ? '/?preview=catalog' : '/'" target="_blank" rel="noopener"><ExternalLink />查看网站</a>
        <PasswordDialog v-if="cloud" :email="user" />
        <button
          title="退出"
          @click="
            demo
              ? (user = '')
              : run(async () => {
                  const api = await db()
                  await api.auth.signOut()
                })
          "
        >
          <LogOut />退出
        </button>
      </header>
      <div class="content">
        <p class="error" v-if="error">
          {{ error }} <button @click="run(reload)">重新加载</button>
        </p>
        <div class="spread">
          <div>
            <h1>{{ section }}</h1>
            <p>
              {{
                section === '商品管理'
                  ? '管理英文站的产品信息、技术资料和上架状态。'
                  : '维护前台商品分类及显示顺序。'
              }}
            </p>
          </div>
          <button v-if="section === '商品管理'" class="batch-open" :disabled="busy" @click="importing=true"><FileText/>批量导入规格书</button>
          <button v-if="section==='商品管理'" class="batch-open review" :disabled="busy" @click="reviewing=true">审核草稿</button>
          <button
            class="primary"
            @click="section === '商品管理' ? edit() : editGroup()"
          >
            <Plus />新增{{ section.slice(0, 2) }}
          </button>
        </div>
        <template v-if="section === '商品管理'">
          <div class="stats">
            <div
              v-for="[name, count, icon, color] in cards"
              :key="name"
              class="panel"
            >
              <i :class="color"><component :is="icon" /></i>
              <div>
                {{ name }}<strong>{{ count }}</strong>
              </div>
            </div>
          </div>
          <div class="panel">
            <div class="filters" @input="page = 1" @change="page = 1">
              <div class="search">
                <Search /><input
                  type="search"
                  placeholder="搜索型号、商品名称或品牌"
                  v-model="term"
                />
              </div>
              <select v-model="category" aria-label="分类">
                <option value="">全部分类</option>
                <option v-for="c in categories" :key="c.id" :value="c.id">
                  {{ c.name }}
                </option>
              </select>
              <select v-model="status" aria-label="状态">
                <option value="">全部状态</option>
                <option v-for="(label, k) in labels" :key="k" :value="k">
                  {{ label }}
                </option>
              </select>
              <button @click="reset">重置</button>
            </div>
            <div class="bulk-bar">
              <span>已选 {{ checked.size }} 款</span>
              <button :disabled="busy || !available.length || checked.size === available.length"
                @click="checked = new Set(available.map(p => p.id))">全选筛选结果（{{ available.length }}）</button>
              <button :disabled="busy || !checked.size" @click="checked.clear()">清空选择</button>
              <button class="primary" :disabled="busy || !checked.size" @click="publishChecked">
                {{ publishing || '批量上架' }}
              </button>
            </div>
            <div class="scroll">
              <table>
                <thead>
                  <tr>
                    <th class="pick">
                      <input type="checkbox" aria-label="全选本页可上架商品" title="全选本页可上架商品"
                        :disabled="busy || !current.length" :checked="current.length > 0 && pageCount === current.length"
                        :indeterminate="pageCount > 0 && pageCount < current.length" @change="togglePage" />
                    </th>
                    <th>商品信息</th>
                    <th>分类</th>
                    <th>规格书</th>
                    <th>排序</th>
                    <th>状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  <tr v-for="p in rows" :key="p.id" :class="{ picked: checked.has(p.id) }">
                    <td class="pick">
                      <input type="checkbox" v-model="checked" :value="p.id" :aria-label="'选择 '+p.model"
                        :disabled="busy || !eligible(p)"
                        :title="p.status === 'published' ? '已上架' : eligible(p) ? '选择商品' : '请先补齐主图和基本信息'" />
                    </td>
                    <td>
                      <button class="product" @click="edit(p)">
                        <img
                          v-if="p.images.length"
                          :src="asset(p.images[0])"
                          alt=""
                        /><Package v-else />
                        <div>
                          {{ p.model }}<small>{{ p.name }}</small>
                        </div>
                      </button>
                    </td>
                    <td>{{ p.series }}</td>
                    <td>
                      <a
                        v-if="p.pdf"
                        :href="asset(p.pdf)"
                        target="_blank"
                        rel="noopener"
                        >PDF <ArrowUpRight /></a
                      ><small v-else>未上传</small>
                    </td>
                    <td>{{ p.rank }}</td>
                    <td>
                      <span class="badge" :class="p.status">{{
                        labels[p.status]
                      }}</span>
                    </td>
                    <td>
                      <div class="ops">
                        <button @click="edit(p)">编辑</button
                        ><button :disabled="busy" @click="toggle(p)">
                          {{
                            p.status === 'published' ? '下架' : '上架'
                          }}</button
                        ><button
                          class="trash"
                          title="删除商品"
                          :disabled="busy"
                          @click="change('products', p, true)"
                        >
                          <Trash2 />
                        </button>
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
            <p class="empty" v-if="!rows.length">暂无符合条件的商品</p>
            <div class="pagination">
              共 {{ results.length }} 件商品
              <button :disabled="page <= 1" @click="page--">上一页</button
              >{{ page }} / {{ pages
              }}<button :disabled="page >= pages" @click="page++">
                下一页
              </button>
            </div>
          </div></template
        >
        <div v-else class="panel scroll">
          <table>
            <thead>
              <tr>
                <th>分类名称</th>
                <th>商品数</th>
                <th>排序</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in categories" :key="c.id">
                <td>{{ c.name }}</td>
                <td>
                  {{ products.filter((p) => p.category_id === c.id).length }}
                </td>
                <td>{{ c.rank }}</td>
                <td>
                  <div class="ops">
                    <button @click="editGroup(c)">编辑</button
                    ><button
                      class="trash"
                      @click="change('categories', c, true)"
                    >
                      删除
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </main>
    <dialog ref="groupDialog">
      <form v-if="group" @submit.prevent="change('categories', group)">
        <h2>商品分类</h2>
        <label
          >英文分类名<input
            v-model.trim="group.name"
            required
            pattern=".*\S.*"
            maxlength="60"
        /></label>
        <label
          >排序（数字越小越靠前）<input
            type="number"
            min="0"
            required
            v-model="group.rank"
        /></label>
        <p class="error" v-if="groupError">{{ groupError }}</p>
        <footer>
          <button type="button" @click="groupDialog.close()">取消</button
          ><button class="primary" :disabled="busy">保存</button>
        </footer>
      </form>
    </dialog>
    <ReviewDrafts v-if="reviewing" @close="reviewing=false;reset()" />
    <BatchImport v-if="importing" @close="importing=false" @changed="run(reload)" />
    <Editor
      v-if="editing"
      :product="editing"
      @cancel="editing = null"
      @done="done"
    />
    <div class="notice" role="status" v-if="notice">{{ notice }}</div>
  </div>
</template>
