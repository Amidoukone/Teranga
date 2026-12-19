const serviceTracking = {
    kicker: "Suivi du service",
    reference: "R\u00E9f\u00E9rence #{{id}}",
    detailsTitle: "Informations utiles",
    assignedTo: "Intervenant : {{name}}",
    notAssigned: "Intervenant en cours d'affectation",
    budget: "Budget : {{amount}} {{currency}}",
    createdAt: "Demand\u00E9 le {{date}}",
    moreOptions: "T\u00E2ches, justificatifs et transactions",
    whatsappMessage: "Bonjour, je vous contacte au sujet du service Teranga #{{id}} : {{title}}.",
    progress: {
      label: "Avancement du service",
      request: "Demande",
      assigned: "Affectation",
      inProgress: "R\u00E9alisation",
      confirmed: "Confirmation",
    },
    liveStatus: {
      created: {
        title: "Demande bien enregistr\u00E9e",
        hint: "Teranga recherche la bonne personne pour intervenir.",
      },
      createdAssigned: {
        title: "{{agent}} est affect\u00E9 \u00E0 votre service",
        hint: "Vous verrez ici d\u00E8s que l'intervention commencera.",
      },
      in_progress: {
        title: "Le service est en cours",
        hint: "L'intervenant a commenc\u00E9 et vous verrez ici la prochaine \u00E9tape.",
      },
      completed: {
        title: "L'intervenant indique avoir termin\u00E9",
        hint: "V\u00E9rifiez le r\u00E9sultat puis confirmez la fin du service.",
      },
      validated: {
        title: "Service confirm\u00E9 et cl\u00F4tur\u00E9",
        hint: "Aucune action suppl\u00E9mentaire n'est n\u00E9cessaire.",
      },
    },
    actions: {
      start: "Je commence le service",
      complete: "J'ai termin\u00E9 le service",
      validate: "Je confirme que c'est termin\u00E9",
      call: "Appeler",
    },
    success: {
      start: "Le client voit maintenant que le service est en cours.",
      complete: "Le client a \u00E9t\u00E9 inform\u00E9 et peut confirmer.",
      validate: "Service confirm\u00E9. Merci.",
    },
    errors: {
      action: "Impossible d'effectuer cette action. R\u00E9essayez.",
    },
  };
export default serviceTracking;
