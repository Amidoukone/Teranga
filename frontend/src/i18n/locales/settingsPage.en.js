const settingsPage = {
    kicker: "Configuration",
    title: "Account settings",
    subtitle:
      "Personalize your experience and access important resources quickly.",
    profile: {
      title: "My information",
      description: "Complete your information to keep one consistent account across services.",
      fields: { firstName: "First name", lastName: "Last name", email: "Email", phone: "Phone" },
      save: "Save",
      saving: "Saving…",
      saved: "Information saved.",
      error: "Unable to update your information.",
    },
    overview: {
      title: "Unified account space",
      description:
        "Centralize preferences, security actions, and reference pages in one place.",
      points: {
        p1: "Core account settings available in a few clicks.",
        p2: "Clear policies and rules for predictable usage.",
        p3: "Support access for sensitive requests when needed.",
      },
    },
    theme: {
      title: "Appearance",
      description:
        "Choose how the app is displayed. System mode follows your device preference.",
      options: {
        light: "Light",
        dark: "Dark",
        system: "System",
      },
      help: {
        light: "Always use the light theme.",
        dark: "Always use the dark theme.",
        system: "Automatically follow your system.",
      },
      currentResolved: "Active mode: {{mode}}",
    },
    quick: {
      securityTitle: "Account security",
      securityDesc: "Update your password and protection settings.",
      supportTitle: "Help & Support",
      supportDesc: "Access support channels, assistance workflow, and account safety resources.",
      privacyTitle: "Privacy policy",
      privacyDesc: "Review personal data handling and your rights.",
      termsTitle: "Terms of use",
      termsDesc: "Review platform rules and responsibilities.",
      legalTitle: "Legal notice",
      legalDesc: "Review publisher and platform legal information.",
      open: "Open",
    },
    quickSection: {
      title: "Account access",
      subtitle:
        "Find all important account pages in one consistent structure.",
      footer:
        "Preference changes are applied immediately across your account space.",
    },
  };
export default settingsPage;
