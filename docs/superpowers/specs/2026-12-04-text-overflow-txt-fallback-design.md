# 超限文本消息自动转 txt 发送（2026-12-04）

## 意图与背景

后端 WebSocket（gorilla/websocket）在 `api/ws_client.go` 中 `SetReadLimit(512)`，入站单帧超过 512 **字节** 时服务端主动断开连接。前端 `ChatInput` 的 `maxLength={464}` 限制的是字符数：一个中文 UTF-8 占 3 字节，约 140 个中文 + JSON 外壳（约 58 字节）即超限断连。文件消息的 `tip`（原始文件名）过长同样会超限。

用户拍板：超限文本**自动转成 txt 走文件通道发送**，只改前端，不动后端。

## 目标 / 非目标 / 反目标

- 目标：任何长度的合法文本输入都不会触发 WS 断连；接收方拿到的是普通 file 消息，可点击下载。
- 非目标：不改后端 512 限制；不提高文本直发上限；不改变消息协议结构。
- 反目标：不能因为转 txt 而产生新的超限消息（如过长的 `tip`）；不能让本地消息列表出现发送方与接收方不一致的展示。

## 约束

- 仅改动前端；后端需用户另行确认才动。
- 文本输入上限 464 字符（`maxLength`），最坏约 1.4KB UTF-8，远小于 `CHUNK_SIZE`(24MB)，必走 `uploadSingleFile`，不涉及分片。
- file 消息 JSON 外壳（id/sender/type/value/fileType/tip 字段名等）约 110 字节，`tip` 需受控。

## 方案权衡

- A. 后端调大 `maxMessageSize`（如 8KB）：一行根治，但属后端改动，用户要求前端解决，未采用。
- B. 前端按字节数截断输入：可避免断连，但牺牲输入上限、体验打折，未采用。
- C. **超限文本转 txt 上传（采用）**：复用现有 `uploadSingleFile` 管线（hash→checkFile 秒传去重→上传→`genFileMsg` 广播），行为与发文件一致，改动最小。

## 已定的做法（用户确认）

- **判定点**：`App.tsx` 的 `sendMessage` 统一入口（覆盖 ChatInput 提交与聊天区拖拽文本）。`new TextEncoder().encode(JSON.stringify(message)).length > 480`（512 留 32 字节余量）即触发转 txt。
- **txt 构造**：`new File([text], name + '.txt', { type: 'text/plain' })`；`name` = 文本前 100 字符、换行/回车替换为空格（防止 `tip` 再超限：100 中文 ≈ 300 字节 + 外壳 110 ≈ 410 < 480）。
- **上传**：走 `uploadSingleFile(file, genId())`，Tasks 中出现 HASHING→UPLOADING→SUCCESS 任务，与普通发文件一致；重复文本命中 checkFile 秒传。
- **接收侧**：零改动，对方收到普通 file 消息。
- 改动范围：仅 `App.tsx` 的 `sendMessage` 加判定分支（约 10 行 + 工具函数），不动 ChatInput、不动后端。

## 留给实现者的决定

- 判定阈值常量与余量的落地位置（就近放 `App.tsx` 顶部常量即可）。
- 转 txt 分支的具体代码组织（内联或抽小函数，以 `App.tsx` 内聚为优先）。
