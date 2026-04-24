import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import PDFViewer from '../PDFViewer.jsx'
import {
  createMockPdfDocument,
  getDocument,
  resetPdfMock,
  setPdfMockFactory,
} from '../../../test/pdfjsMock.js'

vi.mock('pdfjs-dist', () => import('../../../test/pdfjsMock.js'))
vi.mock('pdfjs-dist/build/pdf.worker.min.mjs?url', () => ({
  default: '/mock-pdf-worker.js',
}))

describe('PDFViewer', () => {
  beforeEach(() => {
    resetPdfMock()
  })

  it('loads a remote PDF and renders navigation state', async () => {
    const pdfDocument = createMockPdfDocument({ numPages: 4 })
    setPdfMockFactory(() => pdfDocument)

    render(
      <PDFViewer
        source="https://example.com/files/report.pdf"
        fileName="report.pdf"
      />,
    )

    await waitFor(() =>
      expect(screen.getByLabelText(/current page/i)).toHaveDisplayValue('1'),
    )

    expect(getDocument).toHaveBeenCalledWith({
      url: 'https://example.com/files/report.pdf',
      withCredentials: false,
    })
    expect(screen.getByTestId('page-total')).toHaveTextContent('/ 4')
    expect(screen.getByText('report.pdf')).toBeInTheDocument()
  })

  it('accepts a local file source and forwards its bytes to pdf.js', async () => {
    const pdfDocument = createMockPdfDocument({ numPages: 2 })
    const file = new File([new Uint8Array([37, 80, 68, 70])], 'invoice.pdf', {
      type: 'application/pdf',
    })

    setPdfMockFactory(() => pdfDocument)

    render(<PDFViewer source={file} fileName={file.name} />)

    await waitFor(() => expect(getDocument).toHaveBeenCalledTimes(1))

    const [pdfSource] = getDocument.mock.calls[0]

    expect(pdfSource.data).toBeInstanceOf(Uint8Array)
    expect(pdfSource.data.length).toBeGreaterThan(0)
  })

  it('supports next, page jump clamping, thumbnail navigation, and visible page sync', async () => {
    const user = userEvent.setup()
    const pdfDocument = createMockPdfDocument({ numPages: 5 })

    setPdfMockFactory(() => pdfDocument)

    const { container } = render(
      <PDFViewer source="https://example.com/files/report.pdf" showSidebar />,
    )

    const pageInput = await screen.findByLabelText(/current page/i)

    expect(screen.getByLabelText(/previous page/i)).toBeDisabled()

    await user.click(screen.getByLabelText(/next page/i))
    expect(pageInput).toHaveDisplayValue('2')
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled()

    fireEvent.change(pageInput, { target: { value: '99' } })
    fireEvent.blur(pageInput)

    await waitFor(() => expect(pageInput).toHaveDisplayValue('5'))

    await user.click(screen.getByRole('button', { name: /go to page 3/i }))
    expect(pageInput).toHaveDisplayValue('3')

    const viewerObserver = globalThis.__ioObservers[0]
    const firstPage = container.querySelector('[data-page-number="1"]')
    const fourthPage = container.querySelector('[data-page-number="4"]')

    act(() => {
      viewerObserver.trigger([
        { target: firstPage, isIntersecting: true, intersectionRatio: 0.18 },
        { target: fourthPage, isIntersecting: true, intersectionRatio: 0.86 },
      ])
    })

    await waitFor(() => expect(pageInput).toHaveDisplayValue('4'))
  })

  it('updates zoom controls and disables zoom-in at the configured ceiling', async () => {
    const user = userEvent.setup()
    const pdfDocument = createMockPdfDocument({ numPages: 3 })

    setPdfMockFactory(() => pdfDocument)

    render(<PDFViewer source="https://example.com/files/report.pdf" />)

    await waitFor(() =>
      expect(screen.getByTestId('zoom-level')).toHaveTextContent('100%'),
    )

    await user.click(screen.getByLabelText(/zoom in/i))
    expect(screen.getByTestId('zoom-level')).toHaveTextContent('115%')

    for (let zoomStep = 0; zoomStep < 10; zoomStep += 1) {
      const zoomInButton = screen.getByLabelText(/zoom in/i)

      if (zoomInButton.hasAttribute('disabled')) {
        break
      }

      await user.click(zoomInButton)
    }

    await waitFor(() =>
      expect(screen.getByLabelText(/zoom in/i)).toBeDisabled(),
    )
  })

  it('shows load errors and cancels outstanding render tasks when the source changes', async () => {
    const firstDocument = createMockPdfDocument({ numPages: 2, manualRender: true })
    const secondDocument = createMockPdfDocument({ numPages: 2 })
    const onLoadError = vi.fn()
    let documentCount = 0

    setPdfMockFactory(() => {
      documentCount += 1

      if (documentCount === 1) {
        return firstDocument
      }

      if (documentCount === 2) {
        return secondDocument
      }

      throw new Error('Broken PDF source')
    })

    const { rerender } = render(
      <PDFViewer source="https://example.com/first.pdf" onLoadError={onLoadError} />,
    )

    await waitFor(() => expect(firstDocument.renderTasks.length).toBeGreaterThan(0))

    rerender(<PDFViewer source="https://example.com/second.pdf" />)

    await waitFor(() => expect(secondDocument.getPage).toHaveBeenCalled())
    expect(firstDocument.renderTasks.every((task) => task.cancel.mock.calls.length > 0)).toBe(true)

    rerender(<PDFViewer source="https://example.com/broken.pdf" onLoadError={onLoadError} />)

    await waitFor(() =>
      expect(screen.getByText(/this pdf could not be opened/i)).toBeInTheDocument(),
    )
    expect(onLoadError).toHaveBeenCalled()
  })
})
