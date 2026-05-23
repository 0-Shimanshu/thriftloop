export const CATEGORIES = ['tops', 'bottoms', 'dress', 'outerwear', 'footwear', 'accessories'];
export const SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'One Size', 'Custom'];
export const CONDITIONS = ['A', 'B', 'C', 'D'];
export const LOCALITIES = ['Indore', 'Mumbai', 'Delhi', 'Pune', 'Bangalore', 'Hyderabad', 'Jaipur', 'Ahmedabad'];
export const GENDER_TARGETS = [
  { value: 'women', label: 'Women' },
  { value: 'men', label: 'Men' },
  { value: 'unisex', label: 'Unisex' }
];

export const formatMoney = (amount) => `Rs ${Number(amount || 0).toLocaleString('en-IN')}`;

export const genderTargetLabel = (value = 'unisex') => (
  GENDER_TARGETS.find((item) => item.value === value)?.label || 'Unisex'
);

export const listingModes = (listing = {}) => (
  Array.isArray(listing.available_for) && listing.available_for.length
    ? listing.available_for
    : ['buy']
);

export const isRentOnlyListing = (listing = {}) => {
  const modes = listingModes(listing);
  return modes.includes('rental') && !modes.includes('buy') && !modes.includes('swap');
};

export const getListingPriceDisplay = (listing = {}, activeMode = null) => {
  const modes = listingModes(listing);
  const mode = activeMode || (isRentOnlyListing(listing) ? 'rental' : modes[0]);
  const price = Number(listing.price || 0);
  const flashPrice = Number(listing.flash_sale_price || 0);
  const hasFlashPrice = flashPrice > 0 && price > 0 && flashPrice < price;

  if (mode === 'rental' || isRentOnlyListing(listing)) {
    return {
      kind: 'rental',
      label: 'Daily rent',
      primary: formatMoney(listing.rental_price_per_day),
      suffix: '/day',
      secondary: listing.rental_deposit ? `Deposit ${formatMoney(listing.rental_deposit)}` : ''
    };
  }

  if (mode === 'swap' && !modes.includes('buy')) {
    return {
      kind: 'swap',
      label: 'Swap value',
      primary: formatMoney(price),
      suffix: '',
      secondary: ''
    };
  }

  return {
    kind: 'buy',
    label: 'Price',
    primary: formatMoney(hasFlashPrice ? flashPrice : price),
    suffix: '',
    oldPrice: hasFlashPrice ? formatMoney(price) : '',
    secondary: ''
  };
};

export const conditionLabel = {
  A: 'Like new',
  B: 'Gently used',
  C: 'Visible wear',
  D: 'Repairable'
};

export const fileToBase64 = (file) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(String(reader.result).split(',')[1]);
  reader.onerror = reject;
  reader.readAsDataURL(file);
});

export const prepareListingImageUpload = (file, { maxSide = 1600, quality = 0.82 } = {}) => new Promise((resolve, reject) => {
  if (!file?.type?.startsWith('image/')) {
    reject(new Error('Only image files can be uploaded'));
    return;
  }

  const reader = new FileReader();
  reader.onerror = reject;
  reader.onload = () => {
    const image = new Image();
    image.onerror = () => {
      fileToBase64(file)
        .then((imageBase64) => resolve({ imageBase64, mimeType: file.type || 'image/jpeg' }))
        .catch(reject);
    };
    image.onload = () => {
      const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) {
        reject(new Error('Could not prepare image for upload'));
        return;
      }
      context.drawImage(image, 0, 0, width, height);
      canvas.toBlob((blob) => {
        if (!blob) {
          reject(new Error('Could not prepare image for upload'));
          return;
        }
        fileToBase64(blob)
          .then((imageBase64) => resolve({ imageBase64, mimeType: 'image/jpeg' }))
          .catch(reject);
      }, 'image/jpeg', quality);
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
});

export const avatarFor = (name = 'User') => (
  `https://ui-avatars.com/api/?name=${encodeURIComponent(name)}&background=2f6f5e&color=fff`
);
