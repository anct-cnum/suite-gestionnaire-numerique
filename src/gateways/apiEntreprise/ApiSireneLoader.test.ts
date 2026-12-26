import { describe, expect, it } from 'vitest'

import { ApiSireneLoader } from './ApiSireneLoader'

describe('chargement d’un établissement depuis l’API Sirene de l’INSEE', () => {
  it.each([
    {
      activitePrincipaleUniteLegale: '84.12Y',
      attendu: '84.12Y',
      intention: 'transmet tel quel un code NAF 2025 (bascule INSEE du 05/01/2027)',
    },
    { activitePrincipaleUniteLegale: '84.12Z', attendu: '84.12Z', intention: 'transmet tel quel un code NAF rév. 2' },
    {
      activitePrincipaleUniteLegale: null,
      attendu: null,
      intention: 'renvoie null quand l’INSEE ne fournit pas de code',
    },
    {
      activitePrincipaleUniteLegale: undefined,
      attendu: null,
      intention: 'renvoie null quand le code est absent de la réponse',
    },
  ])('$intention', async ({ activitePrincipaleUniteLegale, attendu }) => {
    // GIVEN
    vi.stubEnv('INSEE_API_KEY', 'cle-de-test')
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(reponseInsee({ activitePrincipaleUniteLegale }))

    // WHEN
    const entreprise = await new ApiSireneLoader().rechercherParIdentifiant('13002603200016')

    // THEN
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.insee.fr/api-sirene/3.11/siret/13002603200016',
      expect.objectContaining({ headers: { Accept: 'application/json', 'X-INSEE-Api-Key-Integration': 'cle-de-test' } })
    )
    expect(entreprise).toStrictEqual({
      activitePrincipale: attendu,
      adresse: '20 AVENUE DE SEGUR, 75007, PARIS',
      categorieJuridiqueCode: '7389',
      codeInsee: '75107',
      codePostal: '75007',
      commune: 'PARIS',
      denomination: 'AGENCE NATIONALE DE LA COHESION DES TERRITOIRES',
      identifiant: '13002603200016',
      nomVoie: 'AVENUE DE SEGUR',
      numeroVoie: '20',
    })
  })
})

function reponseInsee(uniteLegale: Readonly<{ activitePrincipaleUniteLegale: null | string | undefined }>): Response {
  return {
    json: async () =>
      Promise.resolve({
        etablissement: {
          adresseEtablissement: {
            codeCommuneEtablissement: '75107',
            codePostalEtablissement: '75007',
            complementAdresseEtablissement: null,
            libelleCommuneEtablissement: 'PARIS',
            libelleVoieEtablissement: 'DE SEGUR',
            numeroVoieEtablissement: '20',
            typeVoieEtablissement: 'AVENUE',
          },
          periodesEtablissement: [{ enseigne1Etablissement: null, etatAdministratifEtablissement: 'A' }],
          siret: '13002603200016',
          uniteLegale: {
            categorieJuridiqueUniteLegale: '7389',
            denominationUniteLegale: 'AGENCE NATIONALE DE LA COHESION DES TERRITOIRES',
            etatAdministratifUniteLegale: 'A',
            nomUniteLegale: null,
            ...uniteLegale,
          },
        },
      }),
    ok: true,
    status: 200,
  } as unknown as Response
}
