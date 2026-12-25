import { ZipReader, BlobReader, BlobWriter } from '@zip.js/zip.js'

const MB = 1024 ** 2
export function modelFrom(name) {
  return name
    .split(/[\\/]/)
    .pop()
    .normalize('NFKC')
    .replace(/\.pdf$/i, '')
    .replace(/[‐‑–—]/g, '-')
    .replace(/[\s_-]*(镀金|规格书|产品规格|datasheet).*/i, '')
    .trim()
}

function decodeText(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
  } catch {
    return new TextDecoder('gb18030').decode(bytes)
  }
}

function unpackRAR(file) {
  if (file.size > 100 * MB) throw Error('单个 RAR 不能超过 100 MB')
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./rar.worker.js', import.meta.url), {
      type: 'module',
    })
    const timer = setTimeout(
      () => finish({ error: '解压超时，请分批导入' }),
      60000,
    )
    function finish({ files, error }) {
      clearTimeout(timer)
      worker.terminate()
      if (error) reject(Error(error))
      else resolve(files)
    }
    worker.onmessage = (e) => finish(e.data)
    worker.onerror = () => finish({ error: 'RAR 读取失败' })
    worker.postMessage(file)
  })
}

export async function readFiles(files, readers) {
  const list = []
  let total = 0
  function add(name, size, read, encrypted = false) {
    if (list.length >= 500) throw Error('每批最多 500 份规格书，请拆分导入')
    const issue = encrypted
      ? '不支持加密文件'
      : !size || size > 10 * MB
        ? '空文件或超过 10 MB'
        : ''
    if (!issue) total += size
    if (total > 400 * MB) throw Error('解压后 PDF 总量超过 400 MB，请分批导入')
    list.push({
      name,
      model: modelFrom(name),
      size,
      read,
      issue,
      selected: !issue,
      error: '',
      done: false,
    })
  }
  for (const file of files) {
    if (/\.pdf$/i.test(file.name)) add(file.name, file.size, () => file)
    else if (/\.rar$/i.test(file.name)) {
      for (const pdf of await unpackRAR(file))
        add(pdf.name, pdf.size, () => pdf)
    } else if (/\.zip$/i.test(file.name)) {
      if (file.size > 400 * MB) throw Error('ZIP 不能超过 400 MB')
      const reader = new ZipReader(new BlobReader(file), {
        decodeText,
        useWebWorkers: false,
        useCompressionStream: true,
      })
      readers.push(reader)
      let count = 0
      for await (const entry of reader.getEntriesGenerator()) {
        if (++count > 5000) throw Error('压缩包条目过多，请拆分')
        const name = entry.filename
        if (
          entry.directory ||
          !/\.pdf$/i.test(name) ||
          /(^|[\\/])(__MACOSX[\\/]|\._)/.test(name)
        )
          continue
        add(
          name,
          entry.uncompressedSize,
          () =>
            entry.getData(new BlobWriter('application/pdf'), {
              checkSignature: true,
              onprogress(bytes) {
                if (bytes > 10 * MB) throw Error('文件超过 10 MB')
              },
            }),
          entry.encrypted,
        )
      }
    }
  }
  if (!list.length) throw Error('未找到 PDF，请选择 ZIP、RAR 或 PDF 文件')
  return list
}

export async function getPDF(row) {
  const blob = await row.read()
  if (blob.size !== row.size || (await blob.slice(0, 5).text()) !== '%PDF-')
    throw Error('PDF 格式或大小异常')
  return new File([blob], 'datasheet.pdf', { type: 'application/pdf' })
}
