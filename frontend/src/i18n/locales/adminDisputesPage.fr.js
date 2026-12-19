const adminDisputesPage = {
    title: "Litiges",
    subtitle: "Traitez les réclamations clients dans votre périmètre.",
    loading: "Chargement…",
    empty: "Aucun litige à traiter pour le moment.",
    missionFallback: "Mission #{{id}}",
    tabs: {
      active: "En cours",
      resolved: "Résolus",
    },
    status: {
      open: "Ouvert",
      investigating: "En investigation",
      resolved: "Résolu",
    },
    resolution: {
      refund: "Remboursement",
      redo: "Reprise de la mission",
      closed: "Non fondé",
    },
    openedAt: "Ouvert le {{date}}",
    firstContactDone: "premier contact effectué",
    firstContactPending: "premier contact en attente",
    markInvestigatingCta: "Marquer premier contact",
    resolveCta: "Résoudre",
    resolveModal: {
      title: "Résoudre le litige",
      resolutionLabel: "Décision",
      resolutionPlaceholder: "— Sélectionner —",
      notesLabel: "Justification",
      notesHint: "10 caractères minimum — toujours communiquée au client.",
      notesPlaceholder: "Expliquez la décision au client…",
      submit: "Valider la résolution",
      cancel: "Annuler",
      error: "Impossible de résoudre ce litige. Réessayez.",
    },
    errors: {
      load: "Impossible de charger les litiges.",
      action: "Une erreur est survenue. Réessayez.",
    },
  };
export default adminDisputesPage;
