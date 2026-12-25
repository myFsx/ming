import { getDocument, GlobalWorkerOptions, OPS } from 'pdfjs-dist'
import worker from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
GlobalWorkerOptions.workerSrc = worker

const fields = {
  额定电流: 'Rated current',
  额定电压: 'Rated voltage',
  耐电压: 'Withstand voltage',
  绝缘电阻: 'Insulation resistance',
  接触电阻: 'Contact resistance',
  防护等级: 'IP rating',
  工作温度: 'Operating temperature',
  使用温度: 'Operating temperature',
  插拔寿命: 'Mating cycles',
  使用寿命: 'Mating cycles',
  盐雾: 'Salt spray test',
  爬电距离: 'Creepage distance',
  插入力: 'Insertion force',
  拔出力: 'Withdrawal force',
  阻燃等级: 'Flammability rating',
}
function lines(items) {
  const rows = []
  for (const t of items.filter((t) => t.str?.trim())) {
    const [, , , , x, y] = t.transform
    let r = rows.find((r) => Math.abs(r.y - y) < 2)
    if (!r) {
      r = { y, cells: [] }
      rows.push(r)
    }
    r.cells.push({ x, s: t.str.normalize('NFKC').trim() })
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) => ({ ...r, cells: r.cells.sort((a, b) => a.x - b.x) }))
}
const join = (c) =>
  c
    .map((t) => t.s)
    .join('')
    .replace(/\s+/g, '')
function extract(rows) {
  const specs = new Map()
  let model = ''
  for (const { cells, y } of rows) {
    const left = join(cells.filter((t) => t.x < 260))
    const candidate = left.replace(/^一、产品型号(ProductModel)?:?/i, '')
    if (!model && /^XT\d+[A-Z0-9().*-]*$/i.test(candidate) && y > 300)
      model = candidate
    for (const { x, s } of cells) {
      if (!Object.hasOwn(fields, s)) continue
      const values = rows
        .filter((r) => Math.abs(r.y - y) < 9)
        .map((r) => join(r.cells.filter((t) => t.x > (x < 200 ? 290 : 400))))
        .filter(Boolean)
      const value = values
        .join(' / ')
        .replace(/(\d+)A(\d+)#/g, '$1 A ($2#)')
        .replace(/(\d)times/g, '$1 cycles')
        .replace(/(\d)(A|V|mm|mΩ|MΩ|kg|°C|h)\b/g, '$1 $2')
        .replaceAll('AMAX', 'A max. ')
        .replaceAll('°Cto', '°C to ')
        .replaceAll('次', ' cycles')
        .replaceAll('信号针:', 'Signal pin: ')
        .replaceAll('△', 'Δ')
      if (
        value &&
        /\d/.test(value) &&
        !/[\u4e00-\u9fff]/.test(value) &&
        value.length < 100
      )
        specs.set(fields[s], value)
    }
    if (left.startsWith('塑壳')) {
      const material = join(cells.filter((t) => t.x > 140 && t.x < 260))
      if (/^PA[0-9A-Z-]*$/.test(material))
        specs.set('Housing material', material)
      const rating = join(cells.filter((t) => t.x > 430))
      if (/^UL94/.test(rating)) specs.set('Flammability rating', rating)
    }
    if (left.startsWith('金属件') && join(cells).includes('镀厚金'))
      specs.set('Contact plating', 'Gold')
  }
  return { model, specs: [...specs] }
}

// Locate the photo under the picture column, excluding the logo and mechanical drawings.
async function photo(page, rows) {
  const header = rows.find((r) =>
    r.cells.some((t) => /^(产品)?图片$/.test(t.s)),
  )
  const split = rows.some((r) =>
    r.cells.some((t) => t.s === '额定电流' && t.x > 250),
  )
  if (!header && !split) return
  const op = await page.getOperatorList()
  const candidates = []
  op.fnArray.forEach((f, i) => {
    if (f !== OPS.paintImageXObject) return
    const m = op.argsArray
      .slice(Math.max(0, i - 6), i)
      .reverse()
      .find((a) => a?.length === 6)
    if (!m) return
    const scale = m[5] > 1000 ? 10 : 1
    const x = (m[4] + m[0] / 2) / scale,
      y = (m[5] + m[3] / 2) / scale
    if (
      split && header
        ? x > 165 && x < 265 && y < header.y && y > header.y - 100
        : split
          ? x < 260 && Math.abs(m[0]) > 100 && m[3] < 0 && m[5] < 320
          : x < 320 && y < header.y && y > header.y - 130 && m[0] > 70
    )
      candidates.push({ id: op.argsArray[i][0], y })
  })
  const target = candidates.sort((a, b) => b.y - a.y)[0]
  if (!target) return
  const objects = target.id.startsWith('g_') ? page.commonObjs : page.objs
  const img = await new Promise((resolve) => objects.get(target.id, resolve))
  if (!img?.width || img.width * img.height > 8000000) return
  const canvas = document.createElement('canvas')
  canvas.width = img.width
  canvas.height = img.height
  const ctx = canvas.getContext('2d')
  if (img.bitmap) ctx.drawImage(img.bitmap, 0, 0)
  else {
    const pixels = ctx.createImageData(img.width, img.height)
    const n = img.data.length / (img.width * img.height)
    if (n !== 3 && n !== 4) return
    for (let i = 0, j = 0; i < pixels.data.length; i += 4, j += n) {
      pixels.data[i] = img.data[j]
      pixels.data[i + 1] = img.data[j + 1]
      pixels.data[i + 2] = img.data[j + 2]
      pixels.data[i + 3] = n === 4 ? img.data[j + 3] : 255
    }
    ctx.putImageData(pixels, 0, 0)
  }
  const blob = await new Promise((resolve) =>
    canvas.toBlob(resolve, 'image/png'),
  )
  if (blob && blob.size <= 5 * 1024 ** 2)
    return new File([blob], 'product.png', { type: blob.type })
}

export async function parseSheet(file) {
  const task = getDocument({
    data: await file.arrayBuffer(),
    maxImageSize: 8000000,
  })
  try {
    const page = await (await task.promise).getPage(1)
    const rows = lines((await page.getTextContent()).items)
    const data = extract(rows)
    data.image = await photo(page, rows).catch(() => null)
    return data
  } finally {
    await task.destroy()
  }
}

export function english(model, brand, info) {
  const specs = new Map(info.specs)
  const gender = /-F(?:[.\d(]|$)/i.test(model)
    ? 'Female '
    : /-M(?:[.\d(]|$)/i.test(model)
      ? 'Male '
      : ''
  const name = gender + 'Power Connector'
  const sentences = [
    'The ' + brand + ' ' + model + ' is a ' + name.toLowerCase() + '.',
  ]
  if (specs.has('Rated current'))
    sentences.push(
      'The specified current rating is ' + specs.get('Rated current') + '.',
    )
  if (specs.has('Operating temperature'))
    sentences.push(
      'Operating temperature: ' + specs.get('Operating temperature') + '.',
    )
  sentences.push('See the datasheet for dimensions and test conditions.')
  if (info.model && info.model !== model)
    specs.set('Datasheet model', info.model)
  return { name, description: sentences.join(' '), specs: [...specs] }
}
