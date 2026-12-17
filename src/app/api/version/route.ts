import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

export function GET(): NextResponse<Readonly<{ version: string }>> {
  // Scalingo injecte CONTAINER_VERSION à l'exécution dans chaque conteneur : « Version of the container started,
  // usually the Git commit SHA » (https://doc.scalingo.com/platform/app/environment#runtime-environment-variables).
  // SOURCE_VERSION, elle, n'existe qu'au build. Absente en local : repli sur « dev ».
  const sha = process.env.CONTAINER_VERSION ?? ''
  return NextResponse.json({ version: sha === '' ? 'dev' : sha }, { headers: { 'cache-control': 'no-store' } })
}
