import { useEffect, useState, type FC } from 'react'
import { Quit, WindowIsMaximised, WindowMinimise, WindowToggleMaximise } from '@wailsjs/runtime/runtime'

const baseButtonClass = 'nodrag w-46px h-full grid place-items-center transition text-black/60 dark:text-white/60'
const buttonClass = `${baseButtonClass} hover:bg-black/10 dark:hover:bg-white/10`
const closeButtonClass = `${baseButtonClass} hover:bg-[#e81123] hover:text-white dark:hover:bg-[#e81123] dark:hover:text-white`

// Windows 无边框窗口的自绘标题栏，只在 Windows 下渲染（见 App.tsx 的 isWindows）。
export const WindowTitleBar: FC = () => {
  const [maximised, setMaximised] = useState(false)

  useEffect(() => {
    let mounted = true
    let timer: number | undefined

    function sync() {
      WindowIsMaximised().then((value) => {
        if(mounted) setMaximised(value)
      }).catch(() => {})
    }

    function onResize() {
      window.clearTimeout(timer)
      timer = window.setTimeout(sync, 120)
    }

    sync()
    window.addEventListener('resize', onResize)

    return () => {
      mounted = false
      window.clearTimeout(timer)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  function toggleMaximise() {
    WindowToggleMaximise()
    setMaximised((value) => !value)
  }

  return <div
    className='drag fixed top-0 left-0 right-0 z-50 h-36px flex items-stretch select-none text-black/70 dark:text-white/70'
    onDoubleClick={toggleMaximise}
  >
    <div className='min-w-0 flex items-center gap-2 pl-3 pointer-events-none'>
      <img src='./favicon.ico' alt='' draggable={false} className='w-4 h-4 flex-none' />
      <span className='truncate text-xs font-medium opacity-70'>goseph</span>
    </div>

    <div className='ml-auto flex items-stretch' onDoubleClick={(event) => event.stopPropagation()}>
      <button
        type='button'
        aria-label='最小化'
        title='最小化'
        className={buttonClass}
        onClick={() => WindowMinimise()}
      >
        <svg width='10' height='10' viewBox='0 0 10 10' aria-hidden='true'>
          <path d='M0 5h10' stroke='currentColor' strokeWidth='1' />
        </svg>
      </button>
      <button
        type='button'
        aria-label={maximised ? '还原' : '最大化'}
        title={maximised ? '还原' : '最大化'}
        className={buttonClass}
        onClick={toggleMaximise}
      >
        {
          maximised
            ? <svg width='10' height='10' viewBox='0 0 10 10' aria-hidden='true' fill='none' stroke='currentColor' strokeWidth='1'>
                <path d='M3 3V0.5h6.5V7h-2.5' />
                <rect x='0.5' y='3.5' width='6' height='6' />
              </svg>
            : <svg width='10' height='10' viewBox='0 0 10 10' aria-hidden='true' fill='none' stroke='currentColor' strokeWidth='1'>
                <rect x='0.5' y='0.5' width='9' height='9' />
              </svg>
        }
      </button>
      <button
        type='button'
        aria-label='关闭'
        title='关闭'
        className={closeButtonClass}
        onClick={() => Quit()}
      >
        <svg width='10' height='10' viewBox='0 0 10 10' aria-hidden='true'>
          <path d='M0 0l10 10M10 0L0 10' stroke='currentColor' strokeWidth='1' />
        </svg>
      </button>
    </div>
  </div>
}
