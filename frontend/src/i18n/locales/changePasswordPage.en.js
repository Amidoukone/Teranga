const changePasswordPage = {
    kicker: "Security",
    logoAlt: "Teranga logo",
    title: "Change password",
    subtitle: "Protect your account.",
    context: {
      title: "Access protection",
      description:
        "Update your password whenever you detect risk or after using a shared device.",
    },
    labels: {
      currentPassword: "Current password",
      newPassword: "New password",
      confirmPassword: "Confirm password",
    },
    actions: {
      showPassword: "Show",
      hidePassword: "Hide",
    },
    buttons: {
      updating: "Updating...",
      update: "Update",
    },
    links: {
      backToDashboard: "Back to dashboard",
    },
    hints: {
      title: "Password requirements",
      minLength: "At least 8 characters",
      matches: "Confirmation matches the new password",
      differs: "New password differs from the current password",
      logoutNotice:
        "After updating your password, you will be signed out and asked to sign in again.",
    },
    bestPractices: {
      title: "Best practices",
      items: {
        p1: "Use a unique password for Teranga.",
        p2: "Avoid easy-to-guess details (name, date, phone).",
        p3: "Refresh passwords regularly for sensitive accounts.",
      },
    },
    resources: {
      title: "Helpful account pages",
      privacy: {
        title: "Privacy",
        description: "Review personal data handling and your rights.",
      },
      terms: {
        title: "Terms",
        description: "Read the platform usage rules and responsibilities.",
      },
      support: {
        title: "Help & Support",
        description: "Contact the team if you suspect unauthorized access.",
      },
    },
    errors: {
      required: "All fields are required.",
      tooShort: "Password too short (minimum 8 characters).",
      mismatch: "Passwords do not match.",
      sameAsCurrent: "The new password must be different from the current password.",
      update: "Update error.",
    },
    success: {
      changed: "Password updated.",
      changedLogin: "Password updated. Please sign in again.",
    },
  };
export default changePasswordPage;
