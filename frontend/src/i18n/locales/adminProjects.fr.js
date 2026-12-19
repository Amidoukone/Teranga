const adminProjects = {
    loading: "Chargement\u2026",
    title: "Gestion des projets",
    subtitle:
      "Suivi des projets clients, assignation des agents et gestion des transactions li\u00E9es.",
    scope: {
      badge: {
        master: "MASTER",
        admin: "ADMIN",
      },
      perimeter: "P\u00E9rim\u00E8tre :",
      country: "Pays #{{id}}",
      region: "R\u00E9gion #{{id}}",
    },
    buttons: {
      refresh: "Rafra\u00EEchir",
      refreshLoading: "Chargement\u2026",
    },
    filters: {
      searchLabel: "Recherche",
      searchPlaceholder: "Titre, client, agent, description\u2026",
      statusLabel: "Statut",
      typeLabel: "Type",
      statusAll: "Tous les statuts",
      typeAll: "Tous les types",
      reset: "R\u00E9initialiser les filtres",
      count: "{{count}} projet affich\u00E9 sur {{total}}",
      count_other: "{{count}} projets affich\u00E9s sur {{total}}",
    },
    table: {
      project: "Projet",
      client: "Client",
      agent: "Agent",
      status: "Statut",
      actions: "Actions",
    },
    list: {
      empty: "Aucun projet correspondant aux filtres.",
      budgetLabel: "Budget :",
      createdAt: "Cr\u00E9\u00E9 le",
    },
    actions: {
      addTransaction: "Ajouter une transaction",
      closeTransaction: "Fermer la transaction",
    },
  };
export default adminProjects;
