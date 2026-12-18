const taskEvidencesPage = {
    header: {
      kicker: "Evidence linked to a task",
      title: "Task evidences #{{id}}",
      subtitle:
        "Centralize all attachments (photos, PDFs, documents) linked to this task.",
      count: "{{count}} evidence shown with current filters.",
      count_other: "{{count}} evidences shown with current filters.",
    },
    buttons: {
      hideForm: "Hide form",
      showForm: "Add evidences",
    },
    actionHub: {
      title: "Manage this task",
      hint: "Add evidence, return to the parent service, or review related transactions.",
      addEvidence: "Add evidence",
      addEvidenceHint: "Photo, PDF, or document",
      parentService: "View parent service",
      parentServiceHint: "Find the other tasks",
      transactions: "View transactions",
      transactionsHint: "Expenses and supporting documents",
    },
    loading: "Loading evidences…",
    filters: {
      searchPlaceholder: "Search (file name, notes, user...)",
      typeAll: "Type (all)",
      typeImage: "Images",
      typePdf: "PDF",
      typeOther: "Other files",
      withNotesOn: "Only with notes",
      withNotesOff: "Optional notes",
      sortNewest: "Newest first",
      sortOldest: "Oldest first",
      sortNameAsc: "File name (A–Z)",
      sortNameDesc: "File name (Z–A)",
      foundCount: "{{count}} evidence after filtering.",
      foundCount_other: "{{count}} evidences after filtering.",
      reset: "Reset all filters",
    },
    form: {
      title: "Add new evidences",
      subtitle:
        "Select your files (photos, PDFs, documents…) and add a note if needed. You can add a single file and add more later.",
      filesLabel: "Files",
      filesSelected: "{{count}} file selected.",
      filesSelected_other: "{{count}} files selected.",
      existingSummary:
        "Existing evidences: {{existing}}/{{max}} — selected: {{selected}} — total after upload: {{total}}",
      evidenceLevelLabel: "Evidence level:",
      batchInfo: "Batch upload of {{count}} file(s) for stability.",
      notesLabel: "Notes (optional)",
      notesPlaceholder:
        "Add context (location, date, precise detail…) to help tracking.",
      submit: "Upload files",
      submitting: "Uploading…",
      uploadProgress: "Upload {{current}}/{{total}}",
      uploadProgressBatch:
        "Upload {{current}}/{{total}} — batch {{batch}}/{{batches}}",
    },
    validation: {
      noFiles: "Please add at least one file.",
      maxFiles: "Maximum {{max}} files per upload.",
      maxEvidences: "Maximum {{max}} evidences allowed for this task.",
    },
    errors: {
      upload: "Error during upload.",
      delete: "Error deleting evidence.",
    },
    warnings: {
      deleteWindow:
        "You can delete your own evidences within 1 hour after upload.",
    },
    list: {
      empty: "No evidence found for this task.",
      emptySubtitle:
        "Add evidence to clearly document the task’s progress.",
      emptyFilteredTitle: "No evidence with these filters.",
      emptyFilteredSubtitle:
        "Adjust your filters or reset them to see all evidences.",
    },
    fileFallback: "File",
    fileAlt: "Evidence",
    fileKinds: {
      image: "IMAGE",
      pdf: "PDF",
      file: "FILE",
    },
    meta: {
      addedOnBy: "Added on {{date}} by {{name}}",
      notesLabel: "Notes",
    },
    actions: {
      preview: "Preview",
      open: "Open",
      download: "Download",
      delete: "Delete",
    },
    delete: {
      possible: "Deletion available for {{time}}.",
      expired: "Deletion expired (1 hour).",
    },
    evidenceLevel: {
      overflow: {
        label: "Too high",
        message: "Maximum {{max}} evidences allowed.",
      },
      low: {
        label: "Insufficient",
        message: "add more evidence for clarity.",
      },
      acceptable: {
        label: "Acceptable",
        message: "but add even more evidence.",
      },
      good: {
        label: "Good",
        message: "add more evidence if possible.",
      },
      excellent: {
        label: "Excellent",
        message: "add more evidence if possible.",
      },
      excellentFull: {
        label: "Excellent",
        message: "enough evidence.",
      },
    },
  };
export default taskEvidencesPage;
