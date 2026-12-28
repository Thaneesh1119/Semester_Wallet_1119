"use client";

import React, { useState } from "react";
import { PDFDocument, degrees } from "pdf-lib";
import { Download, FileText, Layers, LayoutGrid, RotateCw, Scissors } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useWebTransition } from "@/components/web/WebTransitionProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { downloadBlob } from "@/lib/utils";

type PdfTab = "merge" | "split" | "rotate" | "a4-layout";

export default function PdfToolsPage() {
  const { triggerWebPulse } = useWebTransition();
  const [tab, setTab] = useState<PdfTab>("merge");
  const [busy, setBusy] = useState(false);

  // Merge state
  const [mergeFiles, setMergeFiles] = useState<File[]>([]);

  // Split / Rotate state
  const [singleFile, setSingleFile] = useState<File | null>(null);
  const [pageRange, setPageRange] = useState("1");
  const [rotationDeg, setRotationDeg] = useState(90);

  // A4 Diagram / Image Sheet Builder state
  const [sheetImages, setSheetImages] = useState<File[]>([]);
  const [perPage, setPerPage] = useState(4);
  const [marginPt, setMarginPt] = useState(28);
  const [gapPt, setGapPt] = useState(14);
  const [sizePreset, setSizePreset] = useState<"small" | "medium" | "large">("medium");

  const runMerge = async () => {
    if (mergeFiles.length < 2) {
      toast.error("Select at least 2 PDF files to merge.");
      return;
    }
    setBusy(true);
    try {
      const merged = await PDFDocument.create();
      for (const f of mergeFiles) {
        const bytes = await f.arrayBuffer();
        const doc = await PDFDocument.load(bytes);
        const copied = await merged.copyPages(doc, doc.getPageIndices());
        copied.forEach((p) => merged.addPage(p));
      }
      const out = await merged.save();
      triggerWebPulse("Merging PDFs", "download");
      downloadBlob(new Blob([new Uint8Array(out)], { type: "application/pdf" }), "semester-wallet-merged.pdf");
      toast.success(`Merged ${mergeFiles.length} PDFs (${merged.getPageCount()} pages).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to merge PDFs.");
    } finally {
      setBusy(false);
    }
  };

  const runSplit = async () => {
    if (!singleFile) {
      toast.error("Choose a PDF file first.");
      return;
    }
    setBusy(true);
    try {
      const bytes = await singleFile.arrayBuffer();
      const src = await PDFDocument.load(bytes);
      const maxPage = src.getPageCount();
      const indices = new Set<number>();
      for (const token of pageRange.split(",")) {
        const clean = token.trim();
        if (clean.includes("-")) {
          const [a, b] = clean.split("-").map((n) => parseInt(n.trim(), 10));
          if (Number.isFinite(a) && Number.isFinite(b)) {
            for (let p = Math.max(1, a); p <= Math.min(maxPage, b); p++) indices.add(p - 1);
          }
        } else {
          const p = parseInt(clean, 10);
          if (Number.isFinite(p) && p >= 1 && p <= maxPage) indices.add(p - 1);
        }
      }
      if (indices.size === 0) {
        toast.error(`Enter valid page numbers between 1 and ${maxPage}.`);
        return;
      }
      const outDoc = await PDFDocument.create();
      const copied = await outDoc.copyPages(src, Array.from(indices).sort((a, b) => a - b));
      copied.forEach((p) => outDoc.addPage(p));
      const out = await outDoc.save();
      downloadBlob(new Blob([new Uint8Array(out)], { type: "application/pdf" }), "semester-wallet-selected-pages.pdf");
      toast.success(`Extracted ${copied.length} page(s).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to split PDF.");
    } finally {
      setBusy(false);
    }
  };

  const runRotate = async () => {
    if (!singleFile) {
      toast.error("Choose a PDF file first.");
      return;
    }
    setBusy(true);
    try {
      const doc = await PDFDocument.load(await singleFile.arrayBuffer());
      doc.getPages().forEach((p) => p.setRotation(degrees((p.getRotation().angle + rotationDeg) % 360)));
      const out = await doc.save();
      downloadBlob(new Blob([new Uint8Array(out)], { type: "application/pdf" }), "semester-wallet-rotated.pdf");
      toast.success(`Rotated all pages by ${rotationDeg}°.`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to rotate PDF.");
    } finally {
      setBusy(false);
    }
  };

  const runA4Builder = async () => {
    if (sheetImages.length === 0) {
      toast.error("Select one or more JPG/PNG diagrams or observation tables.");
      return;
    }
    setBusy(true);
    try {
      const pdf = await PDFDocument.create();
      // A4 size in PDF points (595.28 x 841.89)
      const A4_W = 595.28;
      const A4_H = 841.89;
      const cols = perPage <= 1 ? 1 : perPage <= 2 ? 1 : 2;
      const rows = Math.ceil(perPage / cols);
      const scaleFactor = sizePreset === "small" ? 0.78 : sizePreset === "large" ? 1 : 0.9;

      const usableW = A4_W - marginPt * 2 - gapPt * (cols - 1);
      const usableH = A4_H - marginPt * 2 - gapPt * (rows - 1);
      const cellW = usableW / cols;
      const cellH = usableH / rows;

      for (let i = 0; i < sheetImages.length; i += perPage) {
        const page = pdf.addPage([A4_W, A4_H]);
        const slice = sheetImages.slice(i, i + perPage);
        for (let j = 0; j < slice.length; j++) {
          const f = slice[j];
          const bytes = await f.arrayBuffer();
          const img = f.type.includes("png") ? await pdf.embedPng(bytes) : await pdf.embedJpg(bytes);
          const col = j % cols;
          const row = Math.floor(j / cols);

          const maxW = cellW * scaleFactor;
          const maxH = cellH * scaleFactor;
          const ratio = Math.min(maxW / img.width, maxH / img.height);
          const drawW = img.width * ratio;
          const drawH = img.height * ratio;

          const x = marginPt + col * (cellW + gapPt) + (cellW - drawW) / 2;
          const y = A4_H - marginPt - (row + 1) * cellH - row * gapPt + (cellH - drawH) / 2;

          page.drawImage(img, { x, y, width: drawW, height: drawH });
        }
      }

      const out = await pdf.save();
      triggerWebPulse("Generating A4 Print Sheet", "download");
      downloadBlob(new Blob([new Uint8Array(out)], { type: "application/pdf" }), "semester-wallet-a4-sheet.pdf");
      toast.success(`Generated ${pdf.getPageCount()} print-ready A4 page(s).`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to build A4 PDF (use JPG or PNG images).");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <p className="text-xs uppercase tracking-[0.24em] text-champagne">
            100% Client-Side • Powered by pdf-lib (Works Offline)
          </p>
          <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
            Smart PDF &amp; Print Tools
          </h1>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "merge", label: "Merge PDFs", icon: Layers },
            { id: "split", label: "Extract / Split Pages", icon: Scissors },
            { id: "rotate", label: "Rotate Pages", icon: RotateCw },
            { id: "a4-layout", label: "A4 Diagram Sheet Builder", icon: LayoutGrid },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id as PdfTab)}
                className={`inline-flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-medium transition-colors ${
                  tab === t.id
                    ? "bg-primary text-ivory-200 border-ivory-200/25"
                    : "border-border bg-card text-muted-foreground hover:text-foreground"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {t.label}
              </button>
            );
          })}
        </div>

        {tab === "merge" && (
          <Card>
            <CardHeader>
              <CardTitle>Merge Multiple PDFs</CardTitle>
              <CardDescription>
                Combine lecture notes, lab sheets, and question papers privately inside your browser — files never leave your device.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                type="file"
                accept=".pdf"
                multiple
                onChange={(e) => setMergeFiles(Array.from(e.target.files || []))}
              />
              {mergeFiles.length > 0 && (
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {mergeFiles.map((f, i) => (
                    <li key={i} className="flex items-center gap-2">
                      <FileText className="h-3.5 w-3.5 text-champagne" /> {i + 1}. {f.name}
                    </li>
                  ))}
                </ul>
              )}
              <Button variant="ivory" onClick={runMerge} disabled={busy}>
                <Download className="h-4 w-4" /> {busy ? "Merging..." : "Merge & Download PDF"}
              </Button>
            </CardContent>
          </Card>
        )}

        {tab === "split" && (
          <Card>
            <CardHeader>
              <CardTitle>Extract &amp; Rearrange Pages</CardTitle>
              <CardDescription>
                Example: <code className="font-mono">1-3, 5, 7</code> keeps those pages in order.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input type="file" accept=".pdf" onChange={(e) => setSingleFile(e.target.files?.[0] || null)} />
              <div className="space-y-1.5 max-w-xs">
                <Label htmlFor="page-range">Pages to Extract</Label>
                <Input id="page-range" value={pageRange} onChange={(e) => setPageRange(e.target.value)} placeholder="1-3, 5" />
              </div>
              <Button variant="ivory" onClick={runSplit} disabled={busy}>
                <Download className="h-4 w-4" /> {busy ? "Processing..." : "Extract & Download"}
              </Button>
            </CardContent>
          </Card>
        )}

        {tab === "rotate" && (
          <Card>
            <CardHeader>
              <CardTitle>Rotate PDF Pages</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input type="file" accept=".pdf" onChange={(e) => setSingleFile(e.target.files?.[0] || null)} />
              <div className="space-y-1.5 max-w-xs">
                <Label>Rotation Angle</Label>
                <select
                  value={rotationDeg}
                  onChange={(e) => setRotationDeg(Number(e.target.value))}
                  className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm"
                >
                  <option value={90}>90° Clockwise</option>
                  <option value={180}>180° Upside Down</option>
                  <option value={270}>270° Counter-Clockwise</option>
                </select>
              </div>
              <Button variant="ivory" onClick={runRotate} disabled={busy}>
                <Download className="h-4 w-4" /> {busy ? "Rotating..." : "Rotate & Download"}
              </Button>
            </CardContent>
          </Card>
        )}

        {tab === "a4-layout" && (
          <Card>
            <CardHeader>
              <CardTitle>A4 Diagram &amp; Observation Table Sheet Builder</CardTitle>
              <CardDescription>
                Arrange 1–4 lab diagrams or observation tables neatly on printable A4 sheets with adjustable margins and spacing while preserving label clarity.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Input
                type="file"
                accept="image/png,image/jpeg"
                multiple
                onChange={(e) => setSheetImages(Array.from(e.target.files || []))}
              />
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="space-y-1.5">
                  <Label>Images per Page</Label>
                  <select value={perPage} onChange={(e) => setPerPage(Number(e.target.value))} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm">
                    <option value={1}>1 per page</option>
                    <option value={2}>2 per page</option>
                    <option value={3}>3 per page</option>
                    <option value={4}>4 per page</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Image Size</Label>
                  <select value={sizePreset} onChange={(e) => setSizePreset(e.target.value as typeof sizePreset)} className="h-11 w-full rounded-xl border border-input bg-card px-3 text-sm">
                    <option value="small">Small</option>
                    <option value="medium">Medium</option>
                    <option value="large">Large</option>
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label>Margins (pt)</Label>
                  <Input type="number" min={8} max={80} value={marginPt} onChange={(e) => setMarginPt(Number(e.target.value))} />
                </div>
                <div className="space-y-1.5">
                  <Label>Spacing (pt)</Label>
                  <Input type="number" min={4} max={48} value={gapPt} onChange={(e) => setGapPt(Number(e.target.value))} />
                </div>
              </div>
              <Button variant="ivory" onClick={runA4Builder} disabled={busy}>
                <Download className="h-4 w-4" /> {busy ? "Building A4 PDF..." : `Generate A4 PDF (${sheetImages.length} image(s))`}
              </Button>
            </CardContent>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
