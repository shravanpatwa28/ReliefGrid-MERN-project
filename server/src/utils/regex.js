/**
 * Escapes special RegExp metacharacters from user-provided search strings
 * to prevent invalid regex errors or unintended pattern matching in MongoDB.
 */
function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = { escapeRegex };
