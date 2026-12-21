import { DOMPurify as DOMPurify } from '../lib/vendor.js';

const ALLOWED_TAGS = ['p', 'br', 'strong', 'b', 'em', 'i', 'u', 's', 'ul', 'ol', 'li', 'h1', 'h2', 'h3', 'a', 'img', 'blockquote'];
const ALLOWED_ATTR = ['href', 'target', 'rel', 'src', 'alt'];

export function cleanRichText(value) {
  if (typeof value !== 'string' || value.length === 0) return '';
  return DOMPurify.sanitize(value, {
    ALLOWED_TAGS,
    ALLOWED_ATTR,
    ALLOW_DATA_ATTR: false,
  });
}
