/*
 * Checks images chosen for a repair request. Pure, so the form and tests
 * share it. These checks help the customer only: the server must verify the
 * real file type and size, re-encode images and store them outside the web root.
 */
import { ATTACHMENT_LIMITS } from '../config/care.js';

export const formatBytes = bytes => (bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`);

const sameFile = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/**
 * @param existing files already attached
 * @param incoming newly chosen files
 * @returns {{ accepted: File[], rejected: { name: string, reason: string }[] }}
 */
export function checkAttachments(existing, incoming, limits = ATTACHMENT_LIMITS) {
  const accepted = [];
  const rejected = [];
  const types = Object.values(limits.types).join(', ');
  for (const file of incoming) {
    let reason = null;
    if (!(file.type in limits.types)) reason = `is not a supported image. Use ${types}.`;
    else if (!file.size) reason = 'is empty.';
    else if (file.size > limits.maxBytes) reason = `is larger than ${formatBytes(limits.maxBytes)}.`;
    else if ([...existing, ...accepted].some(other => sameFile(other, file))) reason = 'is already attached.';
    else if (existing.length + accepted.length >= limits.maxFiles) reason = `was not added. You can attach up to ${limits.maxFiles} images.`;
    if (reason) rejected.push({ name: file.name, reason });
    else accepted.push(file);
  }
  return { accepted, rejected };
}
