const labels = {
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
  };
export default labels;
