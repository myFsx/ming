# Mingxin Electronic Technology Co., Ltd. 连接器网站

## 本地试用

使用 Node.js 22.12+ 或 24，在项目根目录运行 `npm ci` 和 `npm run dev`。打开终端显示的地址，追加 `/admin` 进入中文运营后台。英文网站在根路径。

未设置两个 Supabase 变量时，开发服务提供“进入本地预览”。商品和附件存在当前浏览器、当前域名及端口的 IndexedDB。换浏览器、换端口或清除站点数据后无法看到这些修改。预览不需要密码，请勿使用真实机密文件。本地预览数据不会自动迁移到云端。

执行 `npm run build` 构建。生产环境若未配置 Supabase，英文站展示原有 5 款商品，/admin 直接进入公开演示。改动只保存在当前浏览器，点击“查看网站”通过 /?preview=catalog 查看演示效果，不影响正式首页。配置后开发和生产都会直接使用对应数据库，请区分测试库与正式库。

## 配置正式后台

1. 新建独立 Supabase 项目。在 SQL Editor 中执行一次 [supabase/setup.sql](supabase/setup.sql)，创建商品、分类、运营白名单、私有 catalog 文件桶及权限规则，并导入 5 款初始商品。脚本面向空项目，重复执行会报错。
2. 在 Authentication 关闭公开注册，使用 Users 创建并确认运营人员的邮箱密码账号。复制该用户的 UUID，在 SQL Editor 执行以下语句（替换占位内容）。

```sql
insert into public.catalog_admins(user_id) values ('运营用户的 UUID');
```

3. 在 Vercel 项目的 Environment Variables 中设置下列两项，并重新部署。若要本机连接云端，将 .env.example 复制成 .env.local 后填写这两项，重启开发服务。
   - VITE_SUPABASE_URL 为 Supabase 项目 URL
   - VITE_SUPABASE_PUBLISHABLE_KEY 为公开的 publishable key。切勿使用 secret 或 service_role 密钥，VITE_ 变量会进入浏览器。
4. 在 /admin 登录，新增测试草稿，使用无痕窗口确认前台不可见。上架后检查商品、参数与 PDF。再下架并验证。普通已登录账号没有运营权限。
5. 移除运营权限时在 SQL Editor 执行 `delete from public.catalog_admins where user_id='运营用户的 UUID';`。

## 日常使用

- 商品分类先创建后关联。排序数字越小越靠前。分类下仍有商品时需先调整归属，再删除分类。
- 商品型号唯一。上传最多 8 张 JPG、PNG 或 WebP（每张最大 5 MB），第一张为主图。PDF 规格书最多一份（10 MB）。上传前自行压缩图片。介绍为纯文本，参数名和参数值建议使用英文。
- 保存草稿仅后台可见。上架至少需要一张主图。编辑已上架商品后保存立即生效。想保留商品但暂停展示，请用下架。删除不可恢复。
- 新上传的文件使用私有存储和一小时签名链接。下架会停止公开签发新链接，已签发的链接可能在到期前仍有效。原始示例图片仍随静态网站公开发布。
- 前台进入页面或切回标签页时读取最新商品。网页通用文案、电话、Logo 和 Banner 仍由代码维护。多人同时编辑同一商品时，后保存的数据覆盖先保存的数据。
