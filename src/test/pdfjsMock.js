import { vi } from 'vitest'

export const GlobalWorkerOptions = {}

let documentFactory = null

export const getDocument = vi.fn((source) => {
  const loadingTask = {
    destroy: vi.fn(async () => {}),
  }

  loadingTask.promise = Promise.resolve().then(() => {
    if (!documentFactory) {
      throw new Error('No PDF document factory configured for this test.')
    }

    return documentFactory(source)
  })

  return loadingTask
})

export function setPdfMockFactory(factory) {
  documentFactory = factory
}

export function resetPdfMock() {
  documentFactory = null
  getDocument.mockClear()
}

export function createMockPdfDocument({
  numPages = 3,
  manualRender = false,
  renderDelay = 0,
} = {}) {
  const renderTasks = []
  const baseWidth = 612
  const baseHeight = 792

  const pdfDocument = {
    numPages,
    renderTasks,
    destroy: vi.fn(async () => {}),
    getPage: vi.fn(async (pageNumber) => ({
      pageNumber,
      cleanup: vi.fn(),
      getViewport: ({ scale }) => ({
        width: baseWidth * scale,
        height: baseHeight * scale,
      }),
      render: vi.fn(() => {
        let resolvePromise

        const renderTask = {
          cancel: vi.fn(),
        }

        renderTask.promise = new Promise((resolve) => {
          resolvePromise = resolve

          if (!manualRender) {
            if (renderDelay > 0) {
              setTimeout(resolve, renderDelay)
            } else {
              queueMicrotask(resolve)
            }
          }
        })

        renderTask.resolve = () => resolvePromise?.()
        renderTasks.push(renderTask)

        return renderTask
      }),
    })),
  }

  return pdfDocument
}
