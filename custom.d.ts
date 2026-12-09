declare global {
  interface Window {
    dsfr(element: HTMLElement | null): {
      collapse: {
        disclose(): void
      }
      modal: {
        conceal(): void
      }
      // Présent quand l'élément est la légende (caption) d'un tableau DSFR
      tableCaption?: {
        resize(): void
      }
      tabPanel: {
        disclose(): void
      }
    }
  }

  namespace PrismaJson {
    type ContenuReponseMesureImpact = import('./src/domain/mesure-impact/Questionnaire').Contenu

    type Contact = Readonly<{
      email: string
      fonction: string
      nom: string
      prenom: string
      telephone: string
    }>

    type NotePrivee = Readonly<{
      contenu: string
      derniereEdition: string
    }>
  }
}

export default global
