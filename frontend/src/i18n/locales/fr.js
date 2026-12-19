import financialWorkspace from './financialWorkspace.fr';
import experience from './experience.fr';
import serviceSteps from './serviceSteps.fr';
import workspaceQueue from './workspaceQueue.fr';
import operationsCenter from './operationsCenter.fr';
import dossier from './dossier.fr';
import connectedHome from './connectedHome.fr';
import providerWorkspace from './providerWorkspace.fr';
import roleViews from './roleViews.fr';

import adminUsersPage from './adminUsersPage.fr';
import adminPropertiesPage from './adminPropertiesPage.fr';
import adminOnboardingPage from './adminOnboardingPage.fr';
import auth from './auth.fr';
import deliveryOrders from './deliveryOrders.fr';
import homePage from './homePage.fr';
import adminProviderMobility from './adminProviderMobility.fr';
import deliveryBooking from './deliveryBooking.fr';
import missionCreation from './missionCreation.fr';
import adminProvidersPage from './adminProvidersPage.fr';
import propertiesPage from './propertiesPage.fr';
import missionTracking from './missionTracking.fr';
import mobilityBooking from './mobilityBooking.fr';
import taskEvidencesPage from './taskEvidencesPage.fr';
import taxiRides from './taxiRides.fr';
import operations from './operations.fr';
import serviceOrders from './serviceOrders.fr';
import services from './services.fr';
import projects from './projects.fr';
import financeDashboardPage from './financeDashboardPage.fr';
import orderDetail from './orderDetail.fr';
import dashboard from './dashboard.fr';
import helpSupportPage from './helpSupportPage.fr';
import nav from './nav.fr';
import seo from './seo.fr';
import productCatalogPage from './productCatalogPage.fr';
import privacyPage from './privacyPage.fr';
import serviceMission from './serviceMission.fr';
import tasksPage from './tasksPage.fr';
import projectDetail from './projectDetail.fr';
import termsPage from './termsPage.fr';
import transactionsPage from './transactionsPage.fr';
import orders from './orders.fr';
import adminServicesPage from './adminServicesPage.fr';
import legalPage from './legalPage.fr';
import settingsPage from './settingsPage.fr';
import adminPhoneOrder from './adminPhoneOrder.fr';
import adminProductsPage from './adminProductsPage.fr';
import missionPricingAdmin from './missionPricingAdmin.fr';
import mobilityDispatch from './mobilityDispatch.fr';
import orderTransactions from './orderTransactions.fr';
import changePasswordPage from './changePasswordPage.fr';
import notifications from './notifications.fr';
import activities from './activities.fr';
import adminTradeCategoriesPage from './adminTradeCategoriesPage.fr';
import serviceTracking from './serviceTracking.fr';
import adminAgentsPage from './adminAgentsPage.fr';
import adminPropertyListingsPage from './adminPropertyListingsPage.fr';
const fr = {
  topBar: {
    home: 'Teranga — Accueil',
    territory: 'Pays et région d’intervention',
    territoryHint: 'Ce périmètre détermine les offres et les outils disponibles selon votre rôle.',
    legal: 'Informations légales',
    unread: '{{count}} information(s) à lire',
  },
  roleViews,
  transportWorkspace: {
    positionUnavailable: 'Position GPS indisponible. Les statuts de prise en charge restent la référence.',
    optionalReport: 'Ajouter un compte rendu et des justificatifs (facultatif)',
    declined: 'Offre refusée. Teranga peut organiser une autre prise en charge.',
    offerDeadline: 'Répondez à cette offre avant le {{date}}.',
    offerExpired: 'Le délai de réponse est dépassé. Actualisez pour connaître la nouvelle prise en charge.',
    collectedLabel: 'Montant reçu à la remise ({{currency}}, facultatif)',
    collectedHint: 'Déclarez seulement la somme effectivement reçue. Elle sera conservée à la remise du colis pour vérification, séparément du journal des paiements.',
    collectedSaved: 'Montant déclaré à la remise : {{amount}} {{currency}}. Cette déclaration reste à rapprocher des paiements enregistrés.',
    collectedRecorded: 'Montant déclaré par le livreur (à rapprocher)',
  },
  providerWorkspace,
  unifiedRequests: {
    hint: 'Services, projets et commandes : retrouvez toutes vos demandes et ouvrez leur dossier pour agir.',
    create: 'Créer une demande', service: 'Demander un service', kind: { project: 'Projet', order: 'Commande' },
    next: { following: 'Suivez la prise en charge et l’avancement de votre demande dans le dossier.', review: 'Le résultat est disponible. Consultez les justificatifs avant de confirmer.', closed: 'Le suivi est terminé. Le dossier reste consultable.' },
  },
  propertySimple: {
    title: 'Biens', mine: 'Mes biens', hint: 'Ouvrez un bien pour retrouver ses informations, ses documents et les interventions qui le concernent.', new: 'Ajouter un bien', edit: 'Modifier le bien', create: 'Enregistrer le bien', open: 'Ouvrir le bien',
    search: 'Nom, adresse ou ville du bien', empty: 'Aucun bien pour ces critères.', failed: 'Impossible de charger les biens. Réessayez.', inaccessible: 'Ce bien est inaccessible ou indisponible.',
    back: 'Retour aux biens', backProperty: 'Retour au bien', request: 'Demander une intervention', requests: 'Demandes liées au bien', openRequest: 'Ouvrir la demande', openIntervention: 'Ouvrir l’intervention',
    files: 'Photos et documents', fileNumber: 'Document {{count}}', manageFiles: 'Gérer les documents existants', removeFile: 'Retirer à l’enregistrement', options: 'Informations complémentaires', details: 'Informations et gestion du bien',
    surfaceArea: 'Surface (m²)', roomCount: 'Nombre de pièces', postalCode: 'Code postal', required: 'Renseignez le nom, l’adresse et la ville du bien, ainsi que son propriétaire si nécessaire.', invalidSize: 'Vérifiez la surface et le nombre de pièces.', historyFailed: 'L’historique est indisponible. Réessayez.', noHistory: 'Aucun élément pour le moment.',
  },
  projectSimple: {
    searchAdmin: 'Titre, description ou client du projet',
    title: 'Projets', mine: 'Mes projets', new: 'Nouveau projet', hide: 'Fermer le formulaire', edit: 'Modifier le projet', create: 'Créer le projet',
    hint: 'Ouvrez un projet pour retrouver son avancement, ses documents et ses paiements.',
    createHint: 'Décrivez votre projet. Son organisation et ses paiements seront suivis dans le même dossier.',
    options: 'Budget et informations complémentaires', budget: 'Budget prévu (facultatif)', map: 'Préciser la position sur la carte (facultatif)',
    required: 'Donnez un titre au projet et choisissez le client si nécessaire.', invalidBudget: 'Saisissez un budget positif ou nul.', peopleFailed: 'Les clients ou agents sont indisponibles. Réessayez.',
    search: 'Titre ou description du projet', filters: 'Avancement et tri', status: 'Avancement', sortNewest: 'Plus récents', sortOldest: 'Plus anciens', sortTitle: 'Titre A à Z', empty: 'Aucun projet pour ces critères.', open: 'Ouvrir le projet',
  },
  shopFlow: {
    catalogueHint: 'Choisissez un article et sa quantité. Le suivi, les paiements et les reçus se retrouvent dans votre commande.',
    moreFilters: 'Prix et tri', total: 'Total des articles', note: 'Précision pour la commande (facultatif)',
    followHint: 'Votre commande ouvrira un dossier pour suivre sa préparation, sa livraison et ses paiements. Le paiement se fait hors de Teranga.',
    overStock: 'Il reste {{count}} article(s). Réduisez la quantité.', unavailable: 'Article indisponible à la commande.',
    loginToBrowse: 'Connectez-vous pour consulter les articles disponibles et passer commande.',
    loginToOrder: 'Se connecter pour commander', checkingAccess: 'Vérification de votre accès…',
    accessError: 'Impossible de vérifier votre accès à la commande.', articleInfo: 'Informations sur l’article', backArticle: 'Retour à l’article',
  },
  ordersSimple: {
    title: 'Commandes', clientTitle: 'Mes commandes', invalidQuantity: 'Saisissez une quantité entière supérieure à zéro.',
    hint: 'Ouvrez une commande pour retrouver ses articles, son suivi, ses paiements et ses reçus.',
    createHint: 'Choisissez un article ou décrivez une commande personnalisée. Vous suivrez tout dans le même dossier.',
    customOrder: 'Commande personnalisée, sans article du catalogue', needOrder: 'Choisissez un article ou décrivez votre commande.',
    catalogFailed: 'Le catalogue est indisponible. Réessayez ou décrivez votre commande sans article.',
    priceOptions: 'Adapter le prix (responsable)', filters: 'Filtrer par avancement ou paiement',
  },
  ...experience,
  serviceSteps,
  workspaceQueue,
  operationsCenter,
  dossier,
  connectedHome,
  financialWorkspace,
  agentCoordination: {
    availableMinutes: 'Durée de disponibilité (minutes)', availableUntil: 'Disponible jusqu’au', expired: 'Votre disponibilité a expiré. Confirmez-la à nouveau pour recevoir des demandes.',
    startBefore: 'Démarrer dans l’application avant', startHint: 'Déclarez le démarrage avant de commencer sur le terrain. Sans démarrage dans le délai indiqué, une affectation automatique peut être confiée à un autre agent.',
    title: 'Disponibilité et prises en charge', hint: 'En vous déclarant disponible, vous autorisez les affectations automatiques dans votre périmètre. La charge comprend les services, projets et commandes.',
    available: 'Disponible pour de nouvelles demandes', capacity: 'Capacité simultanée', load: '{{count}} prise(s) en charge active(s)',
    proofHint: 'Ouvrez le détail pour ajouter votre justificatif de réalisation avant de terminer.',
    statuses: { validated: 'Projet validé', delivered: 'Commande livrée', cancelled: 'Annulée', refunded: 'Remboursée', created: 'À démarrer', in_progress: 'En cours', completed: 'Validation du client attendue', processing: 'En préparation', paid: 'Paiement enregistré', shipped: 'En livraison' },
    actions: { validated: 'Confirmer la réalisation du projet', in_progress: 'Démarrer le projet', completed: 'Remettre au client', processing: 'Commencer la préparation', shipped: 'Confirmer l’expédition', delivered: 'Confirmer la livraison' },
  },
  completion: { connectionInterrupted: 'Actualisation interrompue. Les dernières informations et votre saisie sont conservées. Réessayez quand la connexion revient.', prepare: 'Préparer la remise au client', title: 'Compte rendu de la prestation', summary: 'Travaux réalisés, résultat et points à signaler', requiredFiles: 'Justificatifs attendus',
    files: 'Ajouter des justificatifs', filesHint: 'Trois fichiers maximum par envoi. Les fichiers déjà enregistrés sont conservés.',
    fileKind: 'Nature des justificatifs', detectKind: 'Détecter selon le fichier', save: 'Enregistrer le compte rendu',
    saved: 'Compte rendu enregistré. Vous pouvez terminer la prestation lorsque les justificatifs attendus sont présents.', failed: 'Impossible d’enregistrer le compte rendu.' },
  operations,
  accessibility: {
    skipToContent: "Aller directement au contenu principal",
  },
  language: {
    label: "Langue",
    fr: "Fran\u00E7ais",
    en: "Anglais",
    saveError: "L\u2019affichage a chang\u00E9, mais cette langue n\u2019a pas pu \u00EAtre enregistr\u00E9e sur votre compte.",
  },
  roles: {
    admin: "ADMINISTRATEUR",
    agent: "AGENT",
    client: "CLIENT",
    master: "MASTER",
    provider: "PRESTATAIRE",
  },
  nav,
  footer: {
    copyrightPrefix: "(c) {{year}}",
    copyrightSuffix: ". Tous droits r\u00E9serv\u00E9s.",
    links: {
      helpSupport: "Aide & Support",
      privacy: "Confidentialit\u00E9",
      terms: "Conditions",
      legal: "Mentions l\u00E9gales",
    },
  },
  auth,
  common: {
    currencyFromOperation: "Devise de l’opération",
    currencyFromService: "Devise du service",
    loading: "Chargement\u2026",
    refresh: "Rafra\u00EEchir",
    back: "Retour",
    backToOrders: "Retour commandes",
    viewDetails: "Voir le d\u00E9tail",
    resetFilters: "R\u00E9initialiser les filtres",
    resetAllFilters: "R\u00E9initialiser tous les filtres",
    none: "Aucun",
    notAvailable: "N/A",
    dash: "\u2014",
    locationLabel: "Zone",
    countryLabel: "Pays",
    regionLabel: "R\u00E9gion",
    confirmModal: {
      title: "Confirmation",
      message: "Voulez-vous continuer ?",
      confirm: "Confirmer",
      cancel: "Annuler",
      delete: "Supprimer {{entity}} ?",
      deleteNamed: "Supprimer {{entity}} \u00AB {{name}} \u00BB ?",
      entities: {
        service: "ce service",
        category: "cette catégorie",
        evidence: "cette preuve",
        property: "ce bien",
        project: "ce projet",
        projectDocument: "ce document",
        projectPhase: "cette phase",
        user: "cet utilisateur",
        order: "cette commande",
        orderItem: "cet article",
        product: "ce produit",
        country: "ce pays",
        region: "cette région",
        notification: "cette notification",
        activity: "cette activité",
        transaction: "cette transaction",
        missionPricingRule: "cette règle de tarification",
        tradeCategory: "cette filière",
        propertyListing: "cette annonce",
      },
    },
    toast: {
      close: "Fermer la notification",
    },
  },
  dashboard,
  services,
  dossierHub: {
    kicker: "Mon patrimoine et mes projets",
    title: "Biens et projets",
    subtitle: "Regroupez ici vos biens et vos projets de suivi au long cours.",
    loading: "Chargement de vos dossiers\u2026",
    loadError: "Impossible de charger le r\u00E9sum\u00E9 de vos dossiers.",
    properties: {
      title: "Mes biens",
      description: "Maisons, terrains, commerces, v\u00E9hicules et autres biens suivis par Teranga.",
      action: "Ouvrir mes biens",
    },
    projects: {
      title: "Mes projets",
      description: "Chantiers et projets complexes avec phases, documents et suivi financier.",
      action: "Ouvrir mes projets",
    },
  },
  serviceOrders,
  serviceTracking,
  serviceAgent: {
    kicker: "Interventions",
    title: "Mes services",
    subtitle: "Une action principale \u00E0 la fois : commencer, terminer, puis attendre la confirmation du client.",
    active: "\u00C0 traiter",
    completed: "Confirm\u00E9s",
    activeTitle: "Services \u00E0 traiter",
    historyTitle: "Services confirm\u00E9s",
    activeEmpty: "Aucun service ne demande votre intervention.",
    emptyTitle: "Aucun service affect\u00E9",
    emptyHint: "Les nouveaux services appara\u00EEtront automatiquement ici.",
    unknownClient: "Client",
    waitingValidation: "Travail termin\u00E9 - en attente de confirmation du client.",
    details: "Voir les d\u00E9tails",
  },
  serviceAdmin: {
    phoneOrder: "Nouvelle demande par appel",
    toAssign: "\u00C0 affecter",
    inProgress: "En cours",
    completed: "Termin\u00E9s",
    priorityTitle: "\u00C0 affecter maintenant",
    priorityHint: "Choisissez simplement un intervenant pour chaque nouvelle demande.",
    unassigned: "Sans intervenant",
    assignWorker: "Affecter un intervenant",
    chooseProvider: "Choisir un prestataire",
    manualAssignment: "Choisir manuellement",
    chooseAgent: "Choisir un agent",
    noWorker: "Aucun intervenant compatible n'est disponible dans ce secteur.",
  },
  servicePhoneOrder: {
    kicker: "Services par appel",
    title: "Nouvelle demande de service",
    subtitle: "Demandez seulement le t\u00E9l\u00E9phone, le besoin et le lieu. Le reste est facultatif.",
    submit: "Cr\u00E9er la demande",
    submitFailed: "Impossible de cr\u00E9er la demande. R\u00E9essayez.",
    success: "Demande de service cr\u00E9\u00E9e avec succ\u00E8s.",
    newOrder: "Nouvelle demande",
  },
  serviceProvider: {
    title: "Mes prestations",
    subtitle: "Acceptez une demande puis suivez une seule action \u00E0 la fois.",
    empty: "Aucune prestation disponible pour le moment.",
    newOffer: "Nouvelle demande",
    accept: "Accepter",
    decline: "Refuser",
  },
  serviceMission,
  projects,
  projectDetail,
  adminProjects: {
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
  },
  orders,
  orderDetail,
  orderTransactions,
  transactionsPage,
  serviceTransactions: {
    loading: "Chargement des transactions du service\u2026",
    unauthenticated: "Utilisateur non authentifi\u00E9.",
    header: {
      kicker: "Op\u00E9rations li\u00E9es au service #{{id}}",
      title: "Transactions du service",
      subtitle:
        "Suivez et ajoutez des transactions rattach\u00E9es aux t\u00E2ches du service.",
      viewTasks: "Voir t\u00E2ches",
    },
    form: {
      title: "Ajouter une transaction",
      typeLabel: "Type de transaction",
      amountLabel: "Montant",
      amountPlaceholder: "15000",
      currencyLabel: "Devise",
      taskLabel: "Lier \u00E0 une t\u00E2che (optionnel)",
      taskPlaceholder: "\u2014 Aucune t\u00E2che \u2014",
      taskFallback: "T\u00E2che #{{id}}",
      descriptionLabel: "Description",
      descriptionPlaceholder: "Description ou d\u00E9tails\u2026",
      proofLabel: "Pi\u00E8ce justificative (PDF, JPG, PNG)",
      proofSelectedLabel: "Fichier s\u00E9lectionn\u00E9 :",
      submit: "Ajouter la transaction",
      submitting: "Ajout\u2026",
    },
    history: {
      title: "Historique des transactions",
      empty: "Aucune transaction enregistr\u00E9e.",
      descriptionFallback: "Aucune description",
      taskLabel: "T\u00E2che",
      taskIdLabel: "ID",
      proofLabel: "Preuve",
      attachmentFallback: "Pi\u00E8ce jointe",
      previewAvailable: "Aper\u00E7u disponible",
      format: "Format : {{ext}}",
      createdBy: "Enregistr\u00E9 par {{name}}",
      dateUnknown: "Date inconnue",
      proofImage: "IMAGE",
      proofPdf: "PDF",
      proofFile: "FICHIER",
    },
    alerts: {
      serviceNotFound: "Service introuvable.",
      invalidAmount: "Montant invalide.",
      createSuccess: "Transaction ajout\u00E9e avec succ\u00E8s.",
      createError: "Erreur lors de l\u2019ajout de la transaction.",
    },
  },
  transactions: {
    type: {
      revenue: "Revenu",
      expense: "D\u00E9pense",
      commission: "Commission",
      adjustment: "Ajustement",
    },
    status: {
      pending: "En attente",
      completed: "Effectu\u00E9e",
      cancelled: "Annul\u00E9e",
    },
  },
  currency: {
    XOF: "Franc CFA (XOF)",
    XAF: "Franc CFA (XAF)",
    EUR: "Euro (\u20AC)",
    USD: "Dollar US ($)",
    GBP: "Livre sterling (\u00A3)",
  },
  propertiesPage,
  adminUsersPage,
  adminAgentsPage,
  mobilityDispatch,
  sharedRide: {
    kicker: "Course partagée",
    statusLabel: "État de la course",
    verifiedDriver: "Chauffeur vérifié par Teranga",
    refresh: "Actualiser",
    positionRecent: "Dernière position reçue il y a {{seconds}} secondes",
    positionOld: "Dernière position ancienne ({{seconds}} secondes)",
    noPosition: "Aucune position n'a été transmise. La course reste suivie par ses statuts.",
    lowNetworkNote: "La position est facultative et peut être ancienne lorsque le réseau est faible.",
    callTeranga: "Appeler Teranga",
    errors: {
      load: "Ce lien est invalide, expiré ou momentanément indisponible.",
    },
  },
  adminPhoneOrder,
  adminServicesPage,
  adminProvidersPage,
  adminProviderMobility,
  adminPropertiesPage,
  adminCategoriesPage: {
    title: "Gestion des cat\u00E9gories",
    loading: "Chargement\u2026",
    loadingCategories: "Chargement des cat\u00E9gories\u2026",
    empty: "Aucune cat\u00E9gorie trouv\u00E9e.",
    searchPlaceholder: "Rechercher une cat\u00E9gorie par nom\u2026",
    labels: {
      connectedAs: "Connect\u00E9 en tant que {{email}} ({{role}})",
      scope: "Scope :",
      countryId: "Pays #{{id}}",
      regionId: "R\u00E9gion #{{id}}",
    },
    badges: {
      master: "MASTER",
      readOnly: "Lecture seule",
    },
    buttons: {
      hideForm: "Masquer le formulaire",
      showForm: "Nouvelle cat\u00E9gorie",
      refresh: "Rafra\u00EEchir",
      cancel: "Annuler",
      saving: "Enregistrement\u2026",
      update: "Mettre \u00E0 jour",
      create: "Ajouter",
    },
    form: {
      nameLabel: "Nom de la cat\u00E9gorie *",
      namePlaceholder: "Ex : Informatique",
      descriptionLabel: "Description (optionnelle)",
      descriptionPlaceholder: "Description de la cat\u00E9gorie\u2026",
    },
    table: {
      emptyValue: "\u2014",
      edit: "Modifier",
      delete: "Supprimer",
    },
    errors: {
      sessionLoad: "Erreur lors du chargement de la session.",
      load: "Erreur lors du chargement des cat\u00E9gories.",
      forbidden: "Acc\u00E8s interdit.",
      nameRequired: "Le nom est requis.",
      save: "Erreur lors de l’enregistrement de la cat\u00E9gorie.",
      delete: "Erreur lors de la suppression.",
    },
    alerts: {
      updated: "Cat\u00E9gorie mise \u00E0 jour.",
      created: "Cat\u00E9gorie ajout\u00E9e.",
    },
  },
  adminTradeCategoriesPage,
  adminMetricsPage: {
    title: "Monitoring applicatif (lecture seule)",
    lastUpdated: "Derni\u00E8re mise \u00E0 jour :",
    loading: "Chargement des m\u00E9triques\u2026",
    emptyValue: "\u2014",
    buttons: {
      refresh: "Rafra\u00EEchir",
    },
    errors: {
      load: "Impossible de charger les m\u00E9triques.",
    },
    cards: {
      totalRequests: "Requ\u00EAtes totales",
      errors5xx: "Erreurs 5xx",
      avgLatency: "Latence moyenne",
      avgDbLatency: "Latence SQL moyenne",
      avgAppLatency: "Temps app moyen",
      avgSqlQueries: "Requ\u00EAtes SQL / requ\u00EAte",
      maxLatency: "Max : {{value}}",
    },
    sections: {
      httpStatus: "Statuts HTTP",
      httpMethods: "M\u00E9thodes HTTP",
      topRoutes: "Top routes",
      slowRoutes: "Routes les plus lentes",
      recentErrors: "Erreurs r\u00E9centes (5xx)",
      slowRequests: "Requ\u00EAtes lentes",
    },
    items: {
      status: "Statut {{code}}",
      threshold: "seuil {{value}}",
      db: "SQL {{value}}",
      app: "app {{value}}",
      queries: "{{count}} req. SQL",
      avg: "moy. {{value}}",
      max: "max {{value}}",
      avgQueries: "moy. SQL {{count}}",
    },
  },
  adminOnboardingPage,
  agentServicesPage: {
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
  },
  changePasswordPage,
  financeDashboardPage,
  homePage,
  publicTransportOrder: {
    callFirst: {
      kicker: "Commande assistée",
      title: "Vous préférez parler à quelqu'un ?",
      subtitle: "Appelez-nous : un membre de l'équipe prend votre commande et vous accompagne.",
      call: "Appeler Teranga",
      whatsapp: "Écrire sur WhatsApp",
    },
    online: {
      title: "Commander directement en ligne",
      subtitle: "Deux adresses et un numéro de téléphone suffisent.",
    },
    backHome: "Retour à l'accueil",
    noAccountHint: "Aucun compte préalable nécessaire : votre espace est créé automatiquement.",
    taxi: {
      seoTitle: "Commander un Teranga Taxi",
      seoDescription: "Commandez une course Teranga Taxi avec départ, destination et suivi.",
      title: "Commander un Teranga Taxi",
      subtitle:
        "Indiquez votre point de départ et votre destination. Le tarif est estimé selon la distance routière.",
      defaultTitle: "Course Teranga Taxi",
    },
    delivery: {
      seoTitle: "Commander une livraison Teranga",
      seoDescription: "Commandez une livraison avec retrait, destination et suivi.",
      title: "Commander une livraison",
      subtitle:
        "Indiquez le point de retrait et la destination du colis. Le tarif est estimé selon la distance routière.",
      defaultTitle: "Livraison de colis",
    },
  },
  mobilityBooking,
  deliveryBooking,
  missionCreation,
  missionPricingAdmin,
  missionTracking,
  taxiRides,
  deliveryOrders,
  myMissionsPage: {
    title: "Mes missions",
    subtitle: "Missions filière qui vous sont assignées — exécution ou supervision.",
    loading: "Chargement…",
    empty: "Aucune mission assignée pour le moment.",
    missionFallback: "Mission #{{id}}",
    tradeCategoryUnknown: "Filière inconnue",
    clientLabel: "Client :",
    availability: {
      label: "Ma disponibilité",
      available: "Disponible",
      busy: "En course",
      offline: "Hors service",
      activeVehicle: "Véhicule utilisé maintenant",
      gpsFresh: "Position enregistrée — utile pour proposer les courses proches.",
      gpsRequired: "La position est facultative. Vous pouvez recevoir une course même sans GPS.",
    },
    buttons: {
      refresh: "Rafraîchir",
    },
    errors: {
      load: "Impossible de charger vos missions.",
      availability: "Impossible de modifier votre disponibilité.",
      vehicleRequired: "Choisissez d'abord un véhicule.",
      geolocationUnsupported: "La géolocalisation n'est pas disponible sur cet appareil.",
      geolocationError: "Impossible d'obtenir votre position. Vérifiez l'autorisation de localisation.",
    },
  },
  adminDisputesPage: {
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
  },
  adminPropertyListingsPage,
  propertyListingsPage: {
    seoTitle: "Annonces immobilières",
    seoDescription: "Maisons, appartements et terrains à louer ou à vendre, vérifiés par Teranga.",
    title: "Annonces immobilières",
    subtitle: "Parcourez simplement les maisons, appartements et terrains publiés et vérifiés par Teranga.",
    backHome: "Retour à l'accueil",
    verified: "Annonces publiées par Teranga",
    results: "Biens disponibles",
    loading: "Chargement…",
    empty: "Aucune annonce disponible pour le moment.",
    photoCount_one: "{{count}} photo",
    photoCount_other: "{{count}} photos",
    openListing: "Ouvrir l'annonce {{title}}",
    viewDetails: "Voir",
    type: {
      house: "Maison",
      apartment: "Appartement",
      land: "Terrain",
    },
    transactionType: {
      rent: "À louer",
      sale: "À vendre",
    },
  },
  propertyListingDetailPage: {
    backToList: "Toutes les annonces",
    notFound: "Cette annonce n'est plus disponible.",
    seoDescriptionFallback: "Annonce immobilière publiée par Teranga.",
    callCta: "Appeler",
    whatsappCta: "WhatsApp",
    whatsappPrefill: "Bonjour, je suis intéressé(e) par l'annonce « {{title}} » sur Teranga.",
    noContact: "Contact indisponible pour cette annonce, réessayez plus tard.",
    descriptionTitle: "À propos de ce bien",
    contactTitle: "Intéressé par ce bien ?",
    contactHint: "Échangez directement avec Teranga. Nous vérifions la demande avant de vous orienter.",
    openGallery_one: "Voir {{count}} photo",
    openGallery_other: "Voir les {{count}} photos",
    photoButtonLabel: "Ouvrir la photo {{current}} sur {{total}}",
    galleryCounter: "Photo {{current}} sur {{total}}",
    photoLabel: "{{title}}, photo {{current}} sur {{total}}",
    closeGallery: "Fermer la galerie",
    previousPhoto: "Photo précédente",
    nextPhoto: "Photo suivante",
  },
  serviceDetailPage: {
    loading: "Chargement…",
    fallbackTitle: "Service #{{id}}",
    typeUnknown: "Type inconnu",
    backToServices: "Retour aux services",
    labels: {
      address: "Adresse",
      budget: "Budget",
      client: "Client",
      agent: "Agent",
      createdAt: "Créé le",
    },
    buttons: {
      viewTasks: "Voir les tâches",
      viewTransactions: "Voir les transactions",
    },
    actionHubTitle: "Gérer ce service",
    actionHubHint: "Consultez les tâches, les preuves et les mouvements liés à ce service.",
    nextAction: "Prochaine action : {{action}}",
    tasksHint: "Découper et suivre les interventions.",
    transactionsHint: "Consulter les dépenses, recettes et justificatifs.",
    errors: {
      load: "Impossible de charger ce service.",
      forbidden: "Vous n'avez pas accès à ce service.",
    },
  },
  legalPage,
  privacyPage,
  termsPage,
  settingsPage,
  helpSupportPage,
  adminProductsPage,
  productCatalogPage,
  productDetailPage: {
    loading: "Chargement du produit\u2026",
    errors: {
      load: "Impossible de charger ce produit pour le moment.",
    },
    notFound: "Produit introuvable.",
    actions: {
      backToCatalog: "\u2190 Retour au catalogue",
    },
    header: {
      catalog: "Catalogue",
      title: "D\u00E9tail du produit",
    },
    images: {
      viewAria: "Voir image {{index}} de {{total}}",
      zoomHint: "Cliquer pour agrandir",
      thumbAria: "Voir la vignette {{index}}",
      thumbAlt: "{{name}} vignette {{index}}",
      noImage: "Aucun visuel disponible",
    },
    info: {
      priceLabel: "Prix",
      stockLabel: "Stock",
      stockAvailable: "{{count}} article disponible",
      stockAvailable_other: "{{count}} articles disponibles",
      stockOut: "Rupture de stock",
      noDescription: "Aucune description disponible.",
    },
    meta: {
      createdAt: "Cr\u00E9\u00E9 le :",
      updatedAt: "Derni\u00E8re mise \u00E0 jour :",
    },
    lightbox: {
      ariaLabel: "Images du produit {{name}}",
      close: "Fermer la lightbox",
      prev: "Image pr\u00E9c\u00E9dente",
      next: "Image suivante",
      imageAlt: "{{name}} (image {{index}})",
      counter: "{{index}} / {{total}}",
    },
  },
  productListPage: {
    loading: "Chargement des produits\u2026",
    errors: {
      load: "Impossible de charger les produits pour le moment.",
    },
    empty: "Aucun produit disponible pour le moment.",
    actions: {
      backHome: "\u2190 Retour \u00E0 l\u2019accueil",
    },
    header: {
      title: "Catalogue des produits",
      subtitle: "Liste simple et rapide de tous les produits disponibles.",
      count: "{{count}} produit",
      count_other: "{{count}} produits",
    },
    card: {
      imageCount: "{{count}} image",
      imageCount_other: "{{count}} images",
      noImage: "Aucun visuel",
      noDescription: "Pas de description.",
      priceLabel: "Prix",
      viewDetails: "Voir le d\u00E9tail",
    },
  },
  tasksPage,
  serviceTasksPage: {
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
  },
  taskEvidencesPage,
  pagination: {
    range: "Affichage {{start}}\u2013{{end}} sur {{total}}",
    empty: "Aucun r\u00E9sultat",
    prev: "Pr\u00E9c\u00E9dent",
    next: "Suivant",
    perPage: "{{count}} / page",
  },
  geo: {
    configuring: 'En préparation',
    localContactMissing: 'Contact local à configurer',
    loading: "Chargement des zones...",
    loadError: "Territoires indisponibles (connexion interrompue).",
    retry: "R\u00E9essayer",
    scope: "P\u00E9rim\u00E8tre",
    countryLabel: "Pays",
    regionLabel: "R\u00E9gion",
    allCountries: "Tous les pays",
    allRegions: "Toutes les r\u00E9gions",
    countryId: "Pays #{{id}}",
    regionId: "R\u00E9gion #{{id}}",
    countryUnknown: "Pays non d\u00E9fini",
  },
  analyticsConsent: {
    title: "Votre confidentialit\u00E9 compte",
    description:
      "Nous utilisons des cookies d\u2019analytics pour mesurer l\u2019audience et am\u00E9liorer l\u2019exp\u00E9rience Teranga. Vous pouvez accepter ou refuser.",
    accept: "Accepter",
    decline: "Refuser",
  },
  errorBoundary: {
    kicker: "Oups, une erreur est survenue",
    title: "Nous travaillons \u00E0 la r\u00E9soudre",
    description:
      "Un incident technique a emp\u00EAch\u00E9 l\u2019affichage de cette page. Merci de r\u00E9essayer ou de recharger l\u2019application.",
    retry: "R\u00E9essayer",
    reload: "Recharger l\u2019application",
    details: "D\u00E9tails techniques",
  },
  financeWidget: {
    loading: "Chargement du graphique...",
    title: "Aper\u00E7u financier",
    titleWithRole: "Aper\u00E7u financier ({{role}})",
  },
  seo,
  notifications,
  activities,
  labels: {
    property: {
      types: {
        house: "Maison",
        apartment: "Appartement",
        land: "Terrain",
        automobile: "Automobile",
        commercial: "Local commercial",
      },
      statuses: {
        active: "Actif",
        inactive: "Inactif",
        sold: "Vendu",
      },
    },
    task: {
      types: {
        repair: "R\u00E9paration",
        visit: "Visite / Inspection",
        administrative: "D\u00E9marche administrative",
        shopping: "Achat / Courses",
        other: "Autre t\u00E2che",
      },
      priorities: {
        normal: "Normale",
        urgent: "Urgente",
        critical: "Critique",
      },
      statuses: {
        created: "Cr\u00E9\u00E9e",
        in_progress: "En cours",
        completed: "Termin\u00E9e",
        validated: "Valid\u00E9e",
        cancelled: "Annul\u00E9e",
      },
    },
    evidence: {
      kinds: {
        photo: "Photo",
        document: "Document",
        receipt: "Re\u00E7u",
        other: "Autre",
      },
    },
    category: {
      statuses: {
        active: "Active",
        inactive: "Inactive",
      },
    },
    product: {
      statuses: {
        active: "Actif",
        inactive: "Inactif",
        archived: "Archiv\u00E9",
      },
    },
    orderItem: {
      statuses: {
        pending: "En attente",
        prepared: "Pr\u00E9par\u00E9",
        fulfilled: "Exp\u00E9di\u00E9 / Livr\u00E9",
        backordered: "En attente de stock",
        returned: "Retourn\u00E9",
        cancelled: "Annul\u00E9",
      },
    },
  },
};

export default fr;
