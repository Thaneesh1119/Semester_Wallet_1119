"use client";

import React, { useState } from "react";
import { Download, FolderPlus, Lock, Share2, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/layout/AppShell";
import { useApp } from "@/components/providers/AppProvider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { getFileBlob, saveFileBlob } from "@/lib/offline/db";
import { downloadBlob, formatBytes, formatDate, generateId } from "@/lib/utils";
import type { PrivateDocItem } from "@/lib/types";

export default function PersonalWalletPage() {
  const { privateDocs, folders, upsertItem, deleteItem } = useApp();
  const [activeFolder, setActiveFolder] = useState<string>("all");
  const [folderName, setFolderName] = useState("");
  const [docType, setDocType] = useState("certificate");
  const [search, setSearch] = useState("");

  const totalBytes = privateDocs.reduce((s, d) => s + d.fileSizeBytes, 0);
  const quotaBytes = (Number(process.env.NEXT_PUBLIC_PERSONAL_STORAGE_QUOTA_MB) || 500) * 1024 * 1024;

  const createFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    await upsertItem("folders", {
      id: generateId(),
      name: folderName.trim(),
      color: "#790B13",
      createdAt: new Date().toISOString(),
    });
    setFolderName("");
    toast.success("Created private folder.");
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    const blobId = `priv-${generateId()}`;
    await saveFileBlob(blobId, f, f.name, f.type || "application/octet-stream");
    const doc: PrivateDocItem = {
      id: generateId(),
      folderId: activeFolder === "all" ? null : activeFolder,
      title: f.name.replace(/\.[^/.]+$/, ""),
      docType,
      fileName: f.name,
      fileType: f.type || "application/octet-stream",
      fileSizeBytes: f.size,
      blobId,
      isFavourite: false,
      sharePermission: "none",
      createdAt: new Date().toISOString(),
    };
    await upsertItem("privateDocs", doc);
    toast.success(`Stored "${doc.title}" in your private vault.`);
    e.target.value = "";
  };

  const handleDownload = async (doc: PrivateDocItem) => {
    const rec = await getFileBlob(doc.blobId);
    if (!rec) {
      toast.error("File not found in local IndexedDB vault.");
      return;
    }
    downloadBlob(rec.blob, doc.fileName);
  };

  const generateExpiringLink = async (doc: PrivateDocItem) => {
    const token = generateId().slice(0, 16);
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    await upsertItem("privateDocs", {
      ...doc,
      shareToken: token,
      shareExpiresAt: expires,
      sharePermission: "view",
    });
    toast.success("Created 24-hour expiring link metadata. Configure Supabase Storage signed URLs for cross-device public sharing.");
  };

  const visible = privateDocs
    .filter((d) => (activeFolder === "all" ? true : activeFolder === "fav" ? d.isFavourite : d.folderId === activeFolder))
    .filter((d) => (search.trim() ? d.title.toLowerCase().includes(search.trim().toLowerCase()) : true));

  return (
    <AppShell>
      <div className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.24em] text-champagne flex items-center gap-1.5">
              <Lock className="h-3.5 w-3.5" /> Strictly Private • Owner-Only Access
            </p>
            <h1 className="mt-1 font-display text-4xl sm:text-5xl uppercase tracking-wide embossed-text">
              Personal Document Wallet
            </h1>
          </div>
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-2xl bg-ivory-200 px-5 py-2.5 text-sm font-semibold text-burgundy-900 hover:bg-ivory-100">
            <Upload className="h-4 w-4" /> Store Private Document
            <input type="file" className="hidden" onChange={handleUpload} />
          </label>
        </div>

        <Card>
          <CardContent className="p-4 space-y-2">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Personal Vault Storage Used</span>
              <span className="text-champagne font-medium">
                {formatBytes(totalBytes)} / {formatBytes(quotaBytes)}
              </span>
            </div>
            <div className="h-2 rounded-full bg-secondary overflow-hidden">
              <div
                className="h-full bg-champagne transition-all"
                style={{ width: `${Math.min(100, (totalBytes / quotaBytes) * 100)}%` }}
              />
            </div>
          </CardContent>
        </Card>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-3 space-y-3">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Folders</CardTitle>
              </CardHeader>
              <CardContent className="space-y-1.5 text-xs">
                <button
                  type="button"
                  onClick={() => setActiveFolder("all")}
                  className={`w-full text-left rounded-lg px-3 py-2 ${activeFolder === "all" ? "bg-primary text-ivory-200" : "hover:bg-secondary"}`}
                >
                  All Documents ({privateDocs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setActiveFolder("fav")}
                  className={`w-full text-left rounded-lg px-3 py-2 ${activeFolder === "fav" ? "bg-primary text-ivory-200" : "hover:bg-secondary"}`}
                >
                  Favourites ({privateDocs.filter((d) => d.isFavourite).length})
                </button>
                {folders.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setActiveFolder(f.id)}
                    className={`w-full text-left rounded-lg px-3 py-2 truncate ${activeFolder === f.id ? "bg-primary text-ivory-200" : "hover:bg-secondary"}`}
                  >
                    {f.name}
                  </button>
                ))}
                <form onSubmit={createFolder} className="pt-2 flex gap-1.5">
                  <Input
                    value={folderName}
                    onChange={(e) => setFolderName(e.target.value)}
                    placeholder="New folder"
                    className="h-8 text-xs"
                  />
                  <Button type="submit" size="sm" variant="outline" className="px-2">
                    <FolderPlus className="h-3.5 w-3.5" />
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Next Upload Type</CardTitle>
              </CardHeader>
              <CardContent>
                <select
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  className="h-9 w-full rounded-lg border border-input bg-card px-2.5 text-xs"
                >
                  <option value="certificate">Certificate</option>
                  <option value="marksheet">Marksheet</option>
                  <option value="internship">Internship Certificate</option>
                  <option value="workshop">Workshop Certificate</option>
                  <option value="competition">Competition Certificate</option>
                  <option value="resume">Resume</option>
                  <option value="project_report">Project Report</option>
                </select>
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-9 space-y-4">
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your private vault..."
            />

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visible.length > 0 ? (
                visible.map((doc) => (
                  <Card key={doc.id}>
                    <CardHeader className="pb-2 flex flex-row items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Badge variant="champagne" className="capitalize mb-1.5">
                          {doc.docType.replace("_", " ")}
                        </Badge>
                        <CardTitle className="text-base truncate">{doc.title}</CardTitle>
                        <CardDescription>
                          {doc.fileName} • {formatBytes(doc.fileSizeBytes)} • {formatDate(doc.createdAt)}
                        </CardDescription>
                      </div>
                      <button
                        type="button"
                        onClick={() => upsertItem("privateDocs", { ...doc, isFavourite: !doc.isFavourite })}
                        aria-label="Favourite document"
                      >
                        <Star className={`h-4 w-4 ${doc.isFavourite ? "fill-champagne text-champagne" : "text-muted-foreground"}`} />
                      </button>
                    </CardHeader>
                    <CardContent className="space-y-3">
                      {doc.shareToken && doc.shareExpiresAt && (
                        <p className="text-[11px] text-emerald-300">
                          Expiring share ({doc.sharePermission}) valid until {formatDate(doc.shareExpiresAt)}
                        </p>
                      )}
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="ivory" onClick={() => handleDownload(doc)}>
                          <Download className="h-3.5 w-3.5" /> Download
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => generateExpiringLink(doc)}>
                          <Share2 className="h-3.5 w-3.5" /> 24h Share Link
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => deleteItem("privateDocs", doc.id)}>
                          <Trash2 className="h-3.5 w-3.5 text-rose-300" />
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))
              ) : (
                <Card className="md:col-span-2 border-dashed">
                  <CardContent className="p-10 text-center text-sm text-muted-foreground">
                    Your personal vault is empty. Store marksheets, internship certificates, and resumes safely here.
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
