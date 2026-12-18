const adminOnboardingPage = {
    title: "Country & MASTER",
    subtitle:
      "1) Create a country • 2) Add regions (optional) • 3) Create the MASTER with guided selection",
    management: {
      title: "Manage countries & regions",
      subtitle: "Edit, disable, or delete existing countries and regions.",
    },
    form: {
      contactPhonePlaceholder: "Contact phone (real estate listings)",
    },
    loading: {
      page: "Loading…",
      refresh: "Refreshing…",
      countries: "Loading…",
      regions: "Loading…",
      creatingCountry: "Creating…",
      addingRegion: "Adding…",
      creatingMaster: "Creating…",
    },
    buttons: {
      refresh: "Refresh",
      save: "Save",
      cancel: "Cancel",
      edit: "Edit",
      delete: "Delete",
      createCountry: "Create country →",
      addRegion: "Add region",
      continue: "Continue →",
      createMaster: "Create MASTER",
      backToRegions: "← Back to regions",
    },
    lists: {
      countries: "Countries",
      regions: "Regions",
      addedRegions: "Added regions",
    },
    counts: {
      items: "{{count}} item",
      items_other: "{{count}} items",
    },
    status: {
      active: "Active",
      inactive: "Inactive",
    },
    empty: {
      countries: "No countries recorded.",
      regions: "No regions recorded.",
    },
    labels: {
      countryCreated: "Country created:",
      targetCountry: "Target country:",
      countryFallback: "Country #{{id}}",
    },
    steps: {
      step1: "1 Create a country",
      step2: "2 Add regions (optional)",
      step3: "3 Create the MASTER account",
    },
    placeholders: {
      countryName: "Country name",
      iso2: "ISO2 code (e.g., NE, ML)",
      currency: "ISO 4217 currency (e.g. XOF, GHS)",
      language: "Default language (e.g. fr, en)",
      timezone: "IANA time zone (e.g. Africa/Bamako)",
      regionName: "Region name",
      regionCode: "Region code (e.g., BKO)",
      regionTimezone: "Region IANA time zone (optional, otherwise country)",
      masterEmail: "Master email",
      operatorLegalName: "Local operator legal name",
      masterPassword: "Password (min 6)",
    },
    options: {
      masterCountry: "MASTER for the country",
      masterRegion: "MASTER for a region",
      selectRegion: "Select a region",
    },
    hints: {
      countryDraft: "The country starts inactive. Configure its regions, catalog and team before activating it.",
      noRegionsForMaster:
        "No region created. Add at least one region in step 2, or switch back to \"MASTER for the country\".",
      countryForceDeleteAdminWarning:
        "Country force delete detaches non-admin users, but linked admin/master accounts must be reassigned or removed first.",
    },
    confirmations: {
      deleteCountry: "Delete country \"{{name}}\"? This action is permanent.",
      deleteRegion: "Delete region \"{{name}}\"? This action is permanent.",
    },
    errors: {
      countryEditValidation: "Name and ISO2 (2 letters) are required.",
      countryEdit: "Error updating country",
      countryDelete: "Error deleting country",
      regionEditValidation: "Region name is required.",
      regionEdit: "Error updating region",
      regionDelete: "Error deleting region",
      countryCreateValidation:
        "Please enter a valid name and an ISO2 code (2 letters).",
      countryCreate: "Error creating country",
      regionCreateValidation: "Please enter a valid region name and code.",
      regionCreate: "Error creating region",
      masterValidationCountry: "Email + password (6+) required.",
      masterValidationRegion: "Email + password (6+) + region required.",
      masterCreate: "Error creating MASTER",
      operatorConflict: "A primary operator already exists for this country and must be reviewed before continuing.",
    },
    success: {
      masterCreated: "MASTER created successfully!",
    },
  };
export default adminOnboardingPage;
