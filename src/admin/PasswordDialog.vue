<script setup>
import { ref } from 'vue'
import { Eye, EyeOff, KeyRound } from '@lucide/vue'
import { db } from '../catalog'

const props = defineProps({ email: { type: String, required: true } })
const dialog = ref(null)
const busy = ref(false)
const error = ref('')
const changed = ref(false)
const values = ref([])
const visible = ref([])
const labels = ['当前密码', '新密码', '确认新密码']

function clearFields() {
  values.value = ['', '', '']
  visible.value = [false, false, false]
}

function open() {
  clearFields()
  error.value = ''
  dialog.value.showModal()
}

async function submit() {
  if (busy.value) return
  const [current, password, confirm] = values.value
  if (!changed.value) {
    if (password.length < 8) return error.value = '新密码至少需要 8 个字符'
    if (password !== confirm) return error.value = '两次输入的新密码不一致'
    if (password === current) return error.value = '新密码不能与当前密码相同'
  }
  busy.value = true
  error.value = ''
  try {
    const { auth } = await db()
    if (!changed.value) {
      // Verify even when the project has not enabled mandatory current_password.
      const login = await auth.signInWithPassword({ email: props.email, password: current })
      if (login.error) {
        error.value = login.error.code === 'invalid_credentials'
          ? '当前密码不正确' : '验证失败，请检查网络或稍后再试'
        return
      }
      const result = await auth.updateUser({ password, current_password: current })
      if (result.error) {
        error.value = result.error.code === 'weak_password'
          ? '密码强度不足，请增加长度并组合字母、数字和符号'
          : '修改失败：' + result.error.message
        return
      }
      changed.value = true
      clearFields()
    }
    sessionStorage.setItem('passwordChanged', 'yes')
    const logout = await auth.signOut({ scope: 'local' })
    if (logout.error) throw logout.error
    // Admin.vue reloads on SIGNED_OUT.
  } catch {
    if (changed.value) sessionStorage.removeItem('passwordChanged')
    error.value = changed.value ? '密码已修改，退出失败，请重试退出。' : '请求失败，请检查网络后再试。'
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <button type="button" @click="open"><KeyRound />修改密码</button>
  <dialog ref="dialog" aria-labelledby="password-title" @close="clearFields"
          @cancel="(event) => { if (busy || changed) event.preventDefault() }">
    <form @submit.prevent="submit">
      <h2 id="password-title">修改密码</h2>
      <template v-if="!changed">
        <p>新密码至少 8 个字符。修改成功后，请重新登录。</p>
        <input hidden readonly autocomplete="username" :value="email" />
        <div v-for="(label, i) in labels" :key="label" class="field">
          <label :for="'pw-'+i">{{ label }}</label>
          <input :id="'pw-'+i" :type="visible[i] ? 'text' : 'password'"
                 :autocomplete="i ? 'new-password' : 'current-password'"
                 required :disabled="busy" v-model="values[i]" />
          <button type="button" :aria-label="(visible[i] ? '隐藏' : '显示') + label"
                  @click="visible[i] = !visible[i]">
            <EyeOff v-if="visible[i]" /><Eye v-else />
          </button>
        </div>
      </template>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <footer>
        <button v-if="!changed" type="button" :disabled="busy" @click="dialog.close()">取消</button>
        <button class="primary" :disabled="busy">{{ busy ? '处理中…' : changed ? '重新退出' : '确认修改' }}</button>
      </footer>
    </form>
  </dialog>
</template>

<style scoped>
.field { position: relative; margin-top: 16px }
label { margin: 0 0 7px }
input { width: 100%; padding-right: 44px }
.field button { position: absolute; right: 0; bottom: 0; height: 39px; padding: 0 12px; border: 0 }
</style>
