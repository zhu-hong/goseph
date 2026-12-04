# 超限文本自动转 txt 发送 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 文本消息序列化超过 480 字节时，自动转成 txt 走现有文件上传管线发送，避免触发后端 WS 512 字节限制导致的断连。

**Architecture:** 把"是否超限"和"txt 文件名生成"抽成纯函数模块 `frontend/src/utils/msgLimit.ts`（可单测、无副作用），`App.tsx` 的 `sendMessage` 统一入口接入：超限文本构造 `File` 后复用现有 `uploadSingleFile`（hash→checkFile 秒传→上传→`genFileMsg` 广播），file 消息零改动。

**Tech Stack:** Vite 5.0.12 + React 18 + TypeScript（strict, moduleResolution: bundler）；新增 devDeps：vitest 3.2.4、typescript 5.3.3。

**Spec:** `docs/superpowers/specs/2026-12-04-text-overflow-txt-fallback-design.md`

## Global Constraints

- 仅改前端；后端 `SetReadLimit(512)` 不动。
- 阈值 480 字节（512 留 32 余量），**严格大于** 480 才转 txt；480 整字节直发。
- 只对 `type === 'text'` 的消息触发；file 消息一律直发。
- txt 文件：`new File([text], name + '.txt', { type: 'text/plain' })`；`name` = 文本前 15 个字符，`\r`/`\n` 替换为空格，首尾空白修剪，全空白兜底 `message`。
- 转 txt 走 `uploadSingleFile`（文本最坏 464 字符 < `CHUNK_SIZE` 24MB，必不走分片）。
- 不改 ChatInput、不改消息结构、不动后端。

## Review Focus

1. 中文长文本边界：141 个中文字触发转 txt，140 个直发，连接不能断 → Task 1 测试 8。
2. ASCII 长文本边界：423 个字符触发转 txt，422 个（恰 480 字节）直发 → Task 1 测试 7。
3. 全是换行/空白的文本：文件名兜底 `message.txt`，不能生成空白文件名 → Task 1 测试 4。
4. emoji 密集文本（4 字节/字符）：转 txt 且文件名恰为 15 个 emoji，`tip` 不会再次超限 → Task 1 测试 5。
5. 拖拽产生的 file 消息即使 `tip` 超长也不误伤（不转、直发） → Task 1 测试 9。

---

### Task 1: 纯逻辑模块 msgLimit（阈值判定 + txt 文件名）

**Files:**
- Create: `frontend/src/utils/msgLimit.ts`
- Create: `frontend/src/utils/msgLimit.test.ts`
- Modify: `frontend/package.json`（新增 test 脚本与 devDeps，用 pnpm 安装）

**Interfaces:**
- Produces（Task 2 消费）:
  - `export const MAX_WS_MESSAGE_BYTES: number = 480`
  - `export const isTextOverLimit(msg: Message): boolean` — `msg.type !== 'text'` 返回 `false`；否则 `new TextEncoder().encode(JSON.stringify(msg)).length > 480`
  - `export const genTxtName(text: string): string` — `[...text.replace(/[\r\n]/g, ' ')].slice(0, 15).join('').trim() || 'message'`（按 Unicode 码点截断，避免 emoji 代理对被 `slice` 切坏）

- [ ] **Step 1: 安装测试依赖并加 test 脚本**

在 `frontend/` 下运行（精确版本与项目现有精确锁定风格一致）：

```bash
pnpm add -D -E vitest@3.2.4 typescript@5.3.3
```

然后给 `frontend/package.json` 的 `scripts` 增加 `"test": "vitest run"`。预期：`pnpm-lock.yaml` 与 `package.json` 更新。

- [ ] **Step 2: 写失败测试** `frontend/src/utils/msgLimit.test.ts`

完整内容如下（测试即规格，勿改期望值）：

```ts
import { describe, expect, it } from 'vitest'
import type { Message } from '@/types'
import { MAX_WS_MESSAGE_BYTES, genTxtName, isTextOverLimit } from './msgLimit'

const textMsg = (value: string): Message => ({
  id: '123456',
  sender: '123456',
  type: 'text',
  value,
})

const byteLen = (msg: Message): number => new TextEncoder().encode(JSON.stringify(msg)).length

describe('genTxtName', () => {
  it('取文本前 15 个字符', () => {
    expect(genTxtName('abcdefghijklmnopqrstuvwxyz')).toBe('abcdefghijklmno')
  })

  it('中文同样取前 15 个字', () => {
    expect(genTxtName('一二三四五六七八九十一二三四五六')).toBe('一二三四五六七八九十一二三四五')
  })

  it('换行和回车替换为空格，首尾空白修剪', () => {
    expect(genTxtName('第一行\n第二行\r第三行')).toBe('第一行 第二行 第三行')
    expect(genTxtName('  你好  ')).toBe('你好')
  })

  it('全空白文本兜底为 message', () => {
    expect(genTxtName('\n\r  ')).toBe('message')
  })

  it('emoji 密集文本取前 15 个 emoji', () => {
    expect(genTxtName('😀'.repeat(20))).toBe('😀'.repeat(15))
  })
})

describe('isTextOverLimit', () => {
  it('空文本不超限', () => {
    const msg = textMsg('')
    expect(byteLen(msg)).toBe(58)
    expect(isTextOverLimit(msg)).toBe(false)
  })

  it('ASCII 边界：422 个字符（480 字节）直发，423 个（481 字节）转 txt', () => {
    expect(MAX_WS_MESSAGE_BYTES).toBe(480)

    const under = textMsg('a'.repeat(422))
    expect(byteLen(under)).toBe(480)
    expect(isTextOverLimit(under)).toBe(false)

    const over = textMsg('a'.repeat(423))
    expect(byteLen(over)).toBe(481)
    expect(isTextOverLimit(over)).toBe(true)
  })

  it('中文边界：140 个字直发，141 个字转 txt', () => {
    const under = textMsg('汉'.repeat(140))
    expect(byteLen(under)).toBe(478)
    expect(isTextOverLimit(under)).toBe(false)

    const over = textMsg('汉'.repeat(141))
    expect(byteLen(over)).toBe(481)
    expect(isTextOverLimit(over)).toBe(true)
  })

  it('file 消息即使 tip 超长也不触发', () => {
    const msg: Message = {
      id: '123456',
      sender: '123456',
      type: 'file',
      value: 'x',
      fileType: 'text/plain',
      tip: 't'.repeat(5000),
    }
    expect(isTextOverLimit(msg)).toBe(false)
  })
})
```

- [ ] **Step 3: 运行测试确认失败**

Run: `cd frontend && pnpm test`
Expected: FAIL——`Cannot find module './msgLimit'`。

- [ ] **Step 4: 实现 `frontend/src/utils/msgLimit.ts`**

模块只含三个导出（见 Interfaces）；`Message` 用 `import type { Message } from '@/types'`；`TextEncoder` 提升到模块级单例。无其他导出、无副作用。

- [ ] **Step 5: 运行测试确认通过**

Run: `cd frontend && pnpm test`
Expected: 9 个用例全部 PASS。

- [ ] **Step 6: 提交**

```bash
git add frontend/src/utils/msgLimit.ts frontend/src/utils/msgLimit.test.ts frontend/package.json frontend/pnpm-lock.yaml
git commit -m "feat: 超限判定与 txt 文件名纯逻辑模块"
```

---

### Task 2: App.tsx sendMessage 接入转 txt 分支

**Files:**
- Modify: `frontend/src/App.tsx`（import 区与 `sendMessage`，当前位于 96-100 行）

**Interfaces:**
- Consumes: Task 1 的 `isTextOverLimit(msg: Message): boolean`、`genTxtName(text: string): string`；本文件已存在的 `uploadSingleFile(file: File, id: string)`（同组件函数声明，提升后可调用）、`genId()`、`wsState`、`ws`。

- [ ] **Step 1: 建立类型检查基线**

Run: `cd frontend && pnpm exec tsc -p tsconfig.json`
Expected: 无新增报错。若出现与本次改动无关的历史报错，记录之，并确保后续验证中不新增指向 `msgLimit`/`App.tsx sendMessage` 的错误。

- [ ] **Step 2: 修改 `App.tsx`**

在现有 `@/utils` 导入块（第 9 行附近）追加一行：

```ts
import { genTxtName, isTextOverLimit } from '@/utils/msgLimit'
```

将 `sendMessage` 改为：

```ts
  function sendMessage(message: Message) {
    if(wsState !== WebSocketState.Open) return

    if(isTextOverLimit(message)) {
      uploadSingleFile(
        new File([message.value], `${genTxtName(message.value)}.txt`, { type: 'text/plain' }),
        genId(),
      )
      return
    }

    ws!.send(JSON.stringify(message))
  }
```

说明：`uploadSingleFile` 在同组件内以函数声明定义（位于下方），声明提升使其可在 `sendMessage` 中调用；file 消息由 `uploadSingleFile` 内部 `sendMessage(genFileMsg(...))` 发出，`isTextOverLimit` 对 file 类型恒为 false，不会二次触发。

- [ ] **Step 3: 类型检查与单测回归**

Run: `cd frontend && pnpm exec tsc -p tsconfig.json && pnpm test`
Expected: tsc 无新增报错；9 个用例全部 PASS。

- [ ] **Step 4: 提交**

```bash
git add frontend/src/App.tsx
git commit -m "feat: 超限文本自动转 txt 走文件通道发送"
```
