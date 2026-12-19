const productDetailPage = {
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
  };
export default productDetailPage;
