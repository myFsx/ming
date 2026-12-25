import { createExtractorFromData } from 'node-unrar-js/esm/index.esm.js'
import wasm from 'node-unrar-js/esm/js/unrar.wasm?url'

self.onmessage = async ({ data: file }) => {
  try {
    const extractor = await createExtractorFromData({
      data: await file.arrayBuffer(),
      wasmBinary: await (await fetch(wasm)).arrayBuffer(),
    })
    const names = new Set()
    let total = 0,
      count = 0
    for (const h of extractor.getFileList().fileHeaders) {
      if (++count > 5000 || (total += h.unpSize) > 150 * 1024 ** 2)
        throw Error('RAR 解压内容超过 150 MB 或条目过多，请拆分')
      if (
        !/\.pdf$/i.test(h.name) ||
        h.flags.directory ||
        /(^|[\\/])(__MACOSX[\\/]|\._)/.test(h.name)
      )
        continue
      if (h.flags.encrypted) throw Error('请先移除 RAR 密码')
      if (names.has(h.name)) throw Error('压缩包中存在同路径同名文件')
      names.add(h.name)
    }
    const files = []
    for (const { fileHeader, extraction } of extractor.extract({
      files: (h) => names.has(h.name),
    }).files) {
      if (extraction)
        files.push(
          new File([extraction], fileHeader.name, { type: 'application/pdf' }),
        )
    }
    self.postMessage({ files })
  } catch (e) {
    self.postMessage({
      error: e.message || '无法读取 RAR，请检查是否为加密或分卷文件',
    })
  }
}
