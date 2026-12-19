const serviceTasksPage = {
    loading: {
      title: "Chargement des t\u00E2ches du service\u2026",
      subtitle: "Merci de patienter un instant.",
    },
    header: {
      kicker: "T\u00E2ches li\u00E9es \u00E0 un service",
      title: "T\u00E2ches du service #{{id}}",
      titleWithName: "T\u00E2ches du service : {{name}}",
      subtitle:
        "Visualisez les t\u00E2ches associ\u00E9es \u00E0 ce service et acc\u00E9dez aux preuves d\u00E9taill\u00E9es pour chaque action.",
      count: "{{count}} t\u00E2che li\u00E9e",
      count_other: "{{count}} t\u00E2ches li\u00E9es",
    },
    buttons: {
      showForm: "Nouvelle t\u00E2che",
      hideForm: "Masquer le formulaire",
    },
    form: {
      title: "Cr\u00E9er une t\u00E2che pour ce service",
      subtitle:
        "Renseignez les informations ci-dessous. Le service est d\u00E9j\u00E0 s\u00E9lectionn\u00E9.",
      serviceLabel: "Service",
      serviceValue: "Service #{{id}}",
      serviceHint: "Le service est d\u00E9j\u00E0 associ\u00E9 \u00E0 cette t\u00E2che.",
      submitting: "Cr\u00E9ation en cours\u2026",
    },
    empty: {
      title: "Aucune t\u00E2che enregistr\u00E9e pour ce service.",
      subtitleCanCreate:
        "Cr\u00E9ez une t\u00E2che directement ici pour commencer le suivi de vos actions.",
      subtitleReadOnly:
        "Aucune t\u00E2che pour l\u2019instant. L\u2019ajout de t\u00E2ches est r\u00E9serv\u00E9 aux clients et administrateurs.",
    },
    errors: {
      load: "Erreur lors du chargement des t\u00E2ches du service. Veuillez r\u00E9essayer.",
    },
    taskFallback: "T\u00E2che #{{id}}",
    details: {
      noDescription: "Aucune description fournie.",
      type: "Type",
      creator: "Cr\u00E9ateur",
      assignee: "Assign\u00E9 \u00E0",
      taskId: "ID t\u00E2che",
      createdAt: "Cr\u00E9\u00E9e le",
      updatedAt: "Derni\u00E8re mise \u00E0 jour",
      unassigned: "Non assign\u00E9",
    },
    actions: {
      viewEvidences: "Voir preuves",
    },
  };
export default serviceTasksPage;
