"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import {
    Paperclip,
    Upload,
    Trash2,
    FileText,
    Image as ImageIcon,
    Loader2,
    ExternalLink,
    AlertCircle,
    ChevronDown,
    ChevronUp,
    FileSpreadsheet,
    Camera,
    RefreshCw,
    RotateCcw,
    Check,
    X as CloseIcon
} from "lucide-react";
import type { QaReceivingAttachmentRecord } from "../types";
import {
    fetchQaReceivingAttachments,
    uploadQaReceivingAttachment,
    deleteQaReceivingAttachment
} from "../services/qa-api";
import { formatPhtTimestamp } from "@/modules/manufacturing-management/shared/pht-date";
import {
    validateQaAttachmentFile
} from "@/app/api/manufacturing/shop-floor-and-quality/qa-receiving-inspections/attachments/_attachment-validation";

interface QaReceivingAttachmentsProps {
    purchaseOrderId: number;
    receivingHeaderId?: number | null;
    readOnly?: boolean;
}

interface CameraAvailabilityState {
    checking: boolean;
    available: boolean;
    reason: string | null;
}

interface CapturedPhotoState {
    file: File;
    previewUrl: string;
}

const MAX_ATTACHMENTS = 20;
const CAMERA_UNAVAILABLE_TOOLTIP = "Camera unavailable or permission denied. Use Add Files instead.";
const FILE_INPUT_ACCEPT = [
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".pdf",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx",
    "image/png",
    "image/jpeg",
    "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
].join(",");

function formatFileSize(bytes: number | null | undefined): string {
    if (!bytes || bytes <= 0) return "0 B";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageMime(mime: string | null | undefined): boolean {
    if (!mime) return false;
    return mime.startsWith("image/");
}

function isSpreadsheetMime(mime: string | null | undefined, fileName: string): boolean {
    if (mime?.includes("spreadsheet") || mime?.includes("excel") || mime?.includes("csv")) return true;
    return /\.(xlsx?|csv)$/i.test(fileName);
}

export default function QaReceivingAttachments({
    purchaseOrderId,
    receivingHeaderId,
    readOnly = false
}: QaReceivingAttachmentsProps) {
    const [attachments, setAttachments] = useState<QaReceivingAttachmentRecord[]>([]);
    const [loading, setLoading] = useState(true);
    const [uploading, setUploading] = useState(false);
    const [deletingId, setDeletingId] = useState<number | null>(null);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [isCollapsed, setIsCollapsed] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Camera availability & capture states
    const [cameraAvailability, setCameraAvailability] = useState<CameraAvailabilityState>({
        checking: true,
        available: false,
        reason: null
    });
    const [cameraOpen, setCameraOpen] = useState(false);
    const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
    const [cameraStarting, setCameraStarting] = useState(false);
    const [cameraReady, setCameraReady] = useState(false);
    const [cameraError, setCameraError] = useState<string | null>(null);
    const [facingMode, setFacingMode] = useState<"environment" | "user">("environment");
    const [capturedPhoto, setCapturedPhoto] = useState<CapturedPhotoState | null>(null);
    const videoRef = useRef<HTMLVideoElement>(null);
    const cameraStreamRef = useRef<MediaStream | null>(null);
    const capturedPhotoUrlRef = useRef<string | null>(null);

    const clearCapturedPhoto = useCallback(() => {
        if (capturedPhotoUrlRef.current) {
            URL.revokeObjectURL(capturedPhotoUrlRef.current);
            capturedPhotoUrlRef.current = null;
        }
        setCapturedPhoto(null);
    }, []);

    const stopMediaTracks = useCallback(() => {
        cameraStreamRef.current?.getTracks().forEach(track => track.stop());
        cameraStreamRef.current = null;
        setCameraStream(null);
        setCameraStarting(false);
        setCameraReady(false);
    }, []);

    const closeCameraModal = useCallback(() => {
        stopMediaTracks();
        clearCapturedPhoto();
        setCameraError(null);
        setCameraOpen(false);
    }, [stopMediaTracks, clearCapturedPhoto]);

    // Verify secure context, camera hardware, and permission on load
    const checkCameraAvailability = useCallback(async () => {
        if (typeof window === "undefined" || typeof navigator === "undefined") {
            setCameraAvailability({
                checking: false,
                available: false,
                reason: CAMERA_UNAVAILABLE_TOOLTIP
            });
            return;
        }

        if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
            setCameraAvailability({
                checking: false,
                available: false,
                reason: CAMERA_UNAVAILABLE_TOOLTIP
            });
            return;
        }

        try {
            if (navigator.permissions?.query) {
                try {
                    const permStatus = await navigator.permissions.query({
                        name: "camera" as PermissionName
                    });
                    if (permStatus.state === "denied") {
                        setCameraAvailability({
                            checking: false,
                            available: false,
                            reason: CAMERA_UNAVAILABLE_TOOLTIP
                        });
                        return;
                    }
                } catch {
                    // Permissions API may not support "camera" in all browsers (e.g. Safari/Firefox)
                }
            }

            if (navigator.mediaDevices.enumerateDevices) {
                const devices = await navigator.mediaDevices.enumerateDevices();
                const hasVideoInput = devices.some(device => device.kind === "videoinput");
                if (!hasVideoInput) {
                    setCameraAvailability({
                        checking: false,
                        available: false,
                        reason: CAMERA_UNAVAILABLE_TOOLTIP
                    });
                    return;
                }
            }

            setCameraAvailability({
                checking: false,
                available: true,
                reason: null
            });
        } catch {
            setCameraAvailability({
                checking: false,
                available: false,
                reason: CAMERA_UNAVAILABLE_TOOLTIP
            });
        }
    }, []);

    useEffect(() => {
        void checkCameraAvailability();

        let permissionStatus: PermissionStatus | null = null;
        const handleChange = () => {
            void checkCameraAvailability();
        };

        if (typeof navigator !== "undefined") {
            navigator.mediaDevices?.addEventListener?.("devicechange", handleChange);
            if (navigator.permissions?.query) {
                navigator.permissions
                    .query({ name: "camera" as PermissionName })
                    .then(status => {
                        permissionStatus = status;
                        status.addEventListener?.("change", handleChange);
                    })
                    .catch(() => {
                        // Ignore unsupported permission query
                    });
            }
        }

        return () => {
            if (typeof navigator !== "undefined") {
                navigator.mediaDevices?.removeEventListener?.("devicechange", handleChange);
            }
            permissionStatus?.removeEventListener?.("change", handleChange);
        };
    }, [checkCameraAvailability]);

    useEffect(() => {
        if (!cameraOpen) return;
        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === "Escape" && !uploading) {
                closeCameraModal();
            }
        };
        window.addEventListener("keydown", handleKeyDown);
        return () => window.removeEventListener("keydown", handleKeyDown);
    }, [cameraOpen, uploading, closeCameraModal]);

    const attachStreamToVideo = useCallback((stream: MediaStream) => {
        const video = videoRef.current;
        if (!video) return;
        video.srcObject = stream;
        video.muted = true;
        const playPromise = video.play();
        if (playPromise !== undefined) {
            playPromise
                .then(() => {
                    if (video.videoWidth > 0) setCameraReady(true);
                })
                .catch(() => {
                    // Autoplay policy or video not ready; onLoadedMetadata will set cameraReady
                });
        }
    }, []);

    const requestStream = async (preferredMode: "environment" | "user"): Promise<MediaStream> => {
        if (!navigator?.mediaDevices?.getUserMedia) {
            throw new Error("Camera API not supported in this browser.");
        }
        try {
            return await navigator.mediaDevices.getUserMedia({
                video: { facingMode: { ideal: preferredMode }, width: { ideal: 1920 }, height: { ideal: 1080 } },
                audio: false
            });
        } catch {
            try {
                return await navigator.mediaDevices.getUserMedia({
                    video: { facingMode: preferredMode },
                    audio: false
                });
            } catch {
                return await navigator.mediaDevices.getUserMedia({
                    video: true,
                    audio: false
                });
            }
        }
    };

    const startCamera = async (targetFacing: "environment" | "user" = facingMode) => {
        if (readOnly || !cameraAvailability.available || attachments.length >= MAX_ATTACHMENTS) return;
        setErrorMessage(null);
        setCameraError(null);
        setCameraReady(false);
        clearCapturedPhoto();

        if (cameraStreamRef.current) {
            cameraStreamRef.current.getTracks().forEach(track => track.stop());
            cameraStreamRef.current = null;
        }

        setCameraOpen(true);
        setCameraStarting(true);

        try {
            const stream = await requestStream(targetFacing);
            cameraStreamRef.current = stream;
            setCameraStream(stream);
            attachStreamToVideo(stream);
        } catch (err) {
            const errName = err && typeof err === "object" && "name" in err ? String(err.name) : "";
            const isBlockedOrMissing =
                errName === "NotAllowedError" ||
                errName === "PermissionDeniedError" ||
                errName === "SecurityError" ||
                errName === "NotFoundError" ||
                errName === "DevicesNotFoundError";

            if (isBlockedOrMissing) {
                setCameraAvailability({
                    checking: false,
                    available: false,
                    reason: CAMERA_UNAVAILABLE_TOOLTIP
                });
            }

            closeCameraModal();
            setErrorMessage(CAMERA_UNAVAILABLE_TOOLTIP);
        } finally {
            setCameraStarting(false);
        }
    };

    const toggleFacingMode = async () => {
        const nextMode = facingMode === "environment" ? "user" : "environment";
        setFacingMode(nextMode);
        await startCamera(nextMode);
    };

    useEffect(() => {
        if (cameraStream && cameraOpen && !capturedPhoto) {
            attachStreamToVideo(cameraStream);
        }
    }, [cameraStream, cameraOpen, capturedPhoto, attachStreamToVideo]);

    useEffect(() => {
        return () => {
            cameraStreamRef.current?.getTracks().forEach(track => track.stop());
            if (capturedPhotoUrlRef.current) {
                URL.revokeObjectURL(capturedPhotoUrlRef.current);
            }
        };
    }, []);

    const capturePhoto = () => {
        const video = videoRef.current;
        if (!video || (!cameraReady && video.videoWidth <= 0)) return;

        const width = video.videoWidth || 1280;
        const height = video.videoHeight || 720;
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, width, height);

        canvas.toBlob(
            blob => {
                if (!blob) {
                    setCameraError("Failed to capture snapshot from camera.");
                    return;
                }
                const photoFile = new File([blob], `qa-inspection-photo-${Date.now()}.jpg`, {
                    type: "image/jpeg"
                });
                const validation = validateQaAttachmentFile(photoFile);
                if (!validation.valid) {
                    setCameraError(validation.error);
                    return;
                }
                clearCapturedPhoto();
                const previewUrl = URL.createObjectURL(photoFile);
                capturedPhotoUrlRef.current = previewUrl;
                setCapturedPhoto({ file: photoFile, previewUrl });
            },
            "image/jpeg",
            0.9
        );
    };

    const handleRetakePhoto = () => {
        setCameraError(null);
        clearCapturedPhoto();
        if (cameraStreamRef.current) {
            attachStreamToVideo(cameraStreamRef.current);
        } else {
            void startCamera(facingMode);
        }
    };

    const handleAttachCapturedPhoto = async () => {
        if (!capturedPhoto) return;
        const fileToUpload = capturedPhoto.file;
        const uploaded = await uploadSingleFile(fileToUpload);
        if (uploaded) {
            closeCameraModal();
        }
    };

    const uploadSingleFile = async (file: File): Promise<boolean> => {
        if (!file) return false;
        setErrorMessage(null);
        if (attachments.length >= MAX_ATTACHMENTS) {
            setErrorMessage(`Maximum limit of ${MAX_ATTACHMENTS} attachments per receipt.`);
            return false;
        }
        const validation = validateQaAttachmentFile(file);
        if (!validation.valid) {
            setErrorMessage(validation.error);
            return false;
        }
        setUploading(true);
        try {
            const record = await uploadQaReceivingAttachment({
                purchaseOrderId,
                receivingHeaderId: receivingHeaderId || null,
                file
            });
            setAttachments(prev => [record, ...prev]);
            return true;
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : "Failed to upload photo.");
            return false;
        } finally {
            setUploading(false);
        }
    };

    const loadAttachments = useCallback(async () => {
        if (!purchaseOrderId || purchaseOrderId <= 0) return;
        setLoading(true);
        setErrorMessage(null);
        try {
            const data = await fetchQaReceivingAttachments({
                purchaseOrderId,
                receivingHeaderId: receivingHeaderId || null
            });
            setAttachments(data);
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : "Failed to load attachments.");
        } finally {
            setLoading(false);
        }
    }, [purchaseOrderId, receivingHeaderId]);

    useEffect(() => {
        loadAttachments();
    }, [loadAttachments]);

    const handleFileSelect = async (files: FileList | null) => {
        if (!files || files.length === 0) return;
        setErrorMessage(null);

        const currentCount = attachments.length;
        if (currentCount + files.length > MAX_ATTACHMENTS) {
            setErrorMessage(
                `Maximum limit of ${MAX_ATTACHMENTS} attachments per receipt. You can only add ${Math.max(0, MAX_ATTACHMENTS - currentCount)} more.`
            );
            if (fileInputRef.current) fileInputRef.current.value = "";
            return;
        }

        // Validate file types and sizes before uploading
        for (let i = 0; i < files.length; i++) {
            const validation = validateQaAttachmentFile(files[i]);
            if (!validation.valid) {
                setErrorMessage(validation.error);
                if (fileInputRef.current) fileInputRef.current.value = "";
                return;
            }
        }

        setUploading(true);
        try {
            const newRecords: QaReceivingAttachmentRecord[] = [];
            for (let i = 0; i < files.length; i++) {
                const record = await uploadQaReceivingAttachment({
                    purchaseOrderId,
                    receivingHeaderId: receivingHeaderId || null,
                    file: files[i]
                });
                newRecords.push(record);
            }
            setAttachments(prev => [...newRecords, ...prev]);
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : "Failed to upload one or more files.");
        } finally {
            setUploading(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = "";
            }
        }
    };

    const handleDelete = async (id: number) => {
        if (readOnly) return;
        setDeletingId(id);
        setErrorMessage(null);
        try {
            await deleteQaReceivingAttachment(id);
            setAttachments(prev => prev.filter(att => att.id !== id));
        } catch (err) {
            setErrorMessage(err instanceof Error ? err.message : "Failed to delete attachment.");
        } finally {
            setDeletingId(null);
        }
    };

    const handleDrop = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
        if (readOnly || uploading) return;
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
            void handleFileSelect(e.dataTransfer.files);
        }
    };

    const handleDragOver = (e: React.DragEvent) => {
        e.preventDefault();
        e.stopPropagation();
    };

    const isTakePhotoDisabled =
        uploading ||
        cameraStarting ||
        cameraAvailability.checking ||
        !cameraAvailability.available ||
        attachments.length >= MAX_ATTACHMENTS;

    const takePhotoTooltip = cameraAvailability.checking
        ? "Checking camera availability..."
        : !cameraAvailability.available
            ? (cameraAvailability.reason || CAMERA_UNAVAILABLE_TOOLTIP)
            : attachments.length >= MAX_ATTACHMENTS
                ? `Maximum limit of ${MAX_ATTACHMENTS} attachments reached.`
                : "Open Camera to capture inspection photo";

    return (
        <div className="mx-4 mt-4 rounded-xl border border-border bg-card overflow-hidden shadow-xs">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b bg-muted/20">
                <div className="flex items-center gap-2">
                    <Paperclip className="h-4 w-4 text-primary" />
                    <div>
                        <h4 className="text-xs font-bold text-foreground flex items-center gap-2">
                            Inspection & Delivery Attachments
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                                {attachments.length} / {MAX_ATTACHMENTS}
                            </span>
                        </h4>
                        <p className="text-[10px] text-muted-foreground">
                            Upload photos of delivered cargo, supplier documents, or inspection evidence (up to 10 MB each).
                        </p>
                    </div>
                </div>

                <div className="flex items-center gap-2">
                    {!readOnly && (
                        <>
                            {/* Hidden file input for multi-file upload */}
                            <input
                                ref={fileInputRef}
                                type="file"
                                accept={FILE_INPUT_ACCEPT}
                                multiple
                                disabled={readOnly || uploading || attachments.length >= MAX_ATTACHMENTS}
                                className="sr-only"
                                onChange={e => void handleFileSelect(e.target.files)}
                            />

                            <span title={takePhotoTooltip} className="inline-flex">
                                <button
                                    type="button"
                                    onClick={() => void startCamera()}
                                    disabled={isTakePhotoDisabled}
                                    className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-all ${
                                        isTakePhotoDisabled
                                            ? "opacity-50 cursor-not-allowed bg-muted text-muted-foreground"
                                            : "bg-background text-foreground hover:bg-muted/80 shadow-xs cursor-pointer"
                                    }`}
                                    title={takePhotoTooltip}
                                >
                                    <Camera className="h-3.5 w-3.5 text-primary" />
                                    <span>{cameraStarting ? "Opening..." : "Take Photo"}</span>
                                </button>
                            </span>

                            <button
                                type="button"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={uploading || attachments.length >= MAX_ATTACHMENTS}
                                className={`h-8 px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 border transition-all ${
                                    uploading || attachments.length >= MAX_ATTACHMENTS
                                        ? "opacity-50 cursor-not-allowed bg-muted text-muted-foreground"
                                        : "bg-primary text-primary-foreground hover:bg-primary/90 cursor-pointer shadow-xs"
                                }`}
                            >
                                {uploading ? (
                                    <>
                                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        <span>Uploading...</span>
                                    </>
                                ) : (
                                    <>
                                        <Upload className="h-3.5 w-3.5" />
                                        <span>Add Files</span>
                                    </>
                                )}
                            </button>
                        </>
                    )}

                    <button
                        type="button"
                        onClick={() => setIsCollapsed(!isCollapsed)}
                        className="h-8 w-8 rounded-lg border flex items-center justify-center text-muted-foreground hover:bg-muted transition-colors"
                        title={isCollapsed ? "Expand section" : "Collapse section"}
                    >
                        {isCollapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
                    </button>
                </div>
            </div>

            {!isCollapsed && (
                <div className="p-4 space-y-3">
                    {/* Error Notice */}
                    {errorMessage && (
                        <div
                            role="alert"
                            className="flex items-center gap-2 p-2.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-700 text-xs font-semibold"
                        >
                            <AlertCircle className="h-4 w-4 shrink-0 text-red-600" />
                            <span>{errorMessage}</span>
                        </div>
                    )}

                    {/* Drag and Drop Box (only when editable) */}
                    {!readOnly && attachments.length < MAX_ATTACHMENTS && (
                        <div
                            onDrop={handleDrop}
                            onDragOver={handleDragOver}
                            className="border-2 border-dashed border-border/80 hover:border-primary/50 transition-colors rounded-xl p-4 text-center bg-muted/10 flex flex-col items-center justify-center gap-1 cursor-pointer"
                            onClick={() => fileInputRef.current?.click()}
                        >
                            <Upload className="h-6 w-6 text-muted-foreground mb-0.5" />
                            <p className="text-xs font-semibold text-foreground">
                                Drag & drop files here, or <span className="text-primary hover:underline">browse</span>
                            </p>
                            <p className="text-[10px] text-muted-foreground">
                                Supports images (PNG, JPG, WEBP) and documents (PDF, Word, Excel). Max 10 MB per file.
                            </p>
                        </div>
                    )}

                    {/* Content / List */}
                    {loading ? (
                        <div className="py-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
                            <Loader2 className="h-4 w-4 animate-spin text-primary" />
                            <span>Loading attachments...</span>
                        </div>
                    ) : attachments.length === 0 ? (
                        <div className="py-6 text-center text-xs text-muted-foreground border border-dashed rounded-lg">
                            No files or photos attached to this receipt.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {attachments.map(attachment => {
                                const isImg = isImageMime(attachment.mime_type);
                                const isSheet = isSpreadsheetMime(attachment.mime_type, attachment.file_name);
                                const fileUrl = `/api/manufacturing/files?id=${encodeURIComponent(attachment.directus_file_id)}`;
                                const isDeleting = deletingId === attachment.id;

                                return (
                                    <div
                                        key={attachment.id}
                                        className="flex items-center justify-between gap-2.5 p-2.5 rounded-lg border bg-background hover:bg-muted/30 transition-all text-xs"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <div className="h-9 w-9 rounded-md bg-muted/50 border flex items-center justify-center shrink-0">
                                                {isImg ? (
                                                    <ImageIcon className="h-4 w-4 text-emerald-600" />
                                                ) : isSheet ? (
                                                    <FileSpreadsheet className="h-4 w-4 text-blue-600" />
                                                ) : (
                                                    <FileText className="h-4 w-4 text-primary" />
                                                )}
                                            </div>

                                            <div className="min-w-0">
                                                <a
                                                    href={fileUrl}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="font-semibold text-foreground truncate block hover:underline hover:text-primary flex items-center gap-1"
                                                    title={attachment.file_name}
                                                >
                                                    <span className="truncate">{attachment.file_name}</span>
                                                    <ExternalLink className="h-3 w-3 shrink-0 opacity-60" />
                                                </a>
                                                <div className="text-[10px] text-muted-foreground flex items-center gap-1.5 mt-0.5">
                                                    <span>{formatFileSize(attachment.file_size)}</span>
                                                    <span>·</span>
                                                    <span>{attachment.created_at ? formatPhtTimestamp(attachment.created_at) : "PHT"}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {!readOnly && (
                                            <button
                                                type="button"
                                                onClick={() => void handleDelete(attachment.id)}
                                                disabled={isDeleting}
                                                className="h-7 w-7 rounded-md border text-red-600 hover:bg-red-500/10 flex items-center justify-center transition-colors shrink-0"
                                                title={`Delete ${attachment.file_name}`}
                                                aria-label={`Delete ${attachment.file_name}`}
                                            >
                                                {isDeleting ? (
                                                    <Loader2 className="h-3 w-3 animate-spin" />
                                                ) : (
                                                    <Trash2 className="h-3.5 w-3.5" />
                                                )}
                                            </button>
                                        )}
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* In-App Live Camera Capture Modal */}
            {cameraOpen && (
                <div
                    className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Live Camera Capture"
                >
                    <div className="w-full max-w-2xl rounded-xl border border-white/15 bg-zinc-950 p-4 text-white shadow-2xl space-y-3">
                        <div className="flex items-center justify-between pb-2 border-b border-white/10">
                            <div className="flex items-center gap-2">
                                <Camera className="h-4 w-4 text-primary" />
                                <span className="text-sm font-bold">
                                    {capturedPhoto ? "Review Captured Photo" : "Live Camera · Inspection Snapshot"}
                                </span>
                            </div>
                            <div className="flex items-center gap-1.5">
                                {!capturedPhoto && (
                                    <button
                                        type="button"
                                        onClick={() => void toggleFacingMode()}
                                        disabled={cameraStarting}
                                        className="rounded-md px-2.5 py-1 hover:bg-white/10 text-white/80 hover:text-white text-xs flex items-center gap-1 border border-white/15"
                                        title="Switch Camera (Front / Back)"
                                    >
                                        <RefreshCw className={`h-3.5 w-3.5 ${cameraStarting ? "animate-spin" : ""}`} />
                                        <span>Flip</span>
                                    </button>
                                )}
                                <button
                                    type="button"
                                    onClick={closeCameraModal}
                                    disabled={uploading}
                                    className="rounded-md p-1.5 hover:bg-white/10 text-white/70 hover:text-white disabled:opacity-50"
                                    aria-label="Close camera modal"
                                >
                                    <CloseIcon className="h-4 w-4" />
                                </button>
                            </div>
                        </div>

                        {cameraError && (
                            <p className="text-xs font-semibold text-red-400" role="alert">
                                {cameraError}
                            </p>
                        )}

                        <div className="relative aspect-video w-full max-h-[60vh] bg-black rounded-lg overflow-hidden flex items-center justify-center">
                            {capturedPhoto ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                    src={capturedPhoto.previewUrl}
                                    alt="Captured inspection snapshot"
                                    className="w-full h-full object-contain"
                                />
                            ) : (
                                <>
                                    <video
                                        ref={el => {
                                            videoRef.current = el;
                                            if (el && cameraStream && el.srcObject !== cameraStream) {
                                                attachStreamToVideo(cameraStream);
                                            }
                                        }}
                                        playsInline
                                        autoPlay
                                        muted
                                        onLoadedMetadata={() => setCameraReady(true)}
                                        onCanPlay={() => setCameraReady(true)}
                                        className="w-full h-full object-contain"
                                    />
                                    {!cameraReady && !cameraError && (
                                        <div className="absolute inset-0 flex items-center justify-center gap-2 text-xs text-white/70">
                                            <Loader2 className="h-5 w-5 animate-spin text-primary" />
                                            <span>Initializing camera...</span>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1">
                            {capturedPhoto ? (
                                <>
                                    <button
                                        type="button"
                                        onClick={handleRetakePhoto}
                                        disabled={uploading}
                                        className="px-3.5 py-2 rounded-lg border border-white/20 text-xs font-semibold hover:bg-white/10 inline-flex items-center gap-1.5 disabled:opacity-50"
                                    >
                                        <RotateCcw className="h-3.5 w-3.5" />
                                        <span>Retake</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => void handleAttachCapturedPhoto()}
                                        disabled={uploading}
                                        className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                                    >
                                        {uploading ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                            <Check className="h-3.5 w-3.5" />
                                        )}
                                        <span>{uploading ? "Attaching..." : "Attach Photo"}</span>
                                    </button>
                                </>
                            ) : (
                                <>
                                    <button
                                        type="button"
                                        onClick={closeCameraModal}
                                        className="px-3.5 py-2 rounded-lg border border-white/20 text-xs font-semibold hover:bg-white/10"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="button"
                                        onClick={capturePhoto}
                                        disabled={!cameraReady || cameraStarting}
                                        className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50"
                                    >
                                        <Camera className="h-3.5 w-3.5" />
                                        <span>Capture</span>
                                    </button>
                                </>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
