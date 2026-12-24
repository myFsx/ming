import { createApp } from 'vue'

async function start() {
  if (/^\/admin(\/|$)/.test(location.pathname)) {
    document.documentElement.lang = 'zh-CN'
    document.title = '商品管理 · Mingxin Electronic Technology Co., Ltd.'
    createApp((await import('./admin/Admin.vue')).default).mount('#app')
  } else {
    await import('./style.css')
    createApp((await import('./App.vue')).default).mount('#app')
  }
}
start()
