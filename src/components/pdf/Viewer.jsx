import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

const OBSERVER_THRESHOLDS = [0, 0.2, 0.35, 0.5, 0.75, 1]

function PageCanvas({
  page,
  zoom,
  shouldRender,
  isActive,
  renderPageToCanvas,
  onRegisterPageElement,
}) {
  const canvasRef = useRef(null)
  const [isRendering, setIsRendering] = useState(Boolean(shouldRender))
  const [renderError, setRenderError] = useState('')

  useEffect(() => {
    let isDisposed = false
    let activeTask = null

    if (!shouldRender || !canvasRef.current) {
      return undefined
    }

    setIsRendering(true)
    setRenderError('')

    void renderPageToCanvas({
      pageNumber: page.pageNumber,
      scale: zoom,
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
          setRenderError(error?.message || 'Unable to render page')
          setIsRendering(false)
        }
      })

    return () => {
      isDisposed = true
      activeTask?.cancel?.()
    }
  }, [page.pageNumber, renderPageToCanvas, shouldRender, zoom])

  return (
    <article
      ref={onRegisterPageElement}
      data-page-number={page.pageNumber}
      className="group relative flex flex-col items-center"
    >
      <div
        className={`relative overflow-hidden rounded-[2px] border bg-white transition duration-200 ${
          isActive
            ? 'border-[#8f8f8f] shadow-[0_8px_28px_rgba(15,23,42,0.06)]'
            : 'border-[#a7a7a7] shadow-[0_4px_18px_rgba(15,23,42,0.03)]'
        }`}
        style={{
          width: `${page.width * zoom}px`,
        }}
      >
        {isRendering ? (
          <div
            className="absolute inset-0 animate-pulse bg-[linear-gradient(180deg,rgba(246,246,246,0.92),rgba(255,255,255,1))]"
            aria-hidden="true"
          />
        ) : null}

        {renderError ? (
          <div
            className="grid place-items-center border border-dashed border-[#cfcfcf] bg-white px-8 text-center text-sm text-[#666]"
            style={{
              width: `${page.width * zoom}px`,
              height: `${page.height * zoom}px`,
            }}
          >
            <div>
              <p className="font-semibold text-[#363636]">Page render failed</p>
              <p className="mt-2">{renderError}</p>
            </div>
          </div>
        ) : (
          <canvas
            ref={canvasRef}
            width={Math.floor(page.width * zoom)}
            height={Math.floor(page.height * zoom)}
            className="relative block bg-white"
          />
        )}
      </div>
    </article>
  )
}

const Viewer = forwardRef(function Viewer(
  {
    pageSizes,
    currentPage,
    zoom,
    renderPageToCanvas,
    loading,
    error,
    onVisiblePageChange,
  },
  ref,
) {
  const scrollContainerRef = useRef(null)
  const pageElementsRef = useRef(new Map())
  const visibleRatiosRef = useRef(new Map())
  const renderedPagesRef = useRef(new Set([1, 2]))
  const [renderedPages, setRenderedPages] = useState(() => new Set([1, 2]))

  useImperativeHandle(
    ref,
    () => ({
      scrollToPage(pageNumber, behavior = 'smooth') {
        pageElementsRef.current
          .get(pageNumber)
          ?.scrollIntoView({ behavior, block: 'start', inline: 'nearest' })
      },
      getViewportWidth() {
        return scrollContainerRef.current?.clientWidth ?? 0
      },
    }),
    [],
  )

  useEffect(() => {
    const root = scrollContainerRef.current

    if (!root || !pageSizes.length) {
      return undefined
    }

    visibleRatiosRef.current.clear()

    const observer = new IntersectionObserver(
      (entries) => {
        const nextRenderedPages = new Set(renderedPagesRef.current)

        entries.forEach((entry) => {
          const pageNumber = Number(entry.target.dataset.pageNumber)
          const pageIndex = pageSizes.findIndex(
            (page) => page.pageNumber === pageNumber,
          )

          visibleRatiosRef.current.set(
            pageNumber,
            entry.isIntersecting ? entry.intersectionRatio : 0,
          )

          if (entry.isIntersecting) {
            nextRenderedPages.add(pageNumber)

            if (pageIndex > 0) {
              nextRenderedPages.add(pageSizes[pageIndex - 1].pageNumber)
            }

            if (pageIndex < pageSizes.length - 1) {
              nextRenderedPages.add(pageSizes[pageIndex + 1].pageNumber)
            }
          }
        })

        if (nextRenderedPages.size !== renderedPagesRef.current.size) {
          renderedPagesRef.current = nextRenderedPages
          setRenderedPages(new Set(nextRenderedPages))
        }

        const sortedPages = [...visibleRatiosRef.current.entries()].sort(
          (firstEntry, secondEntry) => secondEntry[1] - firstEntry[1],
        )

        const [mostVisiblePage] = sortedPages[0] ?? []

        if (mostVisiblePage) {
          onVisiblePageChange?.(mostVisiblePage)
        }
      },
      {
        root,
        rootMargin: '240px 0px',
        threshold: OBSERVER_THRESHOLDS,
      },
    )

    pageElementsRef.current.forEach((element) => observer.observe(element))

    return () => {
      observer.disconnect()
    }
  }, [onVisiblePageChange, pageSizes, zoom])

  return (
    <section
      ref={scrollContainerRef}
      className="scrollbar-thin flex-1 overflow-auto bg-[var(--viewer-stage)]"
      style={{ scrollBehavior: 'smooth' }}
      data-testid="viewer-scroll-container"
    >
      {error ? (
        <div className="grid min-h-full place-items-center p-6">
          <div className="max-w-md border border-[#d4d4d4] bg-white p-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#737373]">
              Loading problem
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-[#1f1f1f]">
              This PDF could not be opened
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#6a6a6a]">{error}</p>
          </div>
        </div>
      ) : loading ? (
        <div className="flex min-h-full flex-col items-center gap-8 px-4 py-6 sm:px-8">
          {Array.from({ length: 2 }, (_, index) => (
            <div
              key={`page-skeleton-${index}`}
              className="w-full max-w-[820px] animate-pulse rounded-[2px] border border-[#a6a6a6] bg-white"
            >
              <div className="h-[760px] bg-[linear-gradient(180deg,rgba(246,246,246,0.92),rgba(255,255,255,1))]" />
            </div>
          ))}
        </div>
      ) : !pageSizes.length ? (
        <div className="grid min-h-full place-items-center p-6">
          <div className="max-w-md border border-dashed border-[#cfcfcf] bg-white p-8 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-[#7a7a7a]">
              No source selected
            </p>
            <h2 className="mt-3 text-2xl font-semibold text-[#2d2d2d]">
              Load a PDF to start reading
            </h2>
            <p className="mt-3 text-sm leading-6 text-[#6e6e6e]">
              Paste a document URL or choose a local PDF file to preview it here.
            </p>
          </div>
        </div>
      ) : (
        <div className="mx-auto flex min-w-max flex-col items-center gap-10 px-5 py-5">
          {pageSizes.map((page) => (
            <div key={page.pageNumber}>
              <PageCanvas
                page={page}
                zoom={zoom}
                shouldRender={renderedPages.has(page.pageNumber)}
                isActive={currentPage === page.pageNumber}
                renderPageToCanvas={renderPageToCanvas}
                onRegisterPageElement={(element) => {
                  if (element) {
                    pageElementsRef.current.set(page.pageNumber, element)
                  } else {
                    pageElementsRef.current.delete(page.pageNumber)
                  }
                }}
              />
            </div>
          ))}
        </div>
      )}
    </section>
  )
})

export default Viewer
