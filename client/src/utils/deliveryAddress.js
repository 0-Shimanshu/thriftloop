export const emptyDeliveryAddress = {
  name: '',
  phone: '',
  email: '',
  address: '',
  city: '',
  pincode: ''
};

export const requiredDeliveryFields = ['name', 'phone', 'address', 'city', 'pincode'];

export const hasDeliveryAddress = (address = {}) => (
  requiredDeliveryFields.every((key) => Boolean(String(address[key] || '').trim()))
);

export const mergeDeliveryAddress = (address = {}) => ({
  ...emptyDeliveryAddress,
  ...address
});
