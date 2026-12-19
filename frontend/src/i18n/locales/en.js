import financialWorkspace from './financialWorkspace.en';
import experience from './experience.en';
import serviceSteps from './serviceSteps.en';
import workspaceQueue from './workspaceQueue.en';
import operationsCenter from './operationsCenter.en';
import dossier from './dossier.en';
import connectedHome from './connectedHome.en';
import providerWorkspace from './providerWorkspace.en';
import roleViews from './roleViews.en';

import adminUsersPage from './adminUsersPage.en';
import adminPropertiesPage from './adminPropertiesPage.en';
import adminOnboardingPage from './adminOnboardingPage.en';
import auth from './auth.en';
import deliveryOrders from './deliveryOrders.en';
import homePage from './homePage.en';
import adminProviderMobility from './adminProviderMobility.en';
import deliveryBooking from './deliveryBooking.en';
import missionCreation from './missionCreation.en';
import adminProvidersPage from './adminProvidersPage.en';
import propertiesPage from './propertiesPage.en';
import missionTracking from './missionTracking.en';
import mobilityBooking from './mobilityBooking.en';
import taskEvidencesPage from './taskEvidencesPage.en';
import taxiRides from './taxiRides.en';
import operations from './operations.en';
import serviceOrders from './serviceOrders.en';
import services from './services.en';
import projects from './projects.en';
import financeDashboardPage from './financeDashboardPage.en';
import orderDetail from './orderDetail.en';
import dashboard from './dashboard.en';
import helpSupportPage from './helpSupportPage.en';
import nav from './nav.en';
import seo from './seo.en';
import productCatalogPage from './productCatalogPage.en';
import privacyPage from './privacyPage.en';
import serviceMission from './serviceMission.en';
import tasksPage from './tasksPage.en';
import projectDetail from './projectDetail.en';
import termsPage from './termsPage.en';
import transactionsPage from './transactionsPage.en';
import orders from './orders.en';
import adminServicesPage from './adminServicesPage.en';
import legalPage from './legalPage.en';
import settingsPage from './settingsPage.en';
import adminPhoneOrder from './adminPhoneOrder.en';
import adminProductsPage from './adminProductsPage.en';
import missionPricingAdmin from './missionPricingAdmin.en';
import mobilityDispatch from './mobilityDispatch.en';
import orderTransactions from './orderTransactions.en';
import changePasswordPage from './changePasswordPage.en';
import notifications from './notifications.en';
import activities from './activities.en';
import adminTradeCategoriesPage from './adminTradeCategoriesPage.en';
import serviceTracking from './serviceTracking.en';
import adminAgentsPage from './adminAgentsPage.en';
import adminPropertyListingsPage from './adminPropertyListingsPage.en';
const en = {
  topBar: {
    home: 'Teranga — Home',
    territory: 'Service country and region',
    territoryHint: 'This scope determines available offers and tools according to your role.',
    legal: 'Legal information',
    unread: '{{count}} unread update(s)',
  },
  roleViews,
  transportWorkspace: {
    positionUnavailable: 'GPS position unavailable. Work progress is tracked through the status updates.',
    optionalReport: 'Add a report and supporting files (optional)',
    declined: 'Offer declined. Teranga can arrange another assignment.',
    offerDeadline: 'Respond to this offer before {{date}}.',
    offerExpired: 'The response deadline has passed. Refresh to check the latest assignment.',
    collectedLabel: 'Amount received on delivery ({{currency}}, optional)',
    collectedHint: 'Declare only the amount actually received. It will be saved when the parcel is handed over for review, separately from the payment journal.',
    collectedSaved: 'Amount declared on delivery: {{amount}} {{currency}}. This declaration still needs to be reconciled with recorded payments.',
    collectedRecorded: 'Amount declared by the courier (to reconcile)',
  },
  providerWorkspace,
  unifiedRequests: {
    hint: 'Services, projects and orders: find all your requests and open their case to take action.',
    create: 'Create a request', service: 'Request a service', kind: { project: 'Project', order: 'Order' },
    next: { following: 'Follow how your request is assigned and progresses in the case.', review: 'The result is available. Check the supporting documents before confirming.', closed: 'Tracking is complete. The case remains available.' },
  },
  propertySimple: {
    title: 'Properties', mine: 'My properties', hint: 'Open a property to find its information, documents and related interventions.', new: 'Add property', edit: 'Edit property', create: 'Save property', open: 'Open property',
    search: 'Property name, address or city', empty: 'No properties match these criteria.', failed: 'Unable to load properties. Try again.', inaccessible: 'This property is inaccessible or unavailable.',
    back: 'Back to properties', backProperty: 'Back to property', request: 'Request an intervention', requests: 'Requests linked to the property', openRequest: 'Open request', openIntervention: 'Open intervention',
    files: 'Photos and documents', fileNumber: 'Document {{count}}', manageFiles: 'Manage existing documents', removeFile: 'Remove when saving', options: 'Additional information', details: 'Property information and management',
    surfaceArea: 'Area (m²)', roomCount: 'Number of rooms', postalCode: 'Postal code', required: 'Enter the property name, address, city and owner when required.', invalidSize: 'Check the area and number of rooms.', historyFailed: 'History is unavailable. Try again.', noHistory: 'No entries yet.',
  },
  projectSimple: {
    searchAdmin: 'Project title, description or customer',
    title: 'Projects', mine: 'My projects', new: 'New project', hide: 'Close form', edit: 'Edit project', create: 'Create project',
    hint: 'Open a project to find its progress, documents and payments.',
    createHint: 'Describe your project. Its organisation and payments will be tracked in the same dossier.',
    options: 'Budget and additional information', budget: 'Planned budget (optional)', map: 'Specify a map position (optional)',
    required: 'Give your project a title and select the customer when required.', invalidBudget: 'Enter a positive or zero budget.', peopleFailed: 'Customers or agents are unavailable. Try again.',
    search: 'Project title or description', filters: 'Progress and sorting', status: 'Progress', sortNewest: 'Newest', sortOldest: 'Oldest', sortTitle: 'Title A to Z', empty: 'No projects match these criteria.', open: 'Open project',
  },
  shopFlow: {
    catalogueHint: 'Choose an article and quantity. Track progress, payments and receipts in your order.',
    moreFilters: 'Price and sorting', total: 'Items total', note: 'Order instructions (optional)',
    followHint: 'Your order opens a dossier to track preparation, delivery and payments. Payment takes place outside Teranga.',
    overStock: '{{count}} item(s) remain. Reduce the quantity.', unavailable: 'Article unavailable to order.',
    loginToBrowse: 'Sign in to view available articles and place an order.',
    loginToOrder: 'Sign in to order', checkingAccess: 'Checking your access…',
    accessError: 'Unable to check your access to ordering.', articleInfo: 'Article information', backArticle: 'Back to article',
  },
  ordersSimple: {
    title: 'Orders', clientTitle: 'My orders', invalidQuantity: 'Enter a whole quantity greater than zero.',
    hint: 'Open an order to find its items, progress, payments and receipts.',
    createHint: 'Choose an item or describe a custom order. Everything will be tracked in the same case.',
    customOrder: 'Custom order without a catalogue item', needOrder: 'Choose an item or describe your order.',
    catalogFailed: 'The catalogue is unavailable. Retry or describe your order without an item.',
    priceOptions: 'Adjust the price (manager)', filters: 'Filter by progress or payment',
  },
  ...experience,
  serviceSteps,
  workspaceQueue,
  operationsCenter,
  dossier,
  connectedHome,
  financialWorkspace,
  agentCoordination: {
    availableMinutes: 'Availability duration (minutes)', availableUntil: 'Available until', expired: 'Your availability has expired. Confirm it again to receive requests.',
    startBefore: 'Start in the application before', startHint: 'Declare the start before working in the field. Without a start within the stated window, an automatic assignment may go to another agent.',
    title: 'Availability and assignments', hint: 'Being available authorizes automatic assignments within your territory. Capacity includes services, projects and orders.',
    available: 'Available for new requests', capacity: 'Concurrent capacity', load: '{{count}} active assignment(s)',
    proofHint: 'Open the details to attach your completion evidence before finishing.',
    statuses: { validated: 'Project validated', delivered: 'Order delivered', cancelled: 'Cancelled', refunded: 'Refunded', created: 'Ready to start', in_progress: 'In progress', completed: 'Awaiting customer validation', processing: 'Preparing', paid: 'Payment recorded', shipped: 'In delivery' },
    actions: { validated: 'Confirm project completion', in_progress: 'Start project', completed: 'Submit to customer', processing: 'Start preparation', shipped: 'Confirm shipment', delivered: 'Confirm delivery' },
  },
  completion: { connectionInterrupted: 'Refresh interrupted. Your last information and input are retained. Try again when the connection returns.', prepare: 'Prepare the customer handover', title: 'Service completion report', summary: 'Work performed, outcome and issues to report', requiredFiles: 'Required evidence',
    files: 'Add supporting files', filesHint: 'Up to three files per submission. Previously saved files are retained.',
    fileKind: 'Evidence type', detectKind: 'Detect from file', save: 'Save report',
    saved: 'Report saved. You can complete the service once the required evidence is present.', failed: 'Unable to save the report.' },
  operations,
  accessibility: {
    skipToContent: "Skip to main content",
  },
  language: {
    label: "Language",
    fr: "French",
    en: "English",
    saveError: "The display changed, but this language could not be saved to your account.",
  },
  roles: {
    admin: "ADMIN",
    agent: "AGENT",
    client: "CLIENT",
    master: "MASTER",
    provider: "PROVIDER",
  },
  nav,
  footer: {
    copyrightPrefix: "\u00A9 {{year}}",
    copyrightSuffix: ". All rights reserved.",
    links: {
      helpSupport: "Help & Support",
      privacy: "Privacy",
      terms: "Terms",
      legal: "Legal",
    },
  },
  auth,
  common: {
    currencyFromOperation: "Operation currency",
    currencyFromService: "Service currency",
    loading: "Loading…",
    refresh: "Refresh",
    back: "Back",
    backToOrders: "Back to orders",
    viewDetails: "View details",
    resetFilters: "Reset filters",
    resetAllFilters: "Reset all filters",
    none: "None",
    notAvailable: "N/A",
    dash: "—",
    locationLabel: "Location",
    countryLabel: "Country",
    regionLabel: "Region",
    confirmModal: {
      title: "Confirmation",
      message: "Do you want to continue?",
      confirm: "Confirm",
      cancel: "Cancel",
      delete: "Delete {{entity}}?",
      deleteNamed: "Delete {{entity}} \"{{name}}\"?",
      entities: {
        service: "this service",
        category: "this category",
        evidence: "this evidence",
        property: "this property",
        project: "this project",
        projectDocument: "this document",
        projectPhase: "this phase",
        user: "this user",
        order: "this order",
        orderItem: "this item",
        product: "this product",
        country: "this country",
        region: "this region",
        notification: "this notification",
        activity: "this activity",
        transaction: "this transaction",
        missionPricingRule: "this pricing rule",
        tradeCategory: "this trade category",
        propertyListing: "this listing",
      },
    },
    toast: {
      close: "Close notification",
    },
  },
  dashboard,
  services,
  dossierHub: {
    kicker: "My assets and projects",
    title: "Properties and projects",
    subtitle: "Find your properties and long-running projects in one place.",
    loading: "Loading your cases...",
    loadError: "Unable to load your case summary.",
    properties: {
      title: "My properties",
      description: "Homes, land, businesses, vehicles, and other assets managed with Teranga.",
      action: "Open my properties",
    },
    projects: {
      title: "My projects",
      description: "Construction and complex projects with phases, documents, and financial tracking.",
      action: "Open my projects",
    },
  },
  serviceOrders,
  serviceTracking,
  serviceAgent: {
    kicker: "Jobs",
    title: "My services",
    subtitle: "One main action at a time: start, complete, then wait for client confirmation.",
    active: "To handle",
    completed: "Confirmed",
    activeTitle: "Services to handle",
    historyTitle: "Confirmed services",
    activeEmpty: "No service currently needs your attention.",
    emptyTitle: "No assigned service",
    emptyHint: "New services will appear here automatically.",
    unknownClient: "Client",
    waitingValidation: "Work completed - waiting for client confirmation.",
    details: "View details",
  },
  serviceAdmin: {
    phoneOrder: "New request by phone",
    toAssign: "To assign",
    inProgress: "In progress",
    completed: "Completed",
    priorityTitle: "Assign now",
    priorityHint: "Simply choose a worker for each new request.",
    unassigned: "No worker",
    assignWorker: "Assign a worker",
    chooseProvider: "Choose a provider",
    manualAssignment: "Choose manually",
    chooseAgent: "Choose an agent",
    noWorker: "No compatible worker is available in this area.",
  },
  servicePhoneOrder: {
    kicker: "Services by phone",
    title: "New service request",
    subtitle: "Only ask for the phone number, the need and the location. Everything else is optional.",
    submit: "Create request",
    submitFailed: "Unable to create the request. Try again.",
    success: "Service request created successfully.",
    newOrder: "New request",
  },
  serviceProvider: {
    title: "My service jobs",
    subtitle: "Accept a request, then follow one action at a time.",
    empty: "No service job is available right now.",
    newOffer: "New request",
    accept: "Accept",
    decline: "Decline",
  },
  serviceMission,
  projects,
  projectDetail,
  adminProjects: {
    loading: "Loading…",
    title: "Project management",
    subtitle:
      "Track client projects, assign agents, and manage related transactions.",
    scope: {
      badge: {
        master: "MASTER",
        admin: "ADMIN",
      },
      perimeter: "Scope:",
      country: "Country #{{id}}",
      region: "Region #{{id}}",
    },
    buttons: {
      refresh: "Refresh",
      refreshLoading: "Loading…",
    },
    filters: {
      searchLabel: "Search",
      searchPlaceholder: "Title, client, agent, description…",
      statusLabel: "Status",
      typeLabel: "Type",
      statusAll: "All statuses",
      typeAll: "All types",
      reset: "Reset filters",
      count: "{{count}} project displayed out of {{total}}",
      count_other: "{{count}} projects displayed out of {{total}}",
    },
    table: {
      project: "Project",
      client: "Client",
      agent: "Agent",
      status: "Status",
      actions: "Actions",
    },
    list: {
      empty: "No projects match the filters.",
      budgetLabel: "Budget:",
      createdAt: "Created on",
    },
    actions: {
      addTransaction: "Add transaction",
      closeTransaction: "Close transaction",
    },
  },
  orders,
  orderDetail,
  orderTransactions,
  transactionsPage,
  serviceTransactions: {
    loading: "Loading service transactions…",
    unauthenticated: "User not authenticated.",
    header: {
      kicker: "Operations linked to service #{{id}}",
      title: "Service transactions",
      subtitle:
        "Track and add transactions linked to service tasks.",
      viewTasks: "View tasks",
    },
    form: {
      title: "Add a transaction",
      typeLabel: "Transaction type",
      amountLabel: "Amount",
      amountPlaceholder: "15000",
      currencyLabel: "Currency",
      taskLabel: "Link to a task (optional)",
      taskPlaceholder: "— No task —",
      taskFallback: "Task #{{id}}",
      descriptionLabel: "Description",
      descriptionPlaceholder: "Description or details…",
      proofLabel: "Supporting document (PDF, JPG, PNG)",
      proofSelectedLabel: "Selected file:",
      submit: "Add transaction",
      submitting: "Adding…",
    },
    history: {
      title: "Transaction history",
      empty: "No transactions recorded.",
      descriptionFallback: "No description",
      taskLabel: "Task",
      taskIdLabel: "ID",
      proofLabel: "Proof",
      attachmentFallback: "Attachment",
      previewAvailable: "Preview available",
      format: "Format: {{ext}}",
      createdBy: "Recorded by {{name}}",
      dateUnknown: "Unknown date",
      proofImage: "IMAGE",
      proofPdf: "PDF",
      proofFile: "FILE",
    },
    alerts: {
      serviceNotFound: "Service not found.",
      invalidAmount: "Invalid amount.",
      createSuccess: "Transaction added successfully.",
      createError: "Error while adding the transaction.",
    },
  },
  transactions: {
    type: {
      revenue: "Revenue",
      expense: "Expense",
      commission: "Commission",
      adjustment: "Adjustment",
    },
    status: {
      pending: "Pending",
      completed: "Completed",
      cancelled: "Cancelled",
    },
  },
  currency: {
    XOF: "CFA Franc (XOF)",
    XAF: "CFA Franc (XAF)",
    EUR: "Euro (€)",
    USD: "US Dollar ($)",
    GBP: "British Pound (£)",
  },
  propertiesPage,
  adminUsersPage,
  adminAgentsPage,
  mobilityDispatch,
  sharedRide: {
    kicker: "Shared ride",
    statusLabel: "Ride status",
    verifiedDriver: "Driver verified by Teranga",
    refresh: "Refresh",
    positionRecent: "Last position received {{seconds}} seconds ago",
    positionOld: "Old last position ({{seconds}} seconds)",
    noPosition: "No position was transmitted. The ride is still tracked through its statuses.",
    lowNetworkNote: "Location is optional and may be old when the network is weak.",
    callTeranga: "Call Teranga",
    errors: {
      load: "This link is invalid, expired, or temporarily unavailable.",
    },
  },
  adminPhoneOrder,
  adminServicesPage,
  adminProvidersPage,
  adminProviderMobility,
  adminPropertiesPage,
  adminCategoriesPage: {
    title: "Category management",
    loading: "Loading…",
    loadingCategories: "Loading categories…",
    empty: "No categories found.",
    searchPlaceholder: "Search categories by name…",
    labels: {
      connectedAs: "Signed in as {{email}} ({{role}})",
      scope: "Scope:",
      countryId: "Country #{{id}}",
      regionId: "Region #{{id}}",
    },
    badges: {
      master: "MASTER",
      readOnly: "Read only",
    },
    buttons: {
      hideForm: "Hide form",
      showForm: "New category",
      refresh: "Refresh",
      cancel: "Cancel",
      saving: "Saving…",
      update: "Update",
      create: "Add",
    },
    form: {
      nameLabel: "Category name *",
      namePlaceholder: "e.g., IT",
      descriptionLabel: "Description (optional)",
      descriptionPlaceholder: "Category description…",
    },
    table: {
      emptyValue: "—",
      edit: "Edit",
      delete: "Delete",
    },
    errors: {
      sessionLoad: "Error loading session.",
      load: "Error loading categories.",
      forbidden: "Access denied.",
      nameRequired: "Name is required.",
      save: "Error saving category.",
      delete: "Error deleting category.",
    },
    alerts: {
      updated: "Category updated.",
      created: "Category added.",
    },
  },
  adminTradeCategoriesPage,
  adminMetricsPage: {
    title: "Application monitoring (read-only)",
    lastUpdated: "Last updated:",
    loading: "Loading metrics…",
    emptyValue: "—",
    buttons: {
      refresh: "Refresh",
    },
    errors: {
      load: "Unable to load metrics.",
    },
    cards: {
      totalRequests: "Total requests",
      errors5xx: "5xx errors",
      avgLatency: "Average latency",
      avgDbLatency: "Average SQL latency",
      avgAppLatency: "Average app time",
      avgSqlQueries: "SQL queries / request",
      maxLatency: "Max: {{value}}",
    },
    sections: {
      httpStatus: "HTTP status codes",
      httpMethods: "HTTP methods",
      topRoutes: "Top routes",
      slowRoutes: "Slowest routes",
      recentErrors: "Recent errors (5xx)",
      slowRequests: "Slow requests",
    },
    items: {
      status: "Status {{code}}",
      threshold: "threshold {{value}}",
      db: "SQL {{value}}",
      app: "app {{value}}",
      queries: "{{count}} SQL queries",
      avg: "avg {{value}}",
      max: "max {{value}}",
      avgQueries: "avg SQL {{count}}",
    },
  },
  adminOnboardingPage,
  agentServicesPage: {
    title: "My Assigned Services",
    subtitle: "Services you are responsible for.",
    buttons: {
      refresh: "Refresh",
    },
    loading: {
      refresh: "Loading…",
      list: "Loading services…",
    },
    empty: "No assigned service at the moment.",
    emptyValue: "—",
    labels: {
      budget: "Budget: {{amount}} {{currency}}",
      budgetUnknown: "Budget: —",
      client: "Client:",
      property: "Related property:",
      propertyValue: "{{title}} — {{city}}",
      contactPerson: "Contact person:",
      phone: "Phone:",
      address: "Address:",
      createdAt: "Created at:",
    },
    actions: {
      start: "Start",
      complete: "Complete",
    },
    status: {
      completed: "Service completed — awaiting validation",
      validated: "Service validated and closed",
    },
    errors: {
      load: "Error loading assigned services",
      updateStatus: "Error updating status",
    },
  },
  changePasswordPage,
  financeDashboardPage,
  homePage,
  publicTransportOrder: {
    callFirst: {
      kicker: "Assisted booking",
      title: "Would you rather speak to someone?",
      subtitle: "Call us and a team member will take your booking and guide you.",
      call: "Call Teranga",
      whatsapp: "Write on WhatsApp",
    },
    online: {
      title: "Book directly online",
      subtitle: "Two addresses and a phone number are enough.",
    },
    backHome: "Back to home",
    noAccountHint: "No existing account needed: your client space is created automatically.",
    taxi: {
      seoTitle: "Book a Teranga Taxi",
      seoDescription: "Book a Teranga Taxi ride with departure, destination and tracking.",
      title: "Book a Teranga Taxi",
      subtitle:
        "Enter your departure point and destination. The fare is estimated from the driving distance.",
      defaultTitle: "Teranga Taxi ride",
    },
    delivery: {
      seoTitle: "Book a Teranga delivery",
      seoDescription: "Book a delivery with pickup, destination and tracking.",
      title: "Book a delivery",
      subtitle:
        "Enter the package pickup point and destination. The fare is estimated from the driving distance.",
      defaultTitle: "Package delivery",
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
    title: "My missions",
    subtitle: "Trade missions assigned to you — execution or supervision.",
    loading: "Loading…",
    empty: "No mission assigned yet.",
    missionFallback: "Mission #{{id}}",
    tradeCategoryUnknown: "Unknown trade category",
    clientLabel: "Client:",
    availability: {
      label: "My availability",
      available: "Available",
      busy: "Busy",
      offline: "Offline",
      activeVehicle: "Vehicle currently in use",
      gpsFresh: "Position recorded — useful for suggesting nearby rides.",
      gpsRequired: "Location is optional. You can receive a ride without GPS.",
    },
    buttons: {
      refresh: "Refresh",
    },
    errors: {
      load: "Unable to load your missions.",
      availability: "Unable to update your availability.",
      vehicleRequired: "Choose a vehicle first.",
      geolocationUnsupported: "Geolocation is unavailable on this device.",
      geolocationError: "Could not get your position. Check your location permissions.",
    },
  },
  adminDisputesPage: {
    title: "Disputes",
    subtitle: "Handle client complaints within your scope.",
    loading: "Loading…",
    empty: "No dispute to handle right now.",
    missionFallback: "Mission #{{id}}",
    tabs: {
      active: "Active",
      resolved: "Resolved",
    },
    status: {
      open: "Open",
      investigating: "Investigating",
      resolved: "Resolved",
    },
    resolution: {
      refund: "Refund",
      redo: "Redo the mission",
      closed: "Not founded",
    },
    openedAt: "Opened on {{date}}",
    firstContactDone: "first contact done",
    firstContactPending: "first contact pending",
    markInvestigatingCta: "Mark first contact",
    resolveCta: "Resolve",
    resolveModal: {
      title: "Resolve the dispute",
      resolutionLabel: "Decision",
      resolutionPlaceholder: "— Select —",
      notesLabel: "Justification",
      notesHint: "Minimum 10 characters — always shared with the client.",
      notesPlaceholder: "Explain the decision to the client…",
      submit: "Confirm resolution",
      cancel: "Cancel",
      error: "Could not resolve this dispute. Please try again.",
    },
    errors: {
      load: "Unable to load disputes.",
      action: "Something went wrong. Please try again.",
    },
  },
  adminPropertyListingsPage,
  propertyListingsPage: {
    seoTitle: "Real estate listings",
    seoDescription: "Houses, apartments and land for rent or sale, verified by Teranga.",
    title: "Real estate listings",
    subtitle: "Simply browse houses, apartments and land published and verified by Teranga.",
    backHome: "Back to home",
    verified: "Listings published by Teranga",
    results: "Available properties",
    loading: "Loading…",
    empty: "No listing available right now.",
    photoCount_one: "{{count}} photo",
    photoCount_other: "{{count}} photos",
    openListing: "Open the listing {{title}}",
    viewDetails: "View",
    type: {
      house: "House",
      apartment: "Apartment",
      land: "Land",
    },
    transactionType: {
      rent: "For rent",
      sale: "For sale",
    },
  },
  propertyListingDetailPage: {
    backToList: "All listings",
    notFound: "This listing is no longer available.",
    seoDescriptionFallback: "Real estate listing published by Teranga.",
    callCta: "Call",
    whatsappCta: "WhatsApp",
    whatsappPrefill: "Hello, I'm interested in the listing \"{{title}}\" on Teranga.",
    noContact: "Contact unavailable for this listing, please try again later.",
    descriptionTitle: "About this property",
    contactTitle: "Interested in this property?",
    contactHint: "Talk directly with Teranga. We verify the request before connecting you.",
    openGallery_one: "View {{count}} photo",
    openGallery_other: "View all {{count}} photos",
    photoButtonLabel: "Open photo {{current}} of {{total}}",
    galleryCounter: "Photo {{current}} of {{total}}",
    photoLabel: "{{title}}, photo {{current}} of {{total}}",
    closeGallery: "Close gallery",
    previousPhoto: "Previous photo",
    nextPhoto: "Next photo",
  },
  serviceDetailPage: {
    loading: "Loading…",
    fallbackTitle: "Service #{{id}}",
    typeUnknown: "Unknown type",
    backToServices: "Back to services",
    labels: {
      address: "Address",
      budget: "Budget",
      client: "Client",
      agent: "Agent",
      createdAt: "Created on",
    },
    buttons: {
      viewTasks: "View tasks",
      viewTransactions: "View transactions",
    },
    actionHubTitle: "Manage this service",
    actionHubHint: "Review the tasks, evidence, and activity linked to this service.",
    nextAction: "Next action: {{action}}",
    tasksHint: "Break down and track the work.",
    transactionsHint: "Review expenses, revenue, and supporting documents.",
    errors: {
      load: "Unable to load this service.",
      forbidden: "You don't have access to this service.",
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
    loading: "Loading product…",
    errors: {
      load: "Unable to load this product right now.",
    },
    notFound: "Product not found.",
    actions: {
      backToCatalog: "← Back to catalog",
    },
    header: {
      catalog: "Catalog",
      title: "Product details",
    },
    images: {
      viewAria: "View image {{index}} of {{total}}",
      zoomHint: "Click to enlarge",
      thumbAria: "View thumbnail {{index}}",
      thumbAlt: "{{name}} thumbnail {{index}}",
      noImage: "No image available",
    },
    info: {
      priceLabel: "Price",
      stockLabel: "Stock",
      stockAvailable: "{{count}} item available",
      stockAvailable_other: "{{count}} items available",
      stockOut: "Out of stock",
      noDescription: "No description available.",
    },
    meta: {
      createdAt: "Created on:",
      updatedAt: "Last updated:",
    },
    lightbox: {
      ariaLabel: "Product images for {{name}}",
      close: "Close lightbox",
      prev: "Previous image",
      next: "Next image",
      imageAlt: "{{name}} (image {{index}})",
      counter: "{{index}} / {{total}}",
    },
  },
  productListPage: {
    loading: "Loading products…",
    errors: {
      load: "Unable to load products right now.",
    },
    empty: "No products available at the moment.",
    actions: {
      backHome: "← Back to home",
    },
    header: {
      title: "Product catalog",
      subtitle: "A quick list of all available products.",
      count: "{{count}} product",
      count_other: "{{count}} products",
    },
    card: {
      imageCount: "{{count}} image",
      imageCount_other: "{{count}} images",
      noImage: "No image",
      noDescription: "No description.",
      priceLabel: "Price",
      viewDetails: "View details",
    },
  },
  tasksPage,
  serviceTasksPage: {
    loading: {
      title: "Loading service tasks…",
      subtitle: "Please wait a moment.",
    },
    header: {
      kicker: "Tasks linked to a service",
      title: "Service tasks #{{id}}",
      titleWithName: "Service tasks: {{name}}",
      subtitle:
        "View tasks linked to this service and access detailed proofs for each action.",
      count: "{{count}} task linked",
      count_other: "{{count}} tasks linked",
    },
    buttons: {
      showForm: "New task",
      hideForm: "Hide form",
    },
    form: {
      title: "Create a task for this service",
      subtitle: "Fill in the details below. The service is already selected.",
      serviceLabel: "Service",
      serviceValue: "Service #{{id}}",
      serviceHint: "The service is already associated with this task.",
      submitting: "Creating…",
    },
    empty: {
      title: "No tasks recorded for this service.",
      subtitleCanCreate:
        "Create a task right here to start tracking your actions.",
      subtitleReadOnly:
        "No tasks yet. Task creation is available to clients and administrators.",
    },
    errors: {
      load: "Error loading service tasks. Please try again.",
    },
    taskFallback: "Task #{{id}}",
    details: {
      noDescription: "No description provided.",
      type: "Type",
      creator: "Creator",
      assignee: "Assigned to",
      taskId: "Task ID",
      createdAt: "Created on",
      updatedAt: "Last updated",
      unassigned: "Unassigned",
    },
    actions: {
      viewEvidences: "View proofs",
    },
  },
  taskEvidencesPage,
  pagination: {
    range: "Showing {{start}}–{{end}} of {{total}}",
    empty: "No results",
    prev: "Previous",
    next: "Next",
    perPage: "{{count}} / page",
  },
  geo: {
    configuring: 'In preparation',
    localContactMissing: 'Local contact not configured',
    loading: "Loading locations…",
    loadError: "Territories unavailable (connection interrupted).",
    retry: "Retry",
    scope: "Scope",
    countryLabel: "Country",
    regionLabel: "Region",
    allCountries: "All countries",
    allRegions: "All regions",
    countryId: "Country #{{id}}",
    regionId: "Region #{{id}}",
    countryUnknown: "Country not set",
  },
  analyticsConsent: {
    title: "Your privacy matters",
    description:
      "We use analytics cookies to measure traffic and improve the Teranga experience. You can accept or decline.",
    accept: "Accept",
    decline: "Decline",
  },
  errorBoundary: {
    kicker: "Oops, something went wrong",
    title: "We’re working on a fix",
    description:
      "A technical issue prevented this page from loading. Please try again or reload the app.",
    retry: "Try again",
    reload: "Reload the app",
    details: "Technical details",
  },
  financeWidget: {
    loading: "Loading chart...",
    title: "Financial overview",
    titleWithRole: "Financial overview ({{role}})",
  },
  seo,
  notifications,
  activities,
  labels: {
    property: {
      types: {
        house: "House",
        apartment: "Apartment",
        land: "Land",
        automobile: "Automobile",
        commercial: "Commercial space",
      },
      statuses: {
        active: "Active",
        inactive: "Inactive",
        sold: "Sold",
      },
    },
    task: {
      types: {
        repair: "Repair",
        visit: "Visit / Inspection",
        administrative: "Administrative request",
        shopping: "Shopping / Errand",
        other: "Other task",
      },
      priorities: {
        normal: "Normal",
        urgent: "Urgent",
        critical: "Critical",
      },
      statuses: {
        created: "Created",
        in_progress: "In progress",
        completed: "Completed",
        validated: "Validated",
        cancelled: "Cancelled",
      },
    },
    evidence: {
      kinds: {
        photo: "Photo",
        document: "Document",
        receipt: "Receipt",
        other: "Other",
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
        active: "Active",
        inactive: "Inactive",
        archived: "Archived",
      },
    },
    orderItem: {
      statuses: {
        pending: "Pending",
        prepared: "Prepared",
        fulfilled: "Fulfilled / Delivered",
        backordered: "Backordered",
        returned: "Returned",
        cancelled: "Cancelled",
      },
    },
  },
};

export default en;
