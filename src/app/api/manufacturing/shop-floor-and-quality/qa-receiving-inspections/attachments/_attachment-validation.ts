export const MAX_QA_ATTACHMENT_FILE_SIZE = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_QA_ATTACHMENT_EXTENSIONS = new Set([
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".pdf",
    ".doc",
    ".docx",
    ".xls",
    ".xlsx"
]);

export const ALLOWED_QA_ATTACHMENT_MIME_TYPES = new Set([
    "image/png",
    "image/jpeg",
    "image/jpg",
    "image/webp",
    "application/pdf",
    "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-excel",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
]);

export const ALLOWED_QA_ATTACHMENT_FORMATS_LABEL = "PNG, JPG/JPEG, WEBP, PDF, DOC/DOCX, XLS/XLSX";

export type QaAttachmentValidationResult =
    | { valid: true }
    | { valid: false; status: number; code: "FILE_EMPTY" | "FILE_TOO_LARGE" | "UNSUPPORTED_FILE_TYPE"; error: string };

function getFileExtension(fileName: string): string {
    const trimmed = fileName.trim();
    const lastDot = trimmed.lastIndexOf(".");
    if (lastDot <= 0 || lastDot === trimmed.length - 1) return "";
    return trimmed.slice(lastDot).toLowerCase();
}

function normalizeMimeType(mimeType: string | null | undefined): string {
    if (!mimeType) return "";
    return mimeType.split(";")[0].trim().toLowerCase();
}

export function validateQaAttachmentFile(file: File): QaAttachmentValidationResult {
    if (file.size <= 0) {
        return {
            valid: false,
            status: 400,
            code: "FILE_EMPTY",
            error: `File "${file.name}" is empty (0 bytes).`
        };
    }

    if (file.size > MAX_QA_ATTACHMENT_FILE_SIZE) {
        return {
            valid: false,
            status: 413,
            code: "FILE_TOO_LARGE",
            error: `File "${file.name}" exceeds the 10 MB limit (${(file.size / (1024 * 1024)).toFixed(1)} MB).`
        };
    }

    const extension = getFileExtension(file.name);
    const mimeType = normalizeMimeType(file.type);

    const hasAllowedExtension = ALLOWED_QA_ATTACHMENT_EXTENSIONS.has(extension);
    const hasAllowedMime =
        mimeType === "" ||
        mimeType === "application/octet-stream" ||
        ALLOWED_QA_ATTACHMENT_MIME_TYPES.has(mimeType);

    if (!hasAllowedExtension || !hasAllowedMime) {
        return {
            valid: false,
            status: 415,
            code: "UNSUPPORTED_FILE_TYPE",
            error: `Unsupported file type for "${file.name}". Allowed formats: ${ALLOWED_QA_ATTACHMENT_FORMATS_LABEL}.`
        };
    }

    return { valid: true };
}
