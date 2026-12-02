import { fromTypologieRole, toTypologieRole, UtilisateurEtSesRelationsRecord } from './shared/RoleMapper'
import { Prisma } from '../../prisma/generated/client'
import { DepartementState } from '@/domain/Departement'
import { Utilisateur, UtilisateurState, UtilisateurUidState } from '@/domain/Utilisateur'
import { UtilisateurFactory } from '@/domain/UtilisateurFactory'
import { StructureDesGestionnairesRegionLoader } from '@/use-cases/commands/InviterUnUtilisateur'
import { UtilisateurRepository } from '@/use-cases/commands/shared/UtilisateurRepository'

export class PrismaUtilisateurRepository implements StructureDesGestionnairesRegionLoader, UtilisateurRepository {
  readonly #dataResource: Prisma.UtilisateurRecordDelegate

  constructor(dataResource: Prisma.UtilisateurRecordDelegate) {
    this.#dataResource = dataResource
  }

  async add(utilisateur: Utilisateur): Promise<boolean> {
    const utilisateurState = utilisateur.state

    try {
      const utilisateurExistant = await this.#dataResource.findUnique({
        where: {
          ssoEmail: utilisateurState.uid.email.toLowerCase(),
        },
      })
      if (utilisateurExistant?.isSupprime ?? false) {
        return await this.#undrop(utilisateurState)
      }

      await this.#dataResource.create({
        data: {
          ...this.#donneesUtilisateur(utilisateurState),
          dateDeCreation: utilisateurState.inviteLe,
          isSupprime: false,
          ssoEmail: utilisateurState.uid.email.toLowerCase(),
          // Placeholder jusqu'à la première connexion : le vrai sub ProConnect remplacera l'email
          ssoId: utilisateurState.uid.email.toLowerCase(),
          telephone: '',
        },
      })
      return true
    } catch (error: unknown) {
      /*
       * https://www.prisma.io/docs/orm/reference/error-reference#p2002
       * Unique constraint failed on the {constraint}.
       */
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        return false
      }
      throw error
    }
  }

  async drop(utilisateur: Utilisateur): Promise<boolean> {
    return this.#drop(utilisateur.state.uid.value)
  }

  async findByEmail(email: string): Promise<undefined | Utilisateur> {
    const record = await this.#dataResource.findUnique({
      include: {
        relationDepartement: true,
        relationGroupement: true,
        relationRegion: true,
        relationStructureAdministrative: true,
      },
      where: {
        isSupprime: false,
        ssoEmail: email.toLowerCase(),
      },
    })
    if (!record) {
      return undefined
    }
    return new UtilisateurFactory({
      departement: mapDepartement(record.relationDepartement),
      derniereConnexion: record.derniereConnexion ?? undefined,
      emailDeContact: record.emailDeContact,
      groupementUid: record.relationGroupement?.id,
      inviteLe: record.inviteLe,
      isBetaTesteur: record.isBetaTesteur,
      isSuperAdmin: record.isSuperAdmin,
      nom: record.nom,
      prenom: record.prenom,
      region: record.relationRegion ?? undefined,
      structureUid: record.relationStructureAdministrative?.id,
      telephone: record.telephone,
      uid: { email: record.ssoEmail, value: record.id },
    }).create(toTypologieRole(record.role))
  }

  async get(uid: UtilisateurUidState['value']): Promise<Utilisateur> {
    const record = await this.#dataResource.findUnique({
      include: {
        relationDepartement: true,
        relationGroupement: true,
        relationRegion: true,
        relationStructureAdministrative: true,
      },
      where: {
        id: uid,
        isSupprime: false,
      },
    })
    if (!record) {
      throw new Error('Utilisateur non trouvé')
    }
    return new UtilisateurFactory({
      departement: mapDepartement(record.relationDepartement),
      derniereConnexion: record.derniereConnexion ?? undefined,
      emailDeContact: record.emailDeContact,
      groupementUid: record.relationGroupement?.id,
      inviteLe: record.inviteLe,
      isBetaTesteur: record.isBetaTesteur,
      isSuperAdmin: record.isSuperAdmin,
      nom: record.nom,
      prenom: record.prenom,
      region: record.relationRegion ?? undefined,
      structureUid: record.relationStructureAdministrative?.id,
      telephone: record.telephone,
      uid: { email: record.ssoEmail, value: record.id },
    }).create(toTypologieRole(record.role))
  }

  async structureDesGestionnairesRegion(codeRegion: string): Promise<null | number> {
    const gestionnaire = await this.#dataResource.findFirst({
      select: {
        structureId: true,
      },
      where: {
        isSupprime: false,
        regionCode: codeRegion,
        role: 'gestionnaire_region',
        structureId: {
          not: null,
        },
      },
    })

    return gestionnaire?.structureId ?? null
  }

  async update(utilisateur: Utilisateur): Promise<void> {
    const utilisateurState = utilisateur.state

    await this.#dataResource.update({
      data: {
        derniereConnexion: utilisateurState.derniereConnexion,
        emailDeContact: utilisateurState.emailDeContact,
        inviteLe: utilisateurState.inviteLe,
        nom: utilisateurState.nom,
        prenom: utilisateurState.prenom,
        role: fromTypologieRole(utilisateurState.role.nom),
        telephone: utilisateurState.telephone,
      },
      where: {
        id: utilisateurState.uid.value,
      },
    })
  }

  async updateDepartement(uid: UtilisateurUidState['value'], codeDepartement: string): Promise<void> {
    await this.#dataResource.update({
      data: {
        departementCode: codeDepartement,
      },
      where: {
        id: uid,
      },
    })
  }

  async updateGroupement(uid: UtilisateurUidState['value'], idGroupement: number): Promise<void> {
    await this.#dataResource.update({
      data: {
        groupementId: idGroupement,
      },
      where: {
        id: uid,
      },
    })
  }

  async updateRegion(uid: UtilisateurUidState['value'], codeRegion: string): Promise<void> {
    await this.#dataResource.update({
      data: {
        regionCode: codeRegion,
      },
      where: {
        id: uid,
      },
    })
  }

  async updateSsoId(email: string, ssoId: string): Promise<void> {
    await this.#dataResource.update({
      data: {
        ssoId,
      },
      where: {
        ssoEmail: email.toLowerCase(),
      },
    })
  }

  async updateStructure(uid: UtilisateurUidState['value'], idStructure: null | number): Promise<void> {
    await this.#dataResource.update({
      data: {
        structureId: idStructure,
      },
      where: {
        id: uid,
      },
    })
  }

  #donneesUtilisateur(utilisateurState: UtilisateurState) {
    return {
      departementCode: utilisateurState.departement?.code,
      emailDeContact: utilisateurState.emailDeContact,
      // 0 = gestionnaire de groupement sans groupement (super admin qui vient de changer de rôle)
      groupementId: utilisateurState.groupementUid?.value === 0 ? undefined : utilisateurState.groupementUid?.value,
      inviteLe: utilisateurState.inviteLe,
      isBetaTesteur: utilisateurState.isBetaTesteur,
      isSuperAdmin: utilisateurState.isSuperAdmin,
      nom: utilisateurState.nom,
      prenom: utilisateurState.prenom,
      regionCode: utilisateurState.region?.code,
      role: fromTypologieRole(utilisateurState.role.nom),
      structureId: utilisateurState.structureUid?.value,
    }
  }

  async #drop(id: number): Promise<boolean> {
    return this.#dataResource
      .update({
        data: {
          isSupprime: true,
        },
        where: {
          id,
          isSupprime: false,
        },
      })
      .then(() => true)
      .catch((error: unknown) => {
        /*
         * https://www.prisma.io/docs/orm/reference/error-reference#p2025
         * An operation failed because it depends on one or more records that were required but not found.
         */
        if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
          return false
        }
        throw error
      })
  }

  async #undrop(utilisateurState: UtilisateurState): Promise<boolean> {
    try {
      await this.#dataResource.update({
        data: {
          ...this.#donneesUtilisateur(utilisateurState),
          isSupprime: false,
        },
        where: {
          ssoEmail: utilisateurState.uid.email.toLowerCase(),
        },
      })
      return true
    } catch (error: unknown) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
        return false
      }
      throw error
    }
  }
}

function mapDepartement(
  relationDepartement: UtilisateurEtSesRelationsRecord['relationDepartement']
): DepartementState | undefined {
  if (relationDepartement) {
    return {
      code: relationDepartement.code,
      codeRegion: relationDepartement.regionCode,
      nom: relationDepartement.nom,
    }
  }
  return undefined
}
