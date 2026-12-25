import { ref } from 'vue'
import { get, update, set, del } from 'idb-keyval'
import seed from './seed.json'

const url = import.meta.env.VITE_SUPABASE_URL
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY
const previewPage =
  /^\/admin(\/|$)/.test(location.pathname) ||
  new URLSearchParams(location.search).get('preview') === 'catalog'
export const demo = !url && !key && (import.meta.env.DEV || previewPage)
export const cloud = !!(url && key)
export const categories = ref([]),
  products = ref([]),
  ready = ref(false)
const links = ref({})
const storageKey = 'minglink-v1'
let client
export async function db() {
  if (!cloud) throw Error('请先配置 Supabase')
  if (!client) {
    const { createClient } = await import('@supabase/supabase-js')
    client = createClient(url, key)
  }
  return client
}
function check({ data, error }) {
  if (error) throw error
  return data
}
export function asset(path) {
  return path?.startsWith('/images/') ? path : links.value[path]
}
const byRank = (a, b) => a.rank - b.rank || a.id.localeCompare(b.id)
export async function load(admin = false) {
  let data = seed
  if (cloud) {
    const api = await db()
    let query = api.from('products').select('*')
    if (!admin) query = query.eq('status', 'published')
    const [c, p] = await Promise.all([
      api.from('categories').select('*'),
      query,
    ])
    data = { categories: check(c), products: check(p) }
  } else if (demo) data = (await get(storageKey)) || seed
  else if (url || key) throw Error('Incomplete Supabase configuration')
  const rows = data.products.filter((p) => admin || p.status === 'published')
  const files = [
    ...new Set(
      rows
        .flatMap((p) => [...p.images, p.pdf])
        .filter((f) => f && !f.startsWith('/images/')),
    ),
  ]
  const next = {}
  if (cloud && files.length) {
    const media = (await db()).storage.from('catalog')
    const results = check(await media.createSignedUrls(files, 3600))
    results.forEach(({ signedUrl, path }) => {
      if (signedUrl) next[path] = signedUrl
    })
  } else if (demo) {
    for (const path of files) {
      const blob = await get(path)
      if (blob) next[path] = links.value[path] || URL.createObjectURL(blob)
    }
    for (const path in links.value)
      if (!next[path]) URL.revokeObjectURL(links.value[path])
  }
  links.value = next
  categories.value = [...data.categories].sort(byRank)
  products.value = rows.sort(byRank).map((p) => ({
    ...p,
    series: data.categories.find((c) => c.id === p.category_id)?.name,
  }))
  ready.value = true
}
export async function save(table, record, remove = false) {
  const row = JSON.parse(JSON.stringify(record))
  delete row.series
  if (demo) {
    await update(storageKey, (data = structuredClone(seed)) => {
      const others = data[table].filter((r) => r.id !== row.id)
      if (
        remove &&
        table === 'categories' &&
        data.products.some((p) => p.category_id === row.id)
      )
        throw Error('请先移动此分类下的商品')
      if (!remove) {
        const field = table === 'products' ? 'model' : 'name'
        if (
          others.some(
            (r) => r[field].toLowerCase() === row[field].toLowerCase(),
          )
        )
          throw Error('型号或分类名称重复')
        if (
          table === 'products' &&
          !data.categories.some((c) => c.id === row.category_id)
        )
          throw Error('请选择有效分类')
        others.push(row)
      }
      data[table] = others
      return data
    })
  } else {
    const query = (await db()).from(table)
    check(
      await (remove ? query.delete().eq('id', row.id) : query.upsert(row))
        .select('id')
        .single(),
    )
  }
}
export async function upload(file) {
  const path = crypto.randomUUID() + '.' + file.type.split('/')[1]
  if (demo) await set(path, file)
  else check(await (await db()).storage.from('catalog').upload(path, file))
  return path
}
export async function cleanup(paths) {
  const files = paths.filter((path) => path && !path.startsWith('/images/'))
  if (!files.length) return
  if (demo) await Promise.all(files.map((path) => del(path)))
  else check(await (await db()).storage.from('catalog').remove(files))
}

// Only attach a missing datasheet. Never overwrite concurrent product edits.
export async function importSheet(product, draft, file, image) {
  let path
  const uploaded = []
  try {
    path = await upload(file)
    uploaded.push(path)
    if (!product && image) {
      const photo = await upload(image)
      uploaded.push(photo)
      draft.images = [photo]
    }
  } catch (e) {
    await cleanup(uploaded).catch(() => {})
    throw e
  }
  const conflict = '商品已变更或已有规格书，请刷新后检查'
  try {
    if (demo) {
      if (!product) return await save('products', { ...draft, pdf: path })
      await update(storageKey, (data = structuredClone(seed)) => {
        const row = data.products.find((p) => p.id === product.id)
        if (
          !row ||
          row.pdf ||
          row.model !== product.model ||
          row.status !== product.status
        )
          throw Error(conflict)
        row.pdf = path
        return data
      })
    } else {
      const table = (await db()).from('products')
      const query = product
        ? table
            .update({ pdf: path })
            .eq('id', product.id)
            .eq('model', product.model)
            .eq('status', product.status)
            .eq('pdf', '')
        : table.insert({ ...draft, pdf: path })
      if (!check(await query.select('id').maybeSingle())) throw Error(conflict)
    }
  } catch (error) {
    // Leave ambiguous network failures for reconciliation, in case the write committed.
    if (demo || error.code || error.message === conflict)
      await cleanup(uploaded).catch(() => {})
    throw error
  }
}

// Change only the publication state, provided the reviewed fields still match.
export async function publishDraft(p) {
  const changed = Error('商品已变更，请重新审核')
  if (!['draft', 'offline'].includes(p.status) || !p.images.length) throw changed
  const fields = [
    'model',
    'category_id',
    'name',
    'brand',
    'description',
    'pdf',
    'images',
    'specs',
    'status',
  ]
  if (demo) {
    await update(storageKey, (data) => {
      const row = data.products.find((r) => r.id === p.id)
      if (
        !row ||
        fields.some((k) => JSON.stringify(row[k]) !== JSON.stringify(p[k]))
      )
        throw changed
      row.status = 'published'
      return data
    })
  } else {
    let query = (await db())
      .from('products')
      .update({ status: 'published' })
      .eq('id', p.id)
    for (const k of fields) {
      const value =
        k === 'specs'
          ? JSON.stringify(p[k])
          : k === 'images'
            ? '{' + p.images.join(',') + '}'
            : p[k]
      query = query.eq(k, value)
    }
    if (!check(await query.select('id').maybeSingle())) throw changed
  }
}
