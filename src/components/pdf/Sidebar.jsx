import { useEffect, useRef, useState } from 'react'

function ThumbnailCanvas({ page, isActive, onSelectPage, renderPageToCanvas }) {
  const canvasRef = useRef(null)
  const [renderError, setRenderError] = useState('')
  const [isRendering, setIsRendering] = useState(true)
  const scale = Math.min(0.2, 118 / page.width)

  useEffect(() => {
    let isDisposed = false
    let activeTask = null

    if (!canvasRef.current) {
      return undefined
    }

    setIsRendering(true)
    setRenderError('')

    void renderPageToCanvas({
      pageNumber: page.pageNumber,
      scale,
      canvas: canvasRef.current,
      onRenderTask: (task) => {
        activeTask = task

        if (isDisposed) {
          task.cancel?.()
        }
      },
    })
      .then(() => {
        if (!isDisposed) {
          setIsRendering(false)
        }
      })
      .catch((error) => {
        if (!isDisposed) {
          setRenderError(error?.message || 'Unable to render thumbnail')
          setIsRendering(false)
        }
      })

    return () => {
      isDisposed = true
      activeTask?.cancel?.()
    }
  }, [page.pageNumber, renderPageToCanvas, scale])

  return (
    <button
      type="button"
      aria-label={`Go to page ${page.pageNumber}`}
      onClick={() => onSelectPage(page.pageNumber)}
      className={`group flex w-full flex-col items-center gap-2 text-center transition duration-200 ${
        isActive ? 'text-[#5a5a5a]' : 'text-[#7e7e7e]'
      }`}
    >
      <div
        className={`relative flex w-[118px] justify-center overflow-hidden rounded-[2px] border bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)] ${
          isActive
            ? 'border-[#4a92f5] shadow-[0_0_0_1px_rgba(74,146,245,0.12)]'
            : 'border-[#d8d8d8] group-hover:border-[#b8c9e8]'
        }`}
      >
        {isRendering ? (
          <div
            className="absolute inset-0 animate-pulse bg-[linear-gradient(135deg,rgba(246,246,246,0.92),rgba(255,255,255,0.98))]"
            aria-hidden="true"
          />
        ) : null}
        {renderError ? (
          <div className="grid h-[154px] w-[118px] place-items-center px-2 text-[10px] font-medium text-[#757575]">
            Preview unavailable
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            width={Math.floor(page.width * scale)}
            height={Math.floor(page.height * scale)}
            className="mx-auto h-auto max-w-full"
          />
        )}
      </div>
      <span className="text-[11px] font-medium">{page.pageNumber}</span>
    </button>
  )
}

export default function Sidebar({
  pageSizes,
  currentPage,
  onSelectPage,
  renderPageToCanvas,
  loading,
}) {
  return (
    <aside className="hidden w-[140px] shrink-0 border-r border-[var(--chrome-border)] bg-white lg:flex lg:flex-col">
      <div className="scrollbar-thin flex-1 space-y-5 overflow-y-auto px-[10px] py-3">
        {loading
          ? Array.from({ length: 4 }, (_, index) => (
              <div
                key={`thumbnail-skeleton-${index}`}
                className="flex animate-pulse flex-col items-center gap-2"
              >
                <div className="h-[154px] w-[118px] rounded-[2px] border border-[#d8d8d8] bg-[#fafafa]" />
                <div className="h-3 w-4 rounded-full bg-[#d5d5d5]" />
              </div>
            ))
          : pageSizes.map((page) => (
              <ThumbnailCanvas
                key={page.pageNumber}
                page={page}
                isActive={currentPage === page.pageNumber}
                onSelectPage={onSelectPage}
                renderPageToCanvas={renderPageToCanvas}
              />
            ))}
      </div>
    </aside>
  )
}
