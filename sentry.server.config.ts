import * as Sentry from '@sentry/nextjs'

Sentry.init({
  debug: false,
  dsn: process.env.SENTRY_DSN,
  environment: process.env.SENTRY_ENVIRONMENT,
  // Le visiteur a quitté ou rechargé la page pendant l'envoi de la réponse : rien à corriger
  ignoreErrors: ['The destination stream closed early'],
  tracesSampleRate: 1,
})
