export const requiredDeliveryFields = ['name', 'phone', 'address', 'city', 'pincode'];

export const emptyDeliveryAddress = {
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  pincode: ''
};

export const cleanDeliveryAddress = (address = {}) => {
  const cleaned = {
    name: String(address.name || '').trim().slice(0, 120),
    phone: String(address.phone || '').trim().slice(0, 24),
    email: String(address.email || '').trim().slice(0, 160),
    address: String(address.address || '').trim().slice(0, 400),
    city: String(address.city || '').trim().slice(0, 80),
    pincode: String(address.pincode || '').trim().slice(0, 12)
  };
  const missing = requiredDeliveryFields.filter((field) => !cleaned[field]);
  const hasAny = Object.values(cleaned).some(Boolean);
  const invalid = [];
  if (hasAny && cleaned.pincode && !/^\d{6}$/.test(cleaned.pincode)) {
    invalid.push('pincode');
  }
  return { cleaned, missing: hasAny ? missing : [], invalid };
};

export const hasCompleteDeliveryAddress = (address = {}) => (
  requiredDeliveryFields.every((field) => Boolean(String(address[field] || '').trim()))
);
