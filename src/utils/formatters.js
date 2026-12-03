/**
 * Formats a YYYY-MM-DD date string according to system configuration.
 * @param {string} dateStr - Date in YYYY-MM-DD format
 * @param {object} config - School configuration object { date_format, date_separator }
 */
export const formatDate = (dateStr, config) => {
  if (!dateStr || typeof dateStr !== 'string') return '';
  
  // Ensure we have a YYYY-MM-DD string
  const parts = dateStr.includes('-') ? dateStr.split('-') : 
                dateStr.includes('/') ? dateStr.split('/') : 
                dateStr.includes('.') ? dateStr.split('.') : null;
                
  if (!parts || parts.length < 3) return dateStr;
  
  const [y, m, d] = parts;
  const format = config?.date_format || 'YYYY-MM-DD';
  const sep = config?.date_separator || '-';
  
  // Use the system separator for the output
  let out = format;
  
  // Replace components
  out = out.replace('YYYY', y).replace('MM', m).replace('DD', d);
  
  // Ensure the separator matches the config (replacing common ones)
  return out.replace(/[-/.]/g, sep);
};

/**
 * Normalizes any date string back to YYYY-MM-DD for database storage.
 */
export const normalizeDate = (dateStr) => {
  if (!dateStr || typeof dateStr !== 'string') return '';
  
  // If it's an ISO string (contains T), take only the date part
  const cleanDate = dateStr.includes('T') ? dateStr.split('T')[0] : dateStr;
  
  const parts = cleanDate.split(/[-/.]/);
  if (parts.length < 3) return cleanDate;
  
  // Identify year (4 digits)
  let y, m, d;
  if (parts[0].length === 4) {
    [y, m, d] = parts;
  } else if (parts[2].length === 4) {
    [d, m, y] = parts;
  } else {
    // Default fallback
    [y, m, d] = parts;
  }
  
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};
