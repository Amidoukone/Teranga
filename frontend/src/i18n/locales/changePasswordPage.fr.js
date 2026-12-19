const changePasswordPage = {
    kicker: "S\u00E9curit\u00E9",
    logoAlt: "Logo Teranga",
    title: "Modifier le mot de passe",
    subtitle: "Prot\u00E9gez votre compte.",
    context: {
      title: "Protection de l’acc\u00E8s",
      description:
        "Mettez \u00E0 jour votre mot de passe d\u00E8s que vous d\u00E9tectez un risque ou apr\u00E8s un partage d’appareil.",
    },
    labels: {
      currentPassword: "Mot de passe actuel",
      newPassword: "Nouveau mot de passe",
      confirmPassword: "Confirmer le mot de passe",
    },
    actions: {
      showPassword: "Afficher",
      hidePassword: "Masquer",
    },
    buttons: {
      updating: "Mise \u00E0 jour...",
      update: "Mettre \u00E0 jour",
    },
    links: {
      backToDashboard: "Retour au tableau de bord",
    },
    hints: {
      title: "Exigences du mot de passe",
      minLength: "Au moins 8 caract\u00E8res",
      matches: "La confirmation correspond au nouveau mot de passe",
      differs: "Le nouveau mot de passe est diff\u00E9rent de l’actuel",
      logoutNotice:
        "Apr\u00E8s la mise \u00E0 jour du mot de passe, vous serez d\u00E9connect\u00E9 puis invit\u00E9 \u00E0 vous reconnecter.",
    },
    bestPractices: {
      title: "Bonnes pratiques",
      items: {
        p1: "Utilisez un mot de passe unique pour Teranga.",
        p2: "\u00C9vitez les informations faciles \u00E0 deviner (nom, date, t\u00E9l\u00E9phone).",
        p3: "Renouvelez votre mot de passe r\u00E9guli\u00E8rement sur les comptes sensibles.",
      },
    },
    resources: {
      title: "Pages utiles du compte",
      privacy: {
        title: "Confidentialit\u00E9",
        description: "Consultez la gestion des donn\u00E9es personnelles et vos droits.",
      },
      terms: {
        title: "Conditions",
        description: "Relisez les r\u00E8gles d’utilisation de la plateforme.",
      },
      support: {
        title: "Aide & Support",
        description: "Contactez l’\u00E9quipe si vous suspectez un acc\u00E8s non autoris\u00E9.",
      },
    },
    errors: {
      required: "Tous les champs sont requis.",
      tooShort: "Mot de passe trop court (minimum 8 caract\u00E8res).",
      mismatch: "Les mots de passe ne correspondent pas.",
      sameAsCurrent: "Le nouveau mot de passe doit \u00EAtre diff\u00E9rent de l’actuel.",
      update: "Erreur de modification.",
    },
    success: {
      changed: "Mot de passe modifi\u00E9.",
      changedLogin: "Mot de passe modifi\u00E9. Reconnectez-vous.",
    },
  };
export default changePasswordPage;
