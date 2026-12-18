const adminOnboardingPage = {
    title: "Pays & MASTER",
    subtitle:
      "1) Cr\u00E9e un pays \u2022 2) Ajoute des r\u00E9gions (optionnel) \u2022 3) Cr\u00E9e le MASTER avec s\u00E9lection guid\u00E9e",
    management: {
      title: "Gestion des pays & r\u00E9gions",
      subtitle: "Modifier, d\u00E9sactiver ou supprimer les pays et r\u00E9gions existants.",
    },
    form: {
      contactPhonePlaceholder: "Num\u00E9ro de contact (annonces immobili\u00E8res)",
    },
    loading: {
      page: "Chargement\u2026",
      refresh: "Actualisation\u2026",
      countries: "Chargement\u2026",
      regions: "Chargement\u2026",
      creatingCountry: "Cr\u00E9ation\u2026",
      addingRegion: "Ajout\u2026",
      creatingMaster: "Cr\u00E9ation\u2026",
    },
    buttons: {
      refresh: "Rafra\u00EEchir",
      save: "Enregistrer",
      cancel: "Annuler",
      edit: "Modifier",
      delete: "Supprimer",
      createCountry: "Cr\u00E9er le pays \u2192",
      addRegion: "Ajouter r\u00E9gion",
      continue: "Continuer \u2192",
      createMaster: "Cr\u00E9er le MASTER",
      backToRegions: "\u2190 Retour aux r\u00E9gions",
    },
    lists: {
      countries: "Pays",
      regions: "R\u00E9gions",
      addedRegions: "R\u00E9gions ajout\u00E9es",
    },
    counts: {
      items: "{{count}} \u00E9l\u00E9ment",
      items_other: "{{count}} \u00E9l\u00E9ments",
    },
    status: {
      active: "Actif",
      inactive: "Inactif",
    },
    empty: {
      countries: "Aucun pays enregistr\u00E9.",
      regions: "Aucune r\u00E9gion enregistr\u00E9e.",
    },
    labels: {
      countryCreated: "Pays cr\u00E9\u00E9 :",
      targetCountry: "Pays cible :",
      countryFallback: "Pays #{{id}}",
    },
    steps: {
      step1: "1 Cr\u00E9er un pays",
      step2: "2 Ajouter des r\u00E9gions (optionnel)",
      step3: "3 Cr\u00E9er le compte MASTER",
    },
    placeholders: {
      countryName: "Nom du pays",
      iso2: "Code ISO2 (ex : NE, ML)",
      currency: "Devise ISO 4217 (ex. XOF, GHS)",
      language: "Langue par défaut (ex. fr, en)",
      timezone: "Fuseau horaire IANA (ex. Africa/Bamako)",
      regionName: "Nom de la r\u00E9gion",
      regionCode: "Code r\u00E9gion (ex : BKO)",
      regionTimezone: "Fuseau IANA de la région (facultatif, sinon pays)",
      masterEmail: "Email du master",
      operatorLegalName: "Raison sociale de l'opérateur local",
      masterPassword: "Mot de passe (min 6)",
    },
    options: {
      masterCountry: "MASTER du pays",
      masterRegion: "MASTER d\u2019une r\u00E9gion",
      selectRegion: "Choisir une r\u00E9gion",
    },
    hints: {
      countryDraft: "Le pays est créé inactif. Configurez ses régions, son catalogue et son équipe avant de l'activer.",
      noRegionsForMaster:
        "Aucune r\u00E9gion cr\u00E9\u00E9e. Ajoute au moins une r\u00E9gion \u00E0 l\u2019\u00E9tape 2, ou repasse en \\\"MASTER du pays\\\".",
      countryForceDeleteAdminWarning:
        "Suppression forcée d’un pays : les utilisateurs non-admin seront détachés, mais les comptes admin/master liés au pays doivent être réassignés ou supprimés avant la suppression.",
    },
    confirmations: {
      deleteCountry:
        "Supprimer le pays \\\"{{name}}\\\" ? Cette action est d\u00E9finitive.",
      deleteRegion:
        "Supprimer la r\u00E9gion \\\"{{name}}\\\" ? Cette action est d\u00E9finitive.",
    },
    errors: {
      countryEditValidation: "Nom et ISO2 (2 lettres) requis.",
      countryEdit: "Erreur mise \u00E0 jour pays",
      countryDelete: "Erreur suppression pays",
      regionEditValidation: "Nom de r\u00E9gion requis.",
      regionEdit: "Erreur mise \u00E0 jour r\u00E9gion",
      regionDelete: "Erreur suppression r\u00E9gion",
      countryCreateValidation:
        "Veuillez saisir un nom valide et un ISO2 (2 lettres).",
      countryCreate: "Erreur cr\u00E9ation pays",
      regionCreateValidation:
        "Veuillez saisir un nom et un code r\u00E9gion valides.",
      regionCreate: "Erreur cr\u00E9ation r\u00E9gion",
      masterValidationCountry: "Email + mot de passe (6+) requis.",
      masterValidationRegion: "Email + mot de passe (6+) + r\u00E9gion requise.",
      masterCreate: "Erreur cr\u00E9ation MASTER",
      operatorConflict: "Un opérateur principal existe déjà pour ce pays mais doit être vérifié avant de continuer.",
    },
    success: {
      masterCreated: "MASTER cr\u00E9\u00E9 avec succ\u00E8s !",
    },
  };
export default adminOnboardingPage;
