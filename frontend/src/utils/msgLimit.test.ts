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
