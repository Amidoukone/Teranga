const taskEvidencesPage = {
    header: {
      kicker: "Preuves li\u00E9es \u00E0 une t\u00E2che",
      title: "Preuves de la t\u00E2che #{{id}}",
      subtitle:
        "Centralisez toutes les pi\u00E8ces jointes (photos, PDF, documents) li\u00E9es \u00E0 cette t\u00E2che.",
      count: "{{count}} preuve affich\u00E9e avec les filtres actuels.",
      count_other: "{{count}} preuves affich\u00E9es avec les filtres actuels.",
    },
    buttons: {
      hideForm: "Masquer le formulaire",
      showForm: "Ajouter des preuves",
    },
    actionHub: {
      title: "Piloter cette tâche",
      hint: "Ajoutez une preuve, revenez au service parent ou consultez les transactions liées.",
      addEvidence: "Ajouter une preuve",
      addEvidenceHint: "Photo, PDF ou document",
      parentService: "Voir le service parent",
      parentServiceHint: "Retrouver les autres tâches",
      transactions: "Voir les transactions",
      transactionsHint: "Dépenses et justificatifs",
    },
    loading: "Chargement des preuves\u2026",
    filters: {
      searchPlaceholder: "Rechercher (nom de fichier, notes, utilisateur...)",
      typeAll: "Type (tous)",
      typeImage: "Images",
      typePdf: "PDF",
      typeOther: "Autres fichiers",
      withNotesOn: "Avec notes uniquement",
      withNotesOff: "Notes optionnelles",
      sortNewest: "Plus r\u00E9centes d\u2019abord",
      sortOldest: "Plus anciennes d\u2019abord",
      sortNameAsc: "Nom de fichier (A\u2013Z)",
      sortNameDesc: "Nom de fichier (Z\u2013A)",
      foundCount: "{{count}} preuve apr\u00E8s filtrage.",
      foundCount_other: "{{count}} preuves apr\u00E8s filtrage.",
      reset: "R\u00E9initialiser tous les filtres",
    },
    form: {
      title: "Ajouter de nouvelles preuves",
      subtitle:
        "S\u00E9lectionnez vos fichiers (photos, PDF, documents\u2026) et ajoutez une note si n\u00E9cessaire. Vous pouvez ajouter un seul fichier puis en ajouter d\u2019autres plus tard.",
      filesLabel: "Fichiers",
      filesSelected: "{{count}} fichier s\u00E9lectionn\u00E9.",
      filesSelected_other: "{{count}} fichiers s\u00E9lectionn\u00E9s.",
      existingSummary:
        "Preuves existantes : {{existing}}/{{max}} \u2014 s\u00E9lectionn\u00E9es : {{selected}} \u2014 total apr\u00E8s upload : {{total}}",
      evidenceLevelLabel: "Niveau d\u2019appr\u00E9ciation :",
      batchInfo: "Envoi par lots de {{count}} fichier(s) pour plus de stabilit\u00E9.",
      notesLabel: "Notes (optionnel)",
      notesPlaceholder:
        "Ajoutez un contexte (lieu, date, d\u00E9tail pr\u00E9cis\u2026) pour faciliter le suivi.",
      submit: "Uploader les fichiers",
      submitting: "Upload en cours\u2026",
      uploadProgress: "Upload {{current}}/{{total}}",
      uploadProgressBatch:
        "Upload {{current}}/{{total}} \u2014 lot {{batch}}/{{batches}}",
    },
    validation: {
      noFiles: "Ajoutez au moins un fichier.",
      maxFiles: "Maximum {{max}} fichiers par upload.",
      maxEvidences: "Maximum {{max}} preuves autoris\u00E9es pour cette t\u00E2che.",
    },
    errors: {
      upload: "Erreur lors de l’upload.",
      delete: "Erreur lors de la suppression.",
    },
    warnings: {
      deleteWindow:
        "Vous pouvez supprimer vos propres preuves pendant 1 heure apr\u00E8s l\u2019ajout.",
    },
    list: {
      empty: "Aucune preuve trouv\u00E9e pour cette t\u00E2che.",
      emptySubtitle:
        "Ajoutez des preuves pour documenter clairement l\u2019avancement de la t\u00E2che.",
      emptyFilteredTitle: "Aucune preuve avec ces filtres.",
      emptyFilteredSubtitle:
        "Ajustez vos filtres ou r\u00E9initialisez-les pour revoir toutes les preuves.",
    },
    fileFallback: "Fichier",
    fileAlt: "Preuve",
    fileKinds: {
      image: "IMAGE",
      pdf: "PDF",
      file: "FICHIER",
    },
    meta: {
      addedOnBy: "Ajout\u00E9 le {{date}} par {{name}}",
      notesLabel: "Notes",
    },
    actions: {
      preview: "Aper\u00E7u",
      open: "Ouvrir",
      download: "T\u00E9l\u00E9charger",
      delete: "Supprimer",
    },
    delete: {
      possible: "Suppression possible encore {{time}}.",
      expired: "Suppression expir\u00E9e (1 heure).",
    },
    evidenceLevel: {
      overflow: {
        label: "Trop \u00E9lev\u00E9",
        message: "Maximum {{max}} preuves autoris\u00E9es.",
      },
      low: {
        label: "Insuffisant",
        message: "ajoutez plus de preuves pour plus de clart\u00E9.",
      },
      acceptable: {
        label: "Acceptable",
        message: "mais ajoutez encore plus de preuves.",
      },
      good: {
        label: "Bon",
        message: "ajoutez plus de preuves si possible.",
      },
      excellent: {
        label: "Excellent",
        message: "ajoutez plus de preuves si possible.",
      },
      excellentFull: {
        label: "Excellent",
        message: "preuves suffisantes.",
      },
    },
  };
export default taskEvidencesPage;
