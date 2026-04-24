import { useCallback, useRef, useState } from "react";
import {
  clampNumber,
  clampPage,
  deriveFileName,
  formatZoomPercentage,
} from "./pdfUtils.js";
import usePdf from "../../hooks/usePdf.js";
import Sidebar from "./Sidebar.jsx";
import Toolbar from "./Toolbar.jsx";
import Viewer from "./Viewer.jsx";
import {
  CommentIcon,
  CopyIcon,
  MinusIcon,
  PaperPlusIcon,
  PlusIcon,
  PreviousTurnIcon,
  SettingsIcon,
} from "../icons/pdfIcons.js";
import ActionToast from "../ui/ActionToast.jsx";

const RAIL_ICON_CLASSNAME = "block h-4 w-4 shrink-0";
const VIEWER_PANEL_TITLES = {
  comments: "Comments",
  settings: "Reader settings",
};

export default function PDFViewer({
  source,
  fileName = "",
  initialPage = 1,
  initialZoom = 1,
  minZoom = 0.75,
  maxZoom = 2.5,
  showSidebar = true,
  onPageChange,
  onZoomChange,
  onLoadError,
  onFileSelected,
}) {
  const [localFileSelection, setLocalFileSelection] = useState(null);
  const [sidebarVisible, setSidebarVisible] = useState(showSidebar);
  const [pageInput, setPageInput] = useState("");
  const [viewerMessage, setViewerMessage] = useState("");
  const [activePanel, setActivePanel] = useState("");
  const [viewedPageHistory, setViewedPageHistory] = useState([]);

  const fileInputRef = useRef(null);
  const viewerRef = useRef(null);
  const lastTrackedPageRef = useRef(initialPage);
  const skipHistoryRecordingRef = useRef(false);

  const scopedLocalFileSelection =
    localFileSelection?.baseSource === source ? localFileSelection : null;

  const effectiveSource = scopedLocalFileSelection?.file ?? source;
  const effectiveFileName =
    scopedLocalFileSelection?.fileName ||
    fileName ||
    deriveFileName(effectiveSource);

  const {
    numPages,
    pageSizes,
    currentPage,
    zoom,
    loading,
    error,
    canGoPrevious,
    canGoNext,
    canZoomIn,
    canZoomOut,
    setCurrentPage,
    setZoom,
    zoomIn,
    zoomOut,
    renderPageToCanvas,
  } = usePdf({
    source: effectiveSource,
    initialPage,
    initialZoom,
    minZoom,
    maxZoom,
    onPageChange,
    onZoomChange,
    onLoadError,
  });

  const showViewerMessage = useCallback((message) => {
    setViewerMessage(message);
  }, []);

  const recordVisitedPage = useCallback(
    (pageNumber) => {
      if (!pageNumber) {
        return;
      }

      const previousPage = lastTrackedPageRef.current;

      if (previousPage === pageNumber) {
        return;
      }

      if (!skipHistoryRecordingRef.current && previousPage) {
        setViewedPageHistory((currentHistory) =>
          currentHistory.at(-1) === previousPage
            ? currentHistory
            : [...currentHistory, previousPage],
        );
      }

      if (skipHistoryRecordingRef.current) {
        skipHistoryRecordingRef.current = false;
      }

      lastTrackedPageRef.current = pageNumber;
    },
    [],
  );

  const navigateToPage = (nextPage, behavior = "smooth") => {
    if (!numPages) {
      return;
    }

    const clampedPage = clampPage(nextPage, numPages);
    setCurrentPage(clampedPage);
    viewerRef.current?.scrollToPage(clampedPage, behavior);
  };

  const commitPageChange = () => {
    navigateToPage(pageInput === "" ? currentPage : pageInput);
    setPageInput("");
  };

  const handleResetView = () => {
    setZoom(initialZoom);
    navigateToPage(initialPage, "auto");
    showViewerMessage(
      `View reset to page ${initialPage} at ${formatZoomPercentage(initialZoom)}.`,
    );
  };

  const handleFitToWidth = () => {
    const viewportWidth = viewerRef.current?.getViewportWidth?.() ?? 0;
    const targetPage =
      pageSizes.find((page) => page.pageNumber === currentPage) ?? pageSizes[0];

    if (!viewportWidth || !targetPage) {
      return;
    }

    const nextZoom = clampNumber(
      (viewportWidth - 56) / targetPage.width,
      minZoom,
      maxZoom,
    );

    setZoom(nextZoom);
    showViewerMessage(`Zoom set to ${formatZoomPercentage(nextZoom)}.`);
  };

  const handleOpenLocalFilePicker = () => {
    fileInputRef.current?.click();
    showViewerMessage("Choose a local PDF file to replace the current document.");
  };

  const handleTogglePanel = (panelName) => {
    setActivePanel((currentPanel) => {
      const nextPanel = currentPanel === panelName ? "" : panelName;

      if (nextPanel) {
        showViewerMessage(`${VIEWER_PANEL_TITLES[panelName]} panel opened.`);
      }

      return nextPanel;
    });
  };

  const handleCopyDocumentInfo = async () => {
    const summary = [
      `Document: ${effectiveFileName || "Untitled document.pdf"}`,
      `Page: ${currentPage || 1}${numPages ? ` of ${numPages}` : ""}`,
      `Zoom: ${formatZoomPercentage(zoom)}`,
      typeof effectiveSource === "string" ? `Source: ${effectiveSource}` : null,
    ]
      .filter(Boolean)
      .join("\n");

    if (!navigator.clipboard?.writeText) {
      showViewerMessage("Clipboard access is not available in this browser.");
      return;
    }

    try {
      await navigator.clipboard.writeText(summary);
      showViewerMessage("Document details copied to the clipboard.");
    } catch {
      showViewerMessage("Document details could not be copied.");
    }
  };

  const handleGoToPreviousViewedPage = () => {
    const previousViewedPage = viewedPageHistory.at(-1);

    if (!previousViewedPage) {
      showViewerMessage("No previously viewed page is available.");
      return;
    }

    skipHistoryRecordingRef.current = true;
    setViewedPageHistory((currentHistory) => currentHistory.slice(0, -1));
    navigateToPage(previousViewedPage);
    showViewerMessage(`Returned to page ${previousViewedPage}.`);
  };

  return (
    <section className="relative flex h-full min-h-0 flex-col bg-white">
      <ActionToast
        message={viewerMessage}
        onDismiss={() => setViewerMessage("")}
        className="top-3"
      />
      <Toolbar
        canGoPrevious={canGoPrevious}
        canGoNext={canGoNext}
        canInteract={Boolean(pageSizes.length)}
        onPreviousPage={() => navigateToPage(currentPage - 1)}
        onNextPage={() => navigateToPage(currentPage + 1)}
        onOpenFile={() => fileInputRef.current?.click()}
        onToggleSidebar={() => setSidebarVisible((visible) => !visible)}
        onResetView={handleResetView}
        onFitToWidth={handleFitToWidth}
        sidebarVisible={sidebarVisible}
      />

      <div className="relative flex min-h-0 flex-1">
        {sidebarVisible ? (
          <Sidebar
            pageSizes={pageSizes}
            currentPage={currentPage}
            onSelectPage={(pageNumber) => navigateToPage(pageNumber)}
            renderPageToCanvas={renderPageToCanvas}
            loading={loading}
          />
        ) : null}

        <Viewer
          ref={viewerRef}
          pageSizes={pageSizes}
          currentPage={currentPage}
          zoom={zoom}
          renderPageToCanvas={renderPageToCanvas}
          loading={loading}
          error={error}
          onVisiblePageChange={(pageNumber) => {
            recordVisitedPage(pageNumber);
            setCurrentPage(pageNumber);
          }}
        />

        <aside className="flex w-[54px] shrink-0 flex-col items-center justify-between border-l border-[var(--chrome-border)] bg-white px-1.5 py-3">
          <div className="flex w-full flex-col items-center gap-2.5 text-[#7f7f7f]">
            <RailIconButton
              label="Document tools"
              onClick={handleOpenLocalFilePicker}
            >
              <PaperPlusIcon
                className={RAIL_ICON_CLASSNAME}
                aria-hidden="true"
              />
            </RailIconButton>
            <RailIconButton
              label="Comments"
              onClick={() => handleTogglePanel("comments")}
            >
              <CommentIcon className={RAIL_ICON_CLASSNAME} aria-hidden="true" />
            </RailIconButton>
            <RailIconButton label="Copy" onClick={() => void handleCopyDocumentInfo()}>
              <CopyIcon className={RAIL_ICON_CLASSNAME} aria-hidden="true" />
            </RailIconButton>
          </div>

          <div className="flex w-full flex-col items-center gap-2.5">
            <label className="flex flex-col items-center gap-2.5">
              <input
                aria-label="Current page"
                inputMode="numeric"
                type="number"
                min="1"
                max={numPages || 1}
                value={pageInput === "" ? String(currentPage || 1) : pageInput}
                onChange={(event) => setPageInput(event.target.value)}
                onBlur={commitPageChange}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    commitPageChange();
                  }
                }}
                className="h-[32px] w-[32px] rounded-md border border-[#d4d4d4] bg-white text-center text-[12px] font-medium text-[#565656] outline-none transition duration-200 focus:border-[#b8c7e1] focus:shadow-[0_0_0_3px_rgba(47,111,228,0.08)]"
              />
              <span className="text-[12px] font-medium text-[#8a8a8a]">
                {numPages || 0}
              </span>
            </label>

            <span data-testid="page-total" className="sr-only">
              / {numPages || 0}
            </span>

            <RailIconButton
              label="Return to previous viewed page"
              disabled={viewedPageHistory.length === 0}
              onClick={handleGoToPreviousViewedPage}
            >
              <PreviousTurnIcon
                className={RAIL_ICON_CLASSNAME}
                aria-hidden="true"
              />
            </RailIconButton>
            <RailIconButton
              label="Zoom in"
              disabled={!canZoomIn}
              onClick={zoomIn}
            >
              <PlusIcon className={RAIL_ICON_CLASSNAME} aria-hidden="true" />
            </RailIconButton>
            <RailIconButton
              label="Zoom out"
              disabled={!canZoomOut}
              onClick={zoomOut}
            >
              <MinusIcon className={RAIL_ICON_CLASSNAME} aria-hidden="true" />
            </RailIconButton>
            <div data-testid="zoom-level" className="sr-only">
              {formatZoomPercentage(zoom)}
            </div>
            <RailIconButton
              label="Settings"
              onClick={() => handleTogglePanel("settings")}
            >
              <SettingsIcon
                className={RAIL_ICON_CLASSNAME}
                aria-hidden="true"
              />
            </RailIconButton>
          </div>
        </aside>

        {activePanel ? (
          <div className="absolute right-[68px] top-3 z-20 w-[250px] rounded-lg border border-[#d8e0eb] bg-white p-4 shadow-[0_18px_40px_rgba(15,23,42,0.12)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7d8aa3]">
                  {VIEWER_PANEL_TITLES[activePanel]}
                </p>
                <h3 className="mt-1 text-base font-semibold text-[#22314d]">
                  {activePanel === "comments"
                    ? "Review notes"
                    : "Reader controls"}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Close panel"
                onClick={() => setActivePanel("")}
                className="rounded-md px-2 py-1 text-xs font-medium text-[#66738c] transition duration-200 hover:bg-[#f5f7fb] hover:text-[#31415f]"
              >
                Close
              </button>
            </div>

            {activePanel === "comments" ? (
              <div className="mt-3 space-y-3 text-sm text-[#51617d]">
                <p>
                  Comment tools are not connected to annotations yet, but this
                  panel now opens correctly and tracks the page you are reading.
                </p>
                <p className="rounded-md bg-[#f6f8fc] px-3 py-2 text-[#31415f]">
                  Current page: {currentPage || 1}
                </p>
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-sm text-[#51617d]">
                <div className="rounded-md bg-[#f6f8fc] px-3 py-2">
                  <p>Pages: {numPages || 0}</p>
                  <p>Current page: {currentPage || 1}</p>
                  <p>Zoom: {formatZoomPercentage(zoom)}</p>
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={handleResetView}
                    className="flex-1 rounded-md border border-[#cbd7eb] px-3 py-2 font-medium text-[#315ea8] transition duration-200 hover:bg-[#f5f9ff]"
                  >
                    Reset view
                  </button>
                  <button
                    type="button"
                    onClick={handleFitToWidth}
                    className="flex-1 rounded-md border border-[#cbd7eb] px-3 py-2 font-medium text-[#315ea8] transition duration-200 hover:bg-[#f5f9ff]"
                  >
                    Fit width
                  </button>
                </div>
              </div>
            )}
          </div>
        ) : null}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={(event) => {
          const nextFile = event.target.files?.[0];

          if (!nextFile) {
            return;
          }

          if (onFileSelected) {
            onFileSelected(nextFile);
          } else {
            setLocalFileSelection({
              baseSource: source,
              file: nextFile,
              fileName: nextFile.name,
            });
          }
          event.target.value = "";
        }}
      />

      <span className="sr-only">{effectiveFileName}</span>
    </section>
  );
}

function RailIconButton({ children, label, disabled = false, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-8 w-8 items-center justify-center rounded-md text-[#7f7f7f] transition duration-200 hover:bg-[#f7f7f7] hover:text-[#3a3a3a] disabled:cursor-not-allowed disabled:text-[#cdcdcd]"
    >
      {children}
    </button>
  );
}
