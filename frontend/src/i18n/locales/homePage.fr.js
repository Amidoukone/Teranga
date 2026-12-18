const homePage = {
    quickServices: {
      taxi: {
        title: "Teranga Taxi",
        subtitle: "Commander une course",
      },
      delivery: {
        title: "Livraison",
        subtitle: "Envoyer un colis",
      },
      realEstate: {
        title: "Annonces immobilières",
        subtitle: "Découvrir les biens disponibles",
      },
    },
    propertyListings: {
      kicker: "Immobilier",
      title: "Annonces immobilières",
      subtitle: "Maisons, appartements et terrains vérifiés par Teranga.",
      viewAll: "Voir toutes les annonces",
    },
    simpleHero: {
      callCta: "Appeler Teranga pour commander",
      badge: "Services de confiance, accessibles à tous",
      title: "De quoi avez-vous besoin aujourd’hui ?",
      subtitle: "Décrivez votre besoin : Teranga organise sa prise en charge et son exécution sur le terrain. Pour vous ou vos proches, même à distance.",
      chooseAction: "Choisissez un service",
      flowLabel: "Comment fonctionne Teranga",
      flow: { request: "Je demande", execution: "Teranga exécute", tracking: "Je suis", validation: "Je valide" },
      whatsapp: "Parler à Teranga sur WhatsApp",
      otherRequest: "Demander un service",
      closeRequest: "Fermer le formulaire",
      trustLabel: "Les engagements Teranga",
      trust: {
        withoutAccount: "Accessible sans compte",
        human: "Une équipe humaine disponible",
        verified: "Prestataires et annonces vérifiés",
      },
    },
    hero: {
      badge: "Plateforme de confiance pour la diaspora et les résidents locaux",
      titleLine1: "La confiance à distance,",
      titleLine2: "la sérénité à portée de main.",
      description:
        "Avec <0>Teranga</0>, vous lancez rapidement une demande, vous suivez son exécution et vous recevez des preuves terrain claires sans perdre le contrôle.",
      ctaWhatsapp: "Parler à Teranga",
      ctaRegister: "Créer un compte",
      ctaLogin: "Accéder à mon espace",
      stats: {
        realTime: {
          label: "Suivi en temps réel",
          text: "Photos, preuves et rapports consultables à tout moment.",
        },
        agents: {
          label: "Agents sur le terrain",
          text: "Une exécution humaine, encadrée et identifiable.",
        },
        diaspora: {
          label: "Action immédiate",
          text: "Des demandes lancées en quelques clics via WhatsApp Business.",
        },
      },
    },
    missionRequest: {
      kicker: "Sans compte, en 1 minute",
      chooseNeed: "Choisissez votre besoin",
      loadingOptions: "Chargement des catégories…",
      fields: {
        country: "Pays du service",
        countryPlaceholder: "Choisissez le pays du service",
        phone: "Numéro de téléphone",
        phonePlaceholder: "+223 00 00 00 00",
        pin: "Code secret (4 chiffres min.)",
        pinPlaceholder: "Choisissez un code",
        pinHint:
          "Ce code vous permettra de retrouver votre demande plus tard, sur ce numéro. Pas de SMS envoyé pour l'instant : notez-le.",
        firstName: "Votre prénom (optionnel)",
        firstNamePlaceholder: "Comment vous appelez-vous ?",
        title: "Votre besoin en une phrase",
        titlePlaceholder: "Ex : Fuite d'eau dans la cuisine",
        description: "Détails (optionnel)",
        descriptionPlaceholder: "Décrivez votre besoin plus précisément",
        address: "Où doit avoir lieu la mission ? (optionnel)",
        addressPlaceholder: "Quartier, ville, point de repère",
        addressHint:
          "Peut être différent de là où vous êtes — utile pour une aide à distance (famille, bien, projet ailleurs).",
      },
      identity: {
        title: "Vos coordonnées",
        hint: "Votre numéro et votre code vous permettent de retrouver le suivi dans votre espace client.",
        countryHint: "Choisissez le pays où le service est demandé, même si vous vivez ailleurs.",
      },
      submit: "Envoyer ma demande",
      submitting: "Envoi en cours…",
      loadError: "Impossible de charger le formulaire. Réessayez dans un instant.",
      errors: {
        required: "Merci de remplir les champs obligatoires.",
        wrongPin:
          "Ce numéro est déjà associé à une demande Teranga. Le code saisi est incorrect.",
        locationsRequired: "Le point de départ et la destination sont obligatoires.",
        serviceUnavailable: "Ce service n'est pas encore disponible dans votre zone.",
        generic: "Une erreur est survenue. Merci de réessayer.",
      },
      successNewAccount:
        "Votre demande est envoyée et votre compte Teranga a été créé automatiquement.",
      successExisting: "Votre demande est envoyée et rattachée à votre compte existant.",
      successTitle: "Demande bien reçue !",
      successReference: "Référence de votre demande : #{{id}}",
      estimatedPrice: "Prix estimé : {{amount}} {{currency}}",
      trackCta: "Suivre ma demande",
      newRequestCta: "Faire une nouvelle demande",
    },
    contact: {
      kicker: "Contact direct",
      title: "Une question, un besoin spécifique ?",
      subtitle:
        "WhatsApp Business reste le canal le plus rapide pour échanger directement avec notre équipe.",
      infoTitle: "Coordonnées Teranga",
      ctaWhatsapp: "Écrire sur WhatsApp",
      ctaCall: "Appeler Teranga",
      ctaEmail: "Envoyer un email",
      info: {
        email: "teranga.diaspora.platform@gmail.com",
        phone: "+223 70453345",
        address: "Sebenicoro, Bamako - Mali",
      },
      note:
        "Basés à Bamako, nous accompagnons la diaspora et les résidents locaux avec un suivi clair, humain et professionnel.",
    },
    footer: {
      note:
        "Teranga relie la diaspora et les résidents locaux à une exécution terrain fiable, claire et documentée.",
      resourcesTitle: "Ressources",
      copyright:
        "© {{year}} <0>Teranga</0> - Tous droits réservés.",
    },
  };
export default homePage;
