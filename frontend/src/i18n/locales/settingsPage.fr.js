const settingsPage = {
    kicker: "Configuration",
    title: "Param\u00E8tres du compte",
    subtitle:
      "Personnalisez votre exp\u00E9rience et acc\u00E9dez rapidement aux ressources importantes.",
    profile: {
      title: "Mes informations",
      description: "Complétez vos informations pour garder un compte cohérent sur tous les services.",
      fields: { firstName: "Prénom", lastName: "Nom", email: "Email", phone: "Téléphone" },
      save: "Enregistrer",
      saving: "Enregistrement…",
      saved: "Informations enregistrées.",
      error: "Impossible de mettre à jour vos informations.",
    },
    overview: {
      title: "Espace compte unifi\u00E9",
      description:
        "Centralisez vos pr\u00E9f\u00E9rences, votre s\u00E9curit\u00E9 et vos documents de r\u00E9f\u00E9rence depuis un seul espace.",
      points: {
        p1: "Les param\u00E8tres du compte sont accessibles en quelques clics.",
        p2: "R\u00E8gles et politiques claires pour une utilisation sans ambigu\u00EFt\u00E9.",
        p3: "Support disponible pour accompagner les demandes sensibles.",
      },
    },
    theme: {
      title: "Apparence",
      description:
        "Choisissez le mode d’affichage de l’application. Le mode syst\u00E8me suit les pr\u00E9f\u00E9rences de votre appareil.",
      options: {
        light: "Clair",
        dark: "Sombre",
        system: "Syst\u00E8me",
      },
      help: {
        light: "Toujours afficher le th\u00E8me clair.",
        dark: "Toujours afficher le th\u00E8me sombre.",
        system: "Suivre automatiquement le syst\u00E8me.",
      },
      currentResolved: "Mode actif : {{mode}}",
    },
    quick: {
      securityTitle: "S\u00E9curit\u00E9 du compte",
      securityDesc:
        "Mettez \u00E0 jour votre mot de passe et les param\u00E8tres de protection.",
      supportTitle: "Aide & Support",
      supportDesc:
        "Acc\u00E9dez aux canaux d’assistance, au cadre de prise en charge et aux ressources de s\u00E9curit\u00E9.",
      privacyTitle: "Politique de confidentialit\u00E9",
      privacyDesc: "Consultez la gestion des donn\u00E9es personnelles et vos droits.",
      termsTitle: "Conditions d’utilisation",
      termsDesc: "Relisez les r\u00E8gles et responsabilit\u00E9s de la plateforme.",
      legalTitle: "Mentions l\u00E9gales",
      legalDesc: "Consultez les informations l\u00E9gales de l’\u00E9diteur et de la plateforme.",
      open: "Ouvrir",
    },
    quickSection: {
      title: "Acc\u00E8s au compte",
      subtitle:
        "Retrouvez toutes les pages importantes du compte avec une structure coh\u00E9rente.",
      footer:
        "Les modifications de pr\u00E9f\u00E9rence sont appliqu\u00E9es imm\u00E9diatement dans votre espace.",
    },
  };
export default settingsPage;
