declare global {
  interface Window {
    dsfr(element: HTMLElement | null): {
      collapse: {
        disclose(): void
      }
      modal: {
        // preventFocus vaut true par défaut : false rend le focus à l'élément qui a ouvert la modale
        conceal(withhold?: boolean, preventFocus?: boolean): void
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
