const adminCategoriesPage = {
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
  };
export default adminCategoriesPage;
