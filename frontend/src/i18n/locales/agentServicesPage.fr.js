const agentServicesPage = {
    title: "Mes Services assign\u00E9s",
    subtitle: "Les services pour lesquels vous \u00EAtes responsable.",
    buttons: {
      refresh: "Rafra\u00EEchir",
    },
    loading: {
      refresh: "Chargement\u2026",
      list: "Chargement des services\u2026",
    },
    empty: "Aucun service assign\u00E9 pour le moment.",
    emptyValue: "\u2014",
    labels: {
      budget: "Budget : {{amount}} {{currency}}",
      budgetUnknown: "Budget : \u2014",
      client: "Client :",
      property: "Bien associ\u00E9 :",
      propertyValue: "{{title}} \u2014 {{city}}",
      contactPerson: "Personne de contact :",
      phone: "T\u00E9l\u00E9phone :",
      address: "Adresse :",
      createdAt: "Date cr\u00E9ation :",
    },
    actions: {
      start: "D\u00E9marrer",
      complete: "Terminer",
    },
    status: {
      completed: "Service termin\u00E9 \u2014 en attente de validation",
      validated: "Service valid\u00E9 et cl\u00F4tur\u00E9",
    },
    errors: {
      load: "Erreur lors du chargement des services assign\u00E9s",
      updateStatus: "Erreur lors de la mise \u00E0 jour du statut",
    },
  };
export default agentServicesPage;
