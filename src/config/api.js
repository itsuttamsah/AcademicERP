// const API_URL = 'http://localhost:5000';
// export default API_URL;
const API_URL = import.meta.env.VITE_API_URL || '';

export const resolveAssetUrl = (value) => {
  if (!value || typeof value !== 'string') return '';

  const trimmed = value.trim();
  if (!trimmed) return '';

  if (trimmed.startsWith('http://') || trimmed.startsWith('https://') || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return trimmed;
  }

  // Local frontend assets stored in public directory
  if (
    trimmed.startsWith('/assets/') ||
    trimmed.startsWith('/mobile/') ||
    trimmed === '/homepage.png' ||
    trimmed === '/favicon.svg'
  ) {
    return trimmed;
  }

  if (trimmed.startsWith('/uploads/')) {
    return `${API_URL}${trimmed}`;
  }

  if (trimmed.startsWith('uploads/')) {
    return `${API_URL}/${trimmed}`;
  }

  if (trimmed.startsWith('/')) {
    return `${API_URL}${trimmed}`;
  }

  return `${API_URL}/uploads/${trimmed}`;
};

export default API_URL;