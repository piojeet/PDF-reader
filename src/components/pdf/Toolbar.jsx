import {
  DocumentIcon,
  FitIcon,
  NextIcon,
  PreviousIcon,
  ResertIcon,
  ThumbnailIcon,
} from "../icons/pdfIcons.js";

const TOOLBAR_ICON_CLASSNAME = "block h-5 w-5 shrink-0";

export default function Toolbar({
  canGoPrevious,
  canGoNext,
  canInteract,
  onPreviousPage,
  onNextPage,
  onOpenFile,
  onToggleSidebar,
  onResetView,
  onFitToWidth,
  sidebarVisible,
}) {
  return (
    <header className="flex h-[50px] items-stretch border-b border-[var(--chrome-border)] bg-[var(--toolbar-surface)]">
      <ToolButton
        label="Open PDF file"
        onClick={onOpenFile}
        className="w-[68px] border-r border-[var(--chrome-border)]"
      >
        <DocumentIcon className={TOOLBAR_ICON_CLASSNAME} aria-hidden="true" />
      </ToolButton>

      <ToolButton
        label={sidebarVisible ? "Hide thumbnails" : "Show thumbnails"}
        onClick={onToggleSidebar}
        className="w-[48px] border-r border-[var(--chrome-border)]"
        active={sidebarVisible}
      >
        <ThumbnailIcon className={TOOLBAR_ICON_CLASSNAME} aria-hidden="true" />
      </ToolButton>

      <div className="flex items-center gap-0.5 px-3">
        <ToolButton
          label="Previous page"
          disabled={!canInteract || !canGoPrevious}
          onClick={onPreviousPage}
        >
          <PreviousIcon className={TOOLBAR_ICON_CLASSNAME} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Next page"
          disabled={!canInteract || !canGoNext}
          onClick={onNextPage}
        >
          <NextIcon className={TOOLBAR_ICON_CLASSNAME} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Reset view"
          disabled={!canInteract}
          onClick={onResetView}
        >
          <ResertIcon className={TOOLBAR_ICON_CLASSNAME} aria-hidden="true" />
        </ToolButton>
        <ToolButton
          label="Fit to width"
          disabled={!canInteract}
          onClick={onFitToWidth}
        >
          <FitIcon className={TOOLBAR_ICON_CLASSNAME} aria-hidden="true" />
        </ToolButton>
      </div>
    </header>
  );
}

function ToolButton({
  label,
  children,
  disabled = false,
  onClick,
  className = "",
  active = false,
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={`grid h-full w-10 place-items-center text-[#7c7c7c] transition duration-200 hover:bg-white hover:text-[#3d3d3d] disabled:cursor-not-allowed disabled:text-[#cbcbcb] ${
        active ? "bg-white shadow-[inset_0_0_0_1px_rgba(0,0,0,0.02)]" : ""
      } ${className}`}
    >
      {children}
    </button>
  );
}
