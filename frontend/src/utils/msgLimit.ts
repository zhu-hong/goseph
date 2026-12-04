import type { Message } from '@/types'

const encoder = new TextEncoder()

/** WS 单帧上限 512 字节，留 32 字节余量；严格大于该值才转 txt。 */
export const MAX_WS_MESSAGE_BYTES = 480

/** 仅文本消息参与判定；file 消息一律直发。 */
export const isTextOverLimit = (msg: Message): boolean => {
  if(msg.type !== 'text') return false

  return encoder.encode(JSON.stringify(msg)).length > MAX_WS_MESSAGE_BYTES
}

/** 生成 txt 文件名：取文本前 15 个字符（按 Unicode 码点截断），换行/回车替换为空格，全空白兜底 message。 */
export const genTxtName = (text: string): string => {
  return [...text.replace(/[\r\n]/g, ' ')].slice(0, 15).join('').trim() || 'message'
}
