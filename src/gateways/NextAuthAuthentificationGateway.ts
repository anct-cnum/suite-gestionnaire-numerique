/* eslint-disable import/no-restricted-paths */
// Stryker disable all
import { redirect } from 'next/navigation'
import NextAuth, { getServerSession, NextAuthOptions, Session } from 'next-auth'
import { JWT } from 'next-auth/jwt'
import { OAuthConfig } from 'next-auth/providers'
import { ClientSafeProvider } from 'next-auth/react'

import { PrismaUtilisateurLoader } from './PrismaUtilisateurLoader'
import { PrismaUtilisateurRepository } from './PrismaUtilisateurRepository'
import { verifierAccesGroupement } from './shared/accesGroupement'
import { contexteJournalisationMin } from './shared/contexteJournalisationMin'
import { identifierUtilisateurSentry, reportErreurConnexion } from './shared/sentryErrorReporter'
import prisma from '../../prisma/prismaClient'
import { CorrigerNomPrenomSiAbsents } from '@/use-cases/commands/CorrigerNomPrenomSiAbsents'
import { MettreAJourDateDeDerniereConnexion } from '@/use-cases/commands/MettreAJourDateDeDerniereConnexion'
import { MettreAJourUidALaPremiereConnexion } from '@/use-cases/commands/MettreAJourUidALaPremiereConnexion'
import { UnUtilisateurReadModel } from '@/use-cases/queries/shared/UnUtilisateurReadModel'

const providerId = 'pro-connect'
const providerName = 'Pro Connect'
const providerScope = 'openid given_name usual_name siret phone email'
const nextAuthOptions = {
  callbacks: {
    jwt({ profile, token }): JWT {
      if (profile) {
        return {
          ...token,
          user: profile,
        }
      }

      return token
    },
    session({ session, token }): Session {
      return {
        ...session,
        // @ts-expect-error
        user: token.user,
      }
    },
    async signIn({ profile }): Promise<boolean> {
      try {
        if (profile?.sub !== undefined && profile.email !== undefined) {
          const utilisateurRepository = new PrismaUtilisateurRepository(prisma.utilisateurRecord)
          const utilisateurLoader = new PrismaUtilisateurLoader()
          const utilisateurReadModel = await recupereretMettreAJourUtilisateur(
            profile as Profile,
            utilisateurLoader,
            utilisateurRepository
          )
          await corrigerNomPrenomUtilisateur(utilisateurReadModel, profile as Profile, utilisateurRepository)
          await mettreAJourDateConnexion(utilisateurReadModel.uid, utilisateurRepository)
        }
        return true
      } catch (error) {
        reportErreurConnexion(error)
        throw error
      }
    },
  },
  debug: process.env.NODE_ENV !== 'production',
  pages: {
    error: '/auth-error',
    signOut: '/deconnexion',
  },
  providers: [
    {
      authorization: {
        params: { scope: providerScope },
      },
      clientId: process.env.PRO_CONNECT_CLIENT_ID,
      clientSecret: process.env.PRO_CONNECT_CLIENT_SECRET,
      id: providerId,
      idToken: true,
      name: providerName,
      profile(profile: Omit<Profile, 'id'>): Profile {
        return {
          id: profile.sub,
          ...profile,
        }
      },
      type: 'oauth',
      // userinfo: `${process.env.PRO_CONNECT_URL}/userinfo`,
      userinfo: {
        async request(context): Promise<Profile> {
          function decodeJwt(token: string): Profile {
            return JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString()) as Profile
          }

          const response = await fetch(`${process.env.PRO_CONNECT_URL}/userinfo`, {
            headers: {
              Authorization: `Bearer ${context.tokens.access_token}`,
            },
          })

          return decodeJwt(await response.text())
        },
      },
      wellKnown: `${process.env.PRO_CONNECT_URL}/.well-known/openid-configuration`,
    } satisfies OAuthConfig<Profile>,
  ],
  secret: process.env.NEXTAUTH_SECRET,
} satisfies NextAuthOptions

// eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
export const handler = NextAuth(nextAuthOptions)

export async function getSession(): Promise<{ user: Profile } | null> {
  return getServerSession(nextAuthOptions)
}

export async function getSessionUtilisateurId(): Promise<number> {
  const session = await getSession()
  if (session === null) {
    redirect('/connexion')
  }
  const sub = session.user.sub
  const utilisateur = await prisma.utilisateurRecord.findUnique({
    select: { id: true, isBetaTesteur: true, role: true },
    where: { isSupprime: false, ssoId: sub },
  })
  if (!utilisateur) {
    throw new Error('Utilisateur non trouvé')
  }
  identifierUtilisateurSentry(utilisateur)
  verifierAccesGroupement(utilisateur, contexteJournalisationMin.getStore())
  return utilisateur.id
}

export type ProConnectProvider = Readonly<Record<'pro-connect', ClientSafeProvider>>

export type Profile = Readonly<{
  aud: string
  email: string
  exp: number
  given_name: string
  iat: number
  id: string
  idp_id: string
  iss: string
  phone_number: string
  siret: string
  sub: string
  usual_name: string
}>

async function recupereretMettreAJourUtilisateur(
  profile: Profile,
  utilisateurLoader: PrismaUtilisateurLoader,
  utilisateurRepository: PrismaUtilisateurRepository
): Promise<UnUtilisateurReadModel> {
  let utilisateurReadModel
  try {
    utilisateurReadModel = await utilisateurLoader.findByUid(profile.sub, profile.email)
  } catch (error) {
    if (error instanceof Error) {
      if (error.message === 'Doit etre mis a jour') {
        await new MettreAJourUidALaPremiereConnexion(utilisateurRepository).handle({
          email: profile.email,
          uid: profile.sub,
        })
      } else {
        throw error
      }
    }
    utilisateurReadModel = await utilisateurLoader.findByUid(profile.sub)
  }
  return utilisateurReadModel
}

async function corrigerNomPrenomUtilisateur(
  utilisateurReadModel: UnUtilisateurReadModel,
  profile: Profile,
  utilisateurRepository: PrismaUtilisateurRepository
): Promise<string> {
  return new CorrigerNomPrenomSiAbsents(utilisateurRepository).handle({
    actuels: {
      nom: utilisateurReadModel.nom,
      prenom: utilisateurReadModel.prenom,
    },
    corriges: {
      nom: profile.usual_name,
      prenom: profile.given_name,
    },
    uidUtilisateurCourant: utilisateurReadModel.uid,
  })
}

async function mettreAJourDateConnexion(
  uid: number,
  utilisateurRepository: PrismaUtilisateurRepository
): Promise<string> {
  // eslint-disable-next-line no-restricted-syntax
  return new MettreAJourDateDeDerniereConnexion(utilisateurRepository, new Date()).handle({
    uidUtilisateurCourant: uid,
  })
}
