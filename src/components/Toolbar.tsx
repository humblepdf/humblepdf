// The toolbar (SPEC 6.2, D54): commands that change the document on the left, moving around
// in it on the right. It fits a window of half a full-HD screen (960 px).
import {
  ArrowLeft,
  ArrowRight,
  EllipsisVertical,
  File,
  FilePlus2,
  Image,
  Printer,
  Languages,
  MoveHorizontal,
  PanelLeft,
  Redo2,
  RectangleVertical,
  RotateCcw,
  RotateCw,
  Save,
  SaveAll,
  CircleHelp,
  Info,
  Layers,
  Scan,
  Search,
  Trash2,
  Undo2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useState } from "react";
import { pickAndAddFiles } from "../app/actions";
import { deleteTargets, rotateTargets, setFitOfTargets } from "../app/pageActions";
import { exportFlattened, newDocument, save, saveAs } from "../app/save";
import { printDocument } from "../app/print";
import { openFind } from "../app/findActions";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { useDocumentStore } from "../state/documentStore";
import { Divider, IconButton } from "./IconButton";
import { useInfoDialogs } from "../app/dialogs";
import { navigate, useCanNavigate } from "../state/navStore";
import { useViewStore } from "../state/viewStore";
import { LOCALE_NAMES, LOCALES, useLocaleStore, useStrings, type Locale } from "../i18n";
import { MAX_SCALE, MIN_SCALE } from "../viewer/layout";

function PageNumberInput() {
  const t = useStrings();
  const total = useDocumentStore((s) => s.doc.pages.length);
  const current = useViewStore((s) => s.currentPage);
  // Text being typed; null shows the current page.
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? String(current + 1);

  const commit = () => {
    if (draft === null) return;
    const n = Number.parseInt(draft, 10);
    if (Number.isFinite(n) && total > 0) useViewStore.getState().jumpToPage(Math.min(Math.max(n, 1), total) - 1);
    setDraft(null);
  };

  return (
    <div className="flex shrink-0 items-center gap-1.5 text-sm">
      <Input
        aria-label={t.toolbar.pageNumber}
        className="h-8 w-12 px-1 text-center"
        inputMode="numeric"
        value={total ? text : ""}
        disabled={!total}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit();
        }}
        onBlur={commit}
        data-testid="page-input"
      />
      <span className="whitespace-nowrap text-neutral-600 tabular-nums" data-testid="page-total">
        {t.toolbar.pageOf(total)}
      </span>
    </div>
  );
}

/** Back and forward through the places left by links and the page number (M19). */
function NavButtons() {
  const t = useStrings();
  const canBack = useCanNavigate("back");
  const canForward = useCanNavigate("forward");
  return (
    <>
      <IconButton label={`${t.toolbar.back} (Alt+←)`} disabled={!canBack} onClick={() => navigate("back")} testId="nav-back">
        <ArrowLeft />
      </IconButton>
      <IconButton label={`${t.toolbar.forward} (Alt+→)`} disabled={!canForward} onClick={() => navigate("forward")} testId="nav-forward">
        <ArrowRight />
      </IconButton>
    </>
  );
}

/** Seldom used: help, about and the UI language (D27). Language names are in their own language. */
function MoreMenu() {
  const t = useStrings();
  const locale = useLocaleStore((s) => s.locale);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={t.toolbar.more} title={t.toolbar.more} data-testid="more-menu">
          <EllipsisVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => useInfoDialogs.setState({ help: true })} data-testid="open-help">
          <CircleHelp />
          {t.help.open}
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={() => useInfoDialogs.setState({ about: true })} data-testid="open-about">
          <Info />
          {t.about.title}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>
          <Languages aria-hidden />
          {t.toolbar.language}
        </DropdownMenuLabel>
        <DropdownMenuRadioGroup value={locale} onValueChange={(l) => useLocaleStore.getState().setLocale(l as Locale)}>
          {LOCALES.map((l) => (
            <DropdownMenuRadioItem key={l} value={l} lang={l} data-testid={`language-${l}`}>
              {LOCALE_NAMES[l]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Fit of the image pages the page commands act on: selection, or the current page. */
function useTargetImageFit(): "a4" | "image" | "mixed" | null {
  const pages = useDocumentStore((s) => s.doc.pages);
  const selected = useDocumentStore((s) => s.selection.ids);
  const current = useViewStore((s) => s.currentPage);
  const targets = selected.size ? pages.filter((p) => selected.has(p.id)) : pages.slice(current, current + 1);
  const fits = new Set(targets.flatMap((p) => (p.imageFit ? [p.imageFit] : [])));
  if (!fits.size) return null;
  return fits.size > 1 ? "mixed" : [...fits][0];
}

export function Toolbar() {
  const t = useStrings();
  const empty = useDocumentStore((s) => s.doc.pages.length === 0);
  const canUndo = useDocumentStore((s) => s.history.past.length > 0);
  const canRedo = useDocumentStore((s) => s.history.future.length > 0);
  const imageFit = useTargetImageFit();
  const scale = useViewStore((s) => s.scale);
  const zoomMode = useViewStore((s) => s.zoomMode);
  const thumbnailsOpen = useViewStore((s) => s.thumbnailsOpen);
  const view = useViewStore.getState;

  return (
    <header className="flex h-12 shrink-0 items-center gap-0.5 border-b border-neutral-300 bg-white px-2">
      <IconButton label={t.toolbar.toggleThumbnails} pressed={thumbnailsOpen} onClick={() => view().toggleThumbnails()}>
        <PanelLeft />
      </IconButton>
      <Divider />
      <IconButton label={`${t.toolbar.newDocument} (Ctrl+N)`} onClick={() => void newDocument()} testId="new-document">
        <File />
      </IconButton>
      <Button variant="ghost" size="sm" aria-label={t.toolbar.addFiles} title={`${t.toolbar.addFiles} (Ctrl+O)`} onClick={() => void pickAndAddFiles()} data-testid="add-files">
        <FilePlus2 />
        <span className="max-[1080px]:hidden">{t.toolbar.addFiles}</span>
      </Button>
      <IconButton label={`${t.save.save} (Ctrl+S)`} disabled={empty} onClick={() => void save()} testId="save">
        <Save />
      </IconButton>
      <IconButton label={`${t.save.saveAs} (Ctrl+Shift+S)`} disabled={empty} onClick={() => void saveAs()} testId="save-as">
        <SaveAll />
      </IconButton>
      <IconButton label={t.save.flatten} disabled={empty} onClick={() => void exportFlattened()} testId="export-flattened">
        <Layers />
      </IconButton>
      <IconButton label={`${t.print.print} (Ctrl+P)`} disabled={empty} onClick={() => void printDocument()} testId="print">
        <Printer />
      </IconButton>
      <Divider />
      <IconButton label={`${t.history.undo} (Ctrl+Z)`} disabled={!canUndo} onClick={() => useDocumentStore.getState().undo()} testId="undo">
        <Undo2 />
      </IconButton>
      <IconButton label={`${t.history.redo} (Ctrl+Y)`} disabled={!canRedo} onClick={() => useDocumentStore.getState().redo()} testId="redo">
        <Redo2 />
      </IconButton>
      <Divider />
      <IconButton label={`${t.pages.rotateLeft} (Ctrl+[)`} disabled={empty} onClick={() => rotateTargets(-90)} testId="rotate-left">
        <RotateCcw />
      </IconButton>
      <IconButton label={`${t.pages.rotateRight} (Ctrl+])`} disabled={empty} onClick={() => rotateTargets(90)} testId="rotate-right">
        <RotateCw />
      </IconButton>
      <IconButton label={`${t.pages.delete} (Delete)`} disabled={empty} onClick={deleteTargets} testId="delete-pages">
        <Trash2 />
      </IconButton>
      {imageFit && (
        <div className="ml-1 flex items-center gap-0.5 rounded-md bg-neutral-100 max-[1000px]:hidden" role="group" aria-label={t.pages.imageFit}>
          <IconButton label={t.pages.fitA4} pressed={imageFit === "a4"} onClick={() => setFitOfTargets("a4")} testId="fit-a4">
            <RectangleVertical />
          </IconButton>
          <IconButton label={t.pages.fitImage} pressed={imageFit === "image"} onClick={() => setFitOfTargets("image")} testId="fit-image">
            <Image />
          </IconButton>
        </div>
      )}
      <div className="ml-auto" />
      <NavButtons />
      <PageNumberInput />
      <Divider />
      <IconButton label={t.toolbar.zoomOut} disabled={empty || scale <= MIN_SCALE} onClick={() => view().zoomStep(-1)} testId="zoom-out">
        <ZoomOut />
      </IconButton>
      <span className="w-12 shrink-0 text-center text-sm tabular-nums" aria-label={t.toolbar.zoomLevel} data-testid="zoom-level">
        {Math.round(scale * 100)}%
      </span>
      <IconButton label={t.toolbar.zoomIn} disabled={empty || scale >= MAX_SCALE} onClick={() => view().zoomStep(1)} testId="zoom-in">
        <ZoomIn />
      </IconButton>
      <IconButton label={t.toolbar.fitWidth} disabled={empty} pressed={zoomMode === "fitWidth"} onClick={() => view().setZoomMode("fitWidth")} testId="fit-width">
        <MoveHorizontal />
      </IconButton>
      <IconButton label={t.toolbar.fitPage} disabled={empty} pressed={zoomMode === "fitPage"} onClick={() => view().setZoomMode("fitPage")} testId="fit-page">
        <Scan />
      </IconButton>
      <Divider />
      <IconButton label={`${t.find.open} (Ctrl+F)`} disabled={empty} onClick={openFind} testId="open-find">
        <Search />
      </IconButton>
      <MoreMenu />
    </header>
  );
}
