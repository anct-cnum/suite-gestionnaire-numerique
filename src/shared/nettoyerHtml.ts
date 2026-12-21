import sanitize from 'sanitize-html'

import { sanitizeDefaultOptions } from './sanitizeDefaultOptions'

export function nettoyerHtml(contenu: string): string {
  return sanitize(contenu, sanitizeDefaultOptions)
}
