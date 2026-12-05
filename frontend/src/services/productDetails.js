// Unknown commercial information stays null until verified catalog data is supplied.
const specificationFields = {
  Smartphones: ['Brand & model', 'Display', 'Processor', 'Memory & storage', 'Camera', 'Battery & charging', 'Connectivity', 'Operating system'],
  Computers: ['Brand & model', 'Processor', 'Memory', 'Storage', 'Graphics', 'Display', 'Ports', 'Operating system'],
  Audio: ['Brand & model', 'Connection type', 'Drivers', 'Noise cancellation', 'Microphone', 'Battery life', 'Compatibility'],
  Gaming: ['Brand & model', 'Supported platforms', 'Connection type', 'Controls', 'Power source', 'Included accessories'],
};

export function getProductDetails(product) {
  return {
    price: null,
    availability: null,
    specifications: (specificationFields[product.category] || ['Brand & model']).map(label => ({ label, value: null })),
    highlights: product.details,
  };
}
