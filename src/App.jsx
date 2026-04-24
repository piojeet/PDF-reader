import { useState } from "react";
import {
  BellIcon,
  BranchIcon,
  ChevronDownIcon,
  EditIcon,
  GridIcon,
  HelpIcon,
  MenuIcon,
  SearchIcon,
  UserIcon,
  WindowIcon,
} from "./components/icons/appIcons.js";
import PDFViewer from "./components/pdf/PDFViewer.jsx";
import { deriveFileName } from "./components/pdf/pdfUtils.js";
import ActionToast from "./components/ui/ActionToast.jsx";

const DEFAULT_PDF_URL = "/reference-invoice.pdf";
const DEFAULT_FILE_NAME = "Extinguisher Purchase Invoice.pdf";
const DEFAULT_DOCUMENT_TYPE = "Invoice";
const HEADER_ICON_CLASSNAME = "h-5 w-5 shrink-0";
const DOCUMENT_TYPE_OPTIONS = [
  "Invoice",
  "Receipt",
  "Contract",
  "Statement",
  "Report",
];

function App() {
  const [source, setSource] = useState(DEFAULT_PDF_URL);
  const [fileName, setFileName] = useState(DEFAULT_FILE_NAME);
  const [documentType, setDocumentType] = useState(DEFAULT_DOCUMENT_TYPE);
  const [urlInput, setUrlInput] = useState("");
  const [draftFileName, setDraftFileName] = useState(DEFAULT_FILE_NAME);
  const [draftDocumentType, setDraftDocumentType] = useState(
    DEFAULT_DOCUMENT_TYPE,
  );
  const [isEditingDetails, setIsEditingDetails] = useState(false);
  const [isTopNavVisible, setIsTopNavVisible] = useState(true);
  const [statusMessage, setStatusMessage] = useState("");
  const [submissionState, setSubmissionState] = useState("Draft");
  const viewerInstanceKey =
    typeof source === "string"
      ? `remote:${source}`
      : `local:${fileName}:${source?.lastModified ?? "memory"}`;

  const showStatusMessage = (message) => {
    setStatusMessage(message);
  };

  const syncDocumentDrafts = ({
    nextFileName,
    nextDocumentType = documentType,
  }) => {
    setDraftFileName(nextFileName);
    setDraftDocumentType(nextDocumentType);
  };

  const handleLoadUrl = () => {
    const nextUrl = urlInput.trim();

    if (!nextUrl) {
      return;
    }

    setSource(nextUrl);
    const nextFileName = deriveFileName(nextUrl);
    setFileName(nextFileName);
    syncDocumentDrafts({ nextFileName });
    setIsEditingDetails(false);
    setSubmissionState("Draft");
    showStatusMessage(`Loaded ${nextFileName}.`);
  };

  const handleToggleNavigation = () => {
    setIsTopNavVisible((visible) => {
      const nextVisibility = !visible;
      showStatusMessage(
        nextVisibility ? "Navigation opened." : "Navigation hidden.",
      );

      return nextVisibility;
    });
  };

  const handleStartEditingDetails = () => {
    syncDocumentDrafts({
      nextFileName: fileName,
      nextDocumentType: documentType,
    });
    setIsEditingDetails(true);
    showStatusMessage("Document details are ready to edit.");
  };

  const handleCancelChanges = () => {
    syncDocumentDrafts({
      nextFileName: fileName,
      nextDocumentType: documentType,
    });
    setIsEditingDetails(false);
    showStatusMessage("Pending document changes were discarded.");
  };

  const handleSaveChanges = () => {
    const nextFileName = draftFileName.trim();

    if (!nextFileName) {
      showStatusMessage("Document name cannot be empty.");
      return;
    }

    setFileName(nextFileName);
    setDocumentType(draftDocumentType);
    setIsEditingDetails(false);
    setSubmissionState("Draft");
    showStatusMessage("Document changes saved.");
  };

  const handleSubmitDocument = () => {
    if (isEditingDetails) {
      const nextFileName = draftFileName.trim();

      if (!nextFileName) {
        showStatusMessage("Document name cannot be empty.");
        return;
      }

      setFileName(nextFileName);
      setDocumentType(draftDocumentType);
      setIsEditingDetails(false);
    }

    setSubmissionState("Submitted");
    showStatusMessage("Document submitted successfully.");
  };

  const handleTopNavAction = (label) => {
    const messages = {
      Catalog: "Catalog view is not part of this PDF reader preview.",
      "Select Campus": "Campus switching is not available here.",
      "Dr. B Ramesh": "User profile switching is not available here.",
    };

    showStatusMessage(messages[label] || `${label} is not available yet.`);
  };

  const handleTopIconAction = async (label) => {
    if (label === "Help") {
      showStatusMessage(
        "Use the URL field or the document tools button to load a PDF.",
      );
      return;
    }

    if (label === "Window") {
      if (!document.documentElement.requestFullscreen) {
        showStatusMessage("Fullscreen mode is not supported in this browser.");
        return;
      }

      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
          showStatusMessage("Exited fullscreen mode.");
        } else {
          await document.documentElement.requestFullscreen();
          showStatusMessage("Entered fullscreen mode.");
        }
      } catch {
        showStatusMessage("Fullscreen mode could not be changed.");
      }
      return;
    }

    if (label === "Notifications") {
      showStatusMessage("You have no new notifications.");
      return;
    }

    if (label === "Profile") {
      showStatusMessage("Signed in as Dr. B Ramesh.");
      return;
    }

    if (label === "Calculator") {
      showStatusMessage(
        `Current document is ${fileName} (${submissionState.toLowerCase()}).`,
      );
      return;
    }

    showStatusMessage(`${label} tools are not available in this preview.`);
  };

  return (
    <main className="relative flex h-screen min-h-screen flex-col overflow-hidden bg-white text-[var(--chrome-text)]">
      <ActionToast
        message={statusMessage}
        onDismiss={() => setStatusMessage("")}
      />
      <header className="flex h-[52px] items-stretch border-b border-[#2a2a2a] bg-[var(--topbar-bg)] text-white shadow-[0_1px_0_rgba(255,255,255,0.02)]">
        <div className="flex w-[236px] shrink-0 items-center gap-3.5 border-r border-[#303030] bg-[#181818] px-4">
          <button
            type="button"
            aria-label="Open navigation"
            onClick={handleToggleNavigation}
            className="grid h-8 w-8 place-items-center rounded-md text-white/78 transition duration-200 hover:bg-white/6 hover:text-white"
          >
            <MenuIcon className={HEADER_ICON_CLASSNAME} aria-hidden="true" />
          </button>
          <span className="truncate text-[13px] font-semibold tracking-[0.015em] text-white/95">
            Self Talk Management
          </span>
        </div>

        <label className="flex min-w-0 flex-[1.1] items-center border-r border-[#343434] bg-[#1d1d1d] px-4">
          <input
            type="url"
            value={urlInput}
            onChange={(event) => setUrlInput(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                handleLoadUrl();
              }
            }}
            placeholder="Search resources and products"
            className="w-full border-none bg-transparent text-[13px] font-medium text-white/92 outline-none placeholder:text-[#646464]"
          />
          <button
            type="button"
            onClick={handleLoadUrl}
            aria-label="Load PDF from URL"
            className="ml-3 grid h-8 w-8 place-items-center rounded-md text-[#a8a8a8] transition duration-200 hover:bg-white/6 hover:text-white"
          >
            <SearchIcon
              className="h-[18px] w-[18px] shrink-0"
              aria-hidden="true"
            />
          </button>
        </label>

        <nav className={`${isTopNavVisible ? "flex" : "hidden"} items-center`}>
          <TopNavItem
            label="Catalog"
            onClick={() => handleTopNavAction("Catalog")}
          />
          <TopNavItem
            label="Select Campus"
            withChevron
            onClick={() => handleTopNavAction("Select Campus")}
          />
          <TopNavItem
            label="Dr. B Ramesh"
            onClick={() => handleTopNavAction("Dr. B Ramesh")}
          />
        </nav>

        <div className="ml-auto flex items-center">
          <TopIconButton label="Help" onClick={() => handleTopIconAction("Help")}>
            <HelpIcon className={HEADER_ICON_CLASSNAME} aria-hidden="true" />
          </TopIconButton>
          <TopIconButton
            label="Window"
            onClick={() => void handleTopIconAction("Window")}
          >
            <WindowIcon className={HEADER_ICON_CLASSNAME} aria-hidden="true" />
          </TopIconButton>
          <TopIconButton
            label="Branch"
            onClick={() => handleTopIconAction("Branch")}
          >
            <BranchIcon className={HEADER_ICON_CLASSNAME} aria-hidden="true" />
          </TopIconButton>
          <TopIconButton
            label="Calculator"
            onClick={() => handleTopIconAction("Calculator")}
          >
            <GridIcon className={HEADER_ICON_CLASSNAME} aria-hidden="true" />
          </TopIconButton>
          <TopIconButton
            label="Notifications"
            onClick={() => handleTopIconAction("Notifications")}
          >
            <BellIcon className={HEADER_ICON_CLASSNAME} aria-hidden="true" />
          </TopIconButton>
          <TopIconButton
            label="Profile"
            onClick={() => handleTopIconAction("Profile")}
          >
            <UserIcon className={HEADER_ICON_CLASSNAME} aria-hidden="true" />
          </TopIconButton>
        </div>
      </header>

      <section className="flex h-[44px] items-center justify-between border-b border-[var(--chrome-border)] bg-white px-4">
        <div className="flex min-w-0 items-center gap-2 text-[13px] text-[var(--chrome-text)]">
          {isEditingDetails ? (
            <input
              type="text"
              value={draftFileName}
              onChange={(event) => setDraftFileName(event.target.value)}
              className="min-w-0 rounded-md border border-[#d2d8e4] px-2.5 py-1 text-[13px] font-medium text-[#2a2a2a] outline-none focus:border-[#7ba5ea]"
            />
          ) : (
            <span className="truncate font-medium text-[#2a2a2a]">
              {fileName}
            </span>
          )}
          <span className="text-[#7a7a7a]">|</span>
          {isEditingDetails ? (
            <label className="flex items-center gap-2 text-[#5b5b5b]">
              <span>Document type:</span>
              <select
                value={draftDocumentType}
                onChange={(event) => setDraftDocumentType(event.target.value)}
                className="rounded-md border border-[#d2d8e4] px-2 py-1 text-[13px] text-[#2c2c2c] outline-none focus:border-[#7ba5ea]"
              >
                {DOCUMENT_TYPE_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span className="text-[#5b5b5b]">Document type: {documentType}</span>
          )}
          <span
            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              submissionState === "Submitted"
                ? "bg-[#edf7ef] text-[#287c42]"
                : "bg-[#eef4ff] text-[#316ad9]"
            }`}
          >
            {submissionState}
          </span>
          <button
            type="button"
            aria-label="Edit document details"
            onClick={handleStartEditingDetails}
            className="grid h-6 w-6 place-items-center rounded-md text-[#a7a7a7] transition duration-200 hover:bg-[#f5f5f5] hover:text-[#4e4e4e]"
          >
            <EditIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
          </button>
        </div>

        <div className="flex items-center gap-2 text-[13px]">
          <button
            type="button"
            onClick={handleCancelChanges}
            disabled={!isEditingDetails}
            className="rounded-md px-2.5 py-1.5 text-[#2f6fe4] transition duration-200 hover:bg-[#f5f9ff] hover:text-[#205bc0]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSaveChanges}
            disabled={!isEditingDetails || !draftFileName.trim()}
            className="h-10 min-w-[154px] rounded-[2px] border border-[#4e93f5] bg-white px-5 font-medium text-[#2f6fe4] transition duration-200 hover:bg-[#f5f9ff] hover:shadow-[0_1px_2px_rgba(47,111,228,0.08)]"
          >
            Save changes
          </button>
          <button
            type="button"
            onClick={handleSubmitDocument}
            className="h-10 min-w-[114px] rounded-[2px] bg-[#1d2433] px-5 font-medium text-white transition duration-200 hover:bg-[#151b29] hover:shadow-[0_2px_10px_rgba(29,36,51,0.14)]"
          >
            Submit
          </button>
        </div>
      </section>

      <div className="min-h-0 flex-1">
        <PDFViewer
          key={viewerInstanceKey}
          source={source}
          fileName={fileName}
          initialPage={1}
          initialZoom={1.2}
          minZoom={0.75}
          maxZoom={2.5}
          showSidebar
          onLoadError={() =>
            showStatusMessage("The PDF could not be loaded. Check the source.")
          }
          onFileSelected={(file) => {
            setSource(file);
            setFileName(file.name);
            setUrlInput("");
            syncDocumentDrafts({ nextFileName: file.name });
            setIsEditingDetails(false);
            setSubmissionState("Draft");
            showStatusMessage(`Loaded ${file.name}.`);
          }}
        />
      </div>
    </main>
  );
}

function TopNavItem({ label, withChevron = false, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex h-full items-center gap-2 border-r border-[#343434] px-10 text-[13px] font-medium text-[#ececec] transition duration-200 hover:bg-white/4"
    >
      <span>{label}</span>
      {withChevron ? (
        <ChevronDownIcon
          className="h-3.5 w-3.5 shrink-0 text-[#9d9d9d]"
          aria-hidden="true"
        />
      ) : null}
    </button>
  );
}

function TopIconButton({ children, label, onClick }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      className="grid h-[52px] w-[42px] place-items-center border-l border-[#343434] text-[#9e9e9e] transition duration-200 hover:bg-white/4 hover:text-white"
    >
      {children}
    </button>
  );
}

export default App;
