import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react'
import { GlobalWorkerOptions, getDocument } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { clampNumber, clampPage } from '../components/pdf/pdfUtils.js'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const FALLBACK_ERROR_MESSAGE =
  'Unable to load this PDF. Check the URL or file and try again.'

async function resolveDocumentSource(source) {
  if (!source) {
    return null
  }

  if (typeof source === 'string') {
    return {
      url: source,
      withCredentials: false,
    }
  }

  if (
    typeof File !== 'undefined' &&
    (source instanceof File ||
      (typeof Blob !== 'undefined' && source instanceof Blob))
  ) {
    const fileBuffer = await source.arrayBuffer()

    return {
      data: new Uint8Array(fileBuffer),
    }
  }

  if (typeof source === 'object' && (source.url || source.data)) {
    return source
  }

  throw new Error('Unsupported PDF source. Use a URL string or File object.')
}

export default function usePdf({
  source,
  initialPage = 1,
  initialZoom = 1,
  minZoom = 0.75,
  maxZoom = 2.5,
  onPageChange,
  onZoomChange,
  onLoadError,
}) {
  const [numPages, setNumPages] = useState(0)
  const [pageSizes, setPageSizes] = useState([])
  const [currentPage, setCurrentPageState] = useState(
    clampPage(initialPage, Number.POSITIVE_INFINITY),
  )
  const [zoom, setZoomState] = useState(clampNumber(initialZoom, minZoom, maxZoom))
  const [loading, setLoading] = useState(Boolean(source))
  const [error, setError] = useState('')

  const loadingTaskRef = useRef(null)
  const activeDocumentRef = useRef(null)
  const renderTasksRef = useRef(new Set())

  const emitPageChange = useEffectEvent(onPageChange ?? (() => {}))
  const emitZoomChange = useEffectEvent(onZoomChange ?? (() => {}))
  const emitLoadError = useEffectEvent(onLoadError ?? (() => {}))

  const clearRenderTasks = useCallback(() => {
    renderTasksRef.current.forEach((task) => {
      try {
        task.cancel?.()
      } catch {
        // PDF.js throws if a task has already settled; cleanup should stay safe.
      }
    })

    renderTasksRef.current.clear()
  }, [])

  const destroyActiveDocument = useCallback(async () => {
    const previousDocument = activeDocumentRef.current

    activeDocumentRef.current = null

    if (!previousDocument?.destroy) {
      return
    }

    try {
      await previousDocument.destroy()
    } catch {
      // Document teardown is best-effort during rapid source changes.
    }
  }, [])

  useEffect(() => {
    if (numPages) {
      emitPageChange(currentPage)
    }
  }, [currentPage, numPages])

  useEffect(() => {
    emitZoomChange(zoom)
  }, [zoom])

  useEffect(() => {
    let isDisposed = false

    const loadDocument = async () => {
      clearRenderTasks()
      setError('')

      if (!source) {
        await destroyActiveDocument()
        setNumPages(0)
        setPageSizes([])
        setCurrentPageState(1)
        setLoading(false)
        return
      }

      setLoading(true)
      setNumPages(0)
      setPageSizes([])
      setCurrentPageState(1)

      try {
        await loadingTaskRef.current?.destroy?.()
      } catch {
        // Loading cancellation is expected during rapid source swaps.
      }

      loadingTaskRef.current = null
      await destroyActiveDocument()

      try {
        const nextSource = await resolveDocumentSource(source)

        if (isDisposed || !nextSource) {
          return
        }

        const loadingTask = getDocument(nextSource)
        loadingTaskRef.current = loadingTask

        const nextDocument = await loadingTask.promise

        if (isDisposed) {
          await nextDocument.destroy?.()
          return
        }

        activeDocumentRef.current = nextDocument
        setNumPages(nextDocument.numPages)

        const nextPageSizes = []

        for (
          let pageNumber = 1;
          pageNumber <= nextDocument.numPages;
          pageNumber += 1
        ) {
          const page = await nextDocument.getPage(pageNumber)
          const viewport = page.getViewport({ scale: 1 })

          nextPageSizes.push({
            pageNumber,
            width: viewport.width,
            height: viewport.height,
          })

          page.cleanup?.()
        }

        if (isDisposed) {
          await nextDocument.destroy?.()
          return
        }

        setPageSizes(nextPageSizes)
        setCurrentPageState((previousPage) =>
          clampPage(previousPage || initialPage, nextDocument.numPages),
        )
        setLoading(false)
      } catch (loadError) {
        if (isDisposed) {
          return
        }

        await destroyActiveDocument()
        setNumPages(0)
        setPageSizes([])
        setLoading(false)
        setError(loadError?.message || FALLBACK_ERROR_MESSAGE)
        emitLoadError(loadError)
      }
    }

    void loadDocument()

    return () => {
      isDisposed = true
      clearRenderTasks()

      void loadingTaskRef.current?.destroy?.()
      loadingTaskRef.current = null
      void destroyActiveDocument()
    }
  }, [clearRenderTasks, destroyActiveDocument, initialPage, source])

  const setCurrentPage = useCallback(
    (pageNumber) => {
      setCurrentPageState(clampPage(pageNumber, numPages))
    },
    [numPages],
  )

  const setZoom = useCallback(
    (nextZoom) => {
      setZoomState(clampNumber(nextZoom, minZoom, maxZoom))
    },
    [maxZoom, minZoom],
  )

  const zoomIn = useCallback(() => {
    setZoomState((currentZoom) => clampNumber(currentZoom + 0.15, minZoom, maxZoom))
  }, [maxZoom, minZoom])

  const zoomOut = useCallback(() => {
    setZoomState((currentZoom) => clampNumber(currentZoom - 0.15, minZoom, maxZoom))
  }, [maxZoom, minZoom])

  const renderPageToCanvas = useCallback(
    async ({
      pageNumber,
      scale,
      canvas,
      background = 'rgb(255, 255, 255)',
      onRenderTask,
    }) => {
      if (!activeDocumentRef.current || !canvas) {
        return null
      }

      const page = await activeDocumentRef.current.getPage(pageNumber)
      const viewport = page.getViewport({ scale })
      const context = canvas.getContext('2d', { alpha: false })

      if (!context) {
        return viewport
      }

      const outputScale = window.devicePixelRatio || 1
      const normalizedOutputScale = Number.isFinite(outputScale) && outputScale > 0
        ? outputScale
        : 1

      canvas.width = Math.floor(viewport.width * normalizedOutputScale)
      canvas.height = Math.floor(viewport.height * normalizedOutputScale)
      canvas.style.width = `${viewport.width}px`
      canvas.style.height = `${viewport.height}px`

      context.save()
      context.setTransform(1, 0, 0, 1, 0, 0)
      context.clearRect(0, 0, canvas.width, canvas.height)
      context.setTransform(
        normalizedOutputScale,
        0,
        0,
        normalizedOutputScale,
        0,
        0,
      )
      context.fillStyle = background
      context.fillRect(0, 0, viewport.width, viewport.height)
      context.restore()
      context.imageSmoothingEnabled = true

      const renderTask = page.render({
        canvasContext: context,
        viewport,
        transform:
          normalizedOutputScale === 1
            ? null
            : [normalizedOutputScale, 0, 0, normalizedOutputScale, 0, 0],
        background,
      })

      renderTasksRef.current.add(renderTask)
      onRenderTask?.(renderTask)

      try {
        await renderTask.promise
        return viewport
      } catch (renderError) {
        if (renderError?.name !== 'RenderingCancelledException') {
          throw renderError
        }

        return null
      } finally {
        renderTasksRef.current.delete(renderTask)
        page.cleanup?.()
      }
    },
    [],
  )

  return {
    numPages,
    pageSizes,
    currentPage,
    zoom,
    loading,
    error,
    minZoom,
    maxZoom,
    canGoPrevious: currentPage > 1,
    canGoNext: Boolean(numPages) && currentPage < numPages,
    canZoomOut: zoom > minZoom,
    canZoomIn: zoom < maxZoom,
    setCurrentPage,
    setZoom,
    zoomIn,
    zoomOut,
    renderPageToCanvas,
    cancelRenderTasks: clearRenderTasks,
  }
}
