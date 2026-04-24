export function clampNumber(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value))
}

export function clampPage(value, totalPages) {
  if (!totalPages) {
    return 1
  }

  const parsedValue =
    typeof value === 'number' ? value : Number.parseInt(String(value), 10)

  if (Number.isNaN(parsedValue)) {
    return 1
  }

  return clampNumber(parsedValue, 1, totalPages)
}

export function deriveFileName(source) {
  if (!source) {
    return ''
  }

  if (typeof File !== 'undefined' && source instanceof File) {
    return source.name
  }

  if (typeof source !== 'string') {
    return 'Untitled document.pdf'
  }

  try {
    const parsedUrl = new URL(source)
    const fileCandidate = parsedUrl.pathname
      .split('/')
      .filter(Boolean)
      .at(-1)

    return decodeURIComponent(fileCandidate || 'Remote document.pdf')
  } catch {
    const fallbackName = source.split('/').filter(Boolean).at(-1)
    return fallbackName || 'Remote document.pdf'
  }
}

export function formatZoomPercentage(zoom) {
  return `${Math.round(zoom * 100)}%`
}
