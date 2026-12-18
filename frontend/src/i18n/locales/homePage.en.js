const homePage = {
    quickServices: {
      taxi: {
        title: "Teranga Taxi",
        subtitle: "Book a ride",
      },
      delivery: {
        title: "Delivery",
        subtitle: "Send a package",
      },
      realEstate: {
        title: "Real estate listings",
        subtitle: "Discover available properties",
      },
    },
    propertyListings: {
      kicker: "Real estate",
      title: "Real estate listings",
      subtitle: "Houses, apartments and land verified by Teranga.",
      viewAll: "View all listings",
    },
    simpleHero: {
      callCta: "Call Teranga to place an order",
      badge: "Trusted services, accessible to everyone",
      title: "What do you need today?",
      subtitle: "Describe your need: Teranga arranges its handling and execution on the ground. For you or your loved ones, even from abroad.",
      chooseAction: "Choose a service",
      flowLabel: "How Teranga works",
      flow: { request: "I request", execution: "Teranga executes", tracking: "I track", validation: "I validate" },
      whatsapp: "Talk to Teranga on WhatsApp",
      otherRequest: "Request a service",
      closeRequest: "Close the form",
      trustLabel: "Teranga commitments",
      trust: {
        withoutAccount: "Accessible without an account",
        human: "A real team is available",
        verified: "Verified providers and listings",
      },
    },
    hero: {
      badge: "A trusted platform for diaspora and local residents",
      titleLine1: "Trust at a distance,",
      titleLine2: "peace of mind within reach.",
      description:
        "With <0>Teranga</0>, you can launch a request quickly, track execution, and receive clear field proof without losing control.",
      ctaWhatsapp: "Talk to Teranga",
      ctaRegister: "Create an account",
      ctaLogin: "Access my space",
      stats: {
        realTime: {
          label: "Real-time tracking",
          text: "Photos, evidence, and reports available at any time.",
        },
        agents: {
          label: "Agents on the ground",
          text: "Human execution that is guided, visible, and accountable.",
        },
        diaspora: {
          label: "Immediate action",
          text: "Requests launched in a few clicks through WhatsApp Business.",
        },
      },
    },
    missionRequest: {
      kicker: "No account needed, 1 minute",
      chooseNeed: "Choose your need",
      loadingOptions: "Loading categories…",
      fields: {
        country: "Service country",
        countryPlaceholder: "Choose the service country",
        phone: "Phone number",
        phonePlaceholder: "+223 00 00 00 00",
        pin: "Secret code (4 digits min.)",
        pinPlaceholder: "Choose a code",
        pinHint:
          "This code lets you find your request again later, on this number. No SMS is sent yet: write it down.",
        firstName: "Your first name (optional)",
        firstNamePlaceholder: "What's your name?",
        title: "Your need in one sentence",
        titlePlaceholder: "E.g.: Water leak in the kitchen",
        description: "Details (optional)",
        descriptionPlaceholder: "Describe your need in more detail",
        address: "Where should the mission take place? (optional)",
        addressPlaceholder: "Neighborhood, city, landmark",
        addressHint:
          "Can be different from where you are — useful for helping remotely (family, property, project elsewhere).",
      },
      identity: {
        title: "Your contact details",
        hint: "Your phone number and code let you access tracking in your client space.",
        countryHint: "Choose the country where the service is needed, even if you live elsewhere.",
      },
      submit: "Send my request",
      submitting: "Sending…",
      loadError: "Could not load the form. Please try again shortly.",
      errors: {
        required: "Please fill in the required fields.",
        wrongPin: "This number is already linked to a Teranga request. The code entered is incorrect.",
        locationsRequired: "The departure point and destination are required.",
        serviceUnavailable: "This service is not available in your area yet.",
        generic: "Something went wrong. Please try again.",
      },
      successNewAccount: "Your request was sent and a Teranga account was created automatically.",
      successExisting: "Your request was sent and linked to your existing account.",
      successTitle: "Request received!",
      successReference: "Your request reference: #{{id}}",
      estimatedPrice: "Estimated price: {{amount}} {{currency}}",
      trackCta: "Track my request",
      newRequestCta: "Make a new request",
    },
    contact: {
      kicker: "Direct contact",
      title: "A question, a specific need?",
      subtitle: "WhatsApp Business remains the fastest channel to reach our team directly.",
      infoTitle: "Teranga contact details",
      ctaWhatsapp: "Write on WhatsApp",
      ctaCall: "Call Teranga",
      ctaEmail: "Send an email",
      info: {
        email: "teranga.diaspora.platform@gmail.com",
        phone: "+223 70453345",
        address: "Sebenicoro, Bamako - Mali",
      },
      note:
        "Based in Bamako, we support diaspora members and local residents with clear, human, and professional follow-up.",
    },
    footer: {
      note:
        "Teranga connects diaspora members and local residents to reliable, clear, and well-documented field execution.",
      resourcesTitle: "Resources",
      copyright:
        "© {{year}} <0>Teranga</0> - All rights reserved.",
    },
  };
export default homePage;
