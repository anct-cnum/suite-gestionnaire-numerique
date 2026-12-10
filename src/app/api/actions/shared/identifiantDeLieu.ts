import { z } from 'zod'

// Un identifiant de lieu est un entier positif écrit en décimal : sans signe, zéro initial, espace,
// exposant ni séparateur. Toute autre forme est refusée, car parseInt et Number peuvent la lire
// différemment (`1e2` vaut 1 pour l'un et 100 pour l'autre) et désigner deux lieux (#2427).
export function estUnIdentifiantDeLieu(identifiant: string): boolean {
  return /^[1-9]\d{0,14}$/.test(identifiant)
}

export function identifiantDeLieuValidator(messageSiVide: string): z.ZodType<string> {
  return z
    .string()
    .min(1, { message: messageSiVide })
    .pipe(z.string().refine(estUnIdentifiantDeLieu, { message: "L'identifiant du lieu est invalide" }))
}
