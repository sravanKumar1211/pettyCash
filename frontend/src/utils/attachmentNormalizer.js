/**
 * Safely normalizes inconsistent attachment data formats (null, undefined,
 * JSON string, single filename/URL string, array, single object) into a consistent array.
 * 
 * @param {*} val - The attachment/supportingDocs value to normalize.
 * @returns {Array} - Always returns an array.
 */
export const normalizeAttachments = (val) => {
  if (val === null || val === undefined) {
    return [];
  }

  if (Array.isArray(val)) {
    return val;
  }

  // If it's a string, try to parse it as JSON or treat it as single URL
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          return parsed;
        }
        if (parsed && typeof parsed === 'object') {
          return [parsed];
        }
      } catch (err) {
        // Fallback to treating as a regular string URL
      }
    }

    if (trimmed === '' || trimmed === 'null' || trimmed === '[]' || trimmed === '{}') {
      return [];
    }

    return [trimmed];
  }

  if (typeof val === 'object') {
    return [val];
  }

  return [];
};

export default normalizeAttachments;
