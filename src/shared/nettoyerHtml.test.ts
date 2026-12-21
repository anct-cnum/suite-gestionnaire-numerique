import { describe, expect, it } from 'vitest'

import { nettoyerHtml } from './nettoyerHtml'

describe('nettoyer un contenu HTML saisi dans l’éditeur de texte riche', () => {
  it('quand le contenu contient un script et un gestionnaire d’événement, alors ils sont retirés', () => {
    // WHEN
    const contenu = nettoyerHtml('<p>Contenu légitime</p><script>alert("xss")</script><img src="x" onerror="alert(1)">')

    // THEN
    expect(contenu).toBe('<p>Contenu légitime</p>')
  })

  it('quand le contenu ne contient que des balises de mise en forme admises, alors il est conservé', () => {
    // WHEN
    const contenu = nettoyerHtml(
      '<h2>Titre</h2><p><strong>gras</strong> <em>italique</em> <a href="https://exemple.fr">lien</a></p><ul><li>un</li></ul>'
    )

    // THEN
    expect(contenu).toBe(
      '<h2>Titre</h2><p><strong>gras</strong> <em>italique</em> <a href="https://exemple.fr">lien</a></p><ul><li>un</li></ul>'
    )
  })

  it('quand un lien vise du JavaScript, alors son adresse est retirée', () => {
    // WHEN
    const contenu = nettoyerHtml('<p><a href="javascript:alert(1)">piège</a></p>')

    // THEN
    expect(contenu).toBe('<p><a>piège</a></p>')
  })
})
