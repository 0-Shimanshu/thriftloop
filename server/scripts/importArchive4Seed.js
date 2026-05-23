import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { createClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

const scriptDir = dirname(fileURLToPath(import.meta.url));
const serverRoot = resolve(scriptDir, '..');
const repoRoot = resolve(serverRoot, '..');

dotenv.config({ path: resolve(serverRoot, '.env') });
dotenv.config();

const args = new Set(process.argv.slice(2));
const previewOnly = args.has('--preview') || process.env.SEED_ARCHIVE4_PREVIEW === 'true';
const writeDataset = args.has('--write-dataset') || process.env.SEED_ARCHIVE4_WRITE_DATASET === 'true';
const force = args.has('--force') || process.env.SEED_ARCHIVE4_FORCE === 'true';
const replaceTemporary = args.has('--replace-temp') || process.env.SEED_ARCHIVE4_REPLACE_TEMP === 'true';
const targetPerCategory = Number(process.env.SEED_ARCHIVE4_TARGET_PER_CATEGORY || 24);
const bucketName = process.env.SEED_ARCHIVE4_BUCKET || 'listing-images';
const sourceDir = process.env.SEED_ARCHIVE4_DIR || path.resolve(repoRoot, 'data/imports/archive4');
const datasetOutput = process.env.SEED_ARCHIVE4_DATASET || path.resolve(serverRoot, 'data/archive4-seed-dataset.json');

const appCategories = ['tops', 'bottoms', 'dress', 'outerwear', 'footwear', 'accessories'];
const sizes = ['XS', 'S', 'M', 'L', 'XL', 'One Size'];
const conditions = ['A', 'B', 'C', 'D'];
const localities = ['Indore', 'Mumbai', 'Delhi', 'Pune', 'Bangalore', 'Hyderabad', 'Jaipur', 'Ahmedabad'];
const modeMix = [['buy'], ['buy', 'swap'], ['buy', 'rental'], ['buy', 'swap', 'rental'], ['swap']];

const archiveCategoryMap = {
  'T-Shirt': { category: 'tops', label: 'tee' },
  Top: { category: 'tops', label: 'top' },
  Pants: { category: 'bottoms', label: 'trousers' },
  Shorts: { category: 'bottoms', label: 'shorts' },
  Skirt: { category: 'bottoms', label: 'skirt' },
  Dress: { category: 'dress', label: 'dress' },
  Outwear: { category: 'outerwear', label: 'outerwear' },
  Blazer: { category: 'outerwear', label: 'blazer' },
  Shoes: { category: 'footwear', label: 'shoes' },
  Bag: { category: 'accessories', label: 'bag' },
  Sunglasses: { category: 'accessories', label: 'sunglasses' },
  Vallet: { category: 'accessories', label: 'wallet' },
  Scarf: { category: 'accessories', label: 'scarf' },
  Jwellery: { category: 'accessories', label: 'jewelry' },
  Cap: { category: 'accessories', label: 'cap' }
};

const priceRanges = {
  tops: [350, 1800],
  bottoms: [450, 2600],
  dress: [800, 4200],
  outerwear: [1200, 5200],
  footwear: [700, 3600],
  accessories: [250, 2200]
};

const conditionCopy = {
  A: 'Like new with no visible flaws.',
  B: 'Gently used with light signs of wear.',
  C: 'Visible wear, still clean and usable.',
  D: 'Repairable or clearly worn, priced low.'
};

const conditionPriceMultiplier = {
  A: 1.08,
  B: 0.92,
  C: 0.72,
  D: 0.52
};

const productProfiles = {
  'T-Shirt': {
    priceRange: [350, 1400],
    titles: ['Oversized Graphic Tee', 'Washed Cotton T-Shirt', 'Minimal Crew Neck Tee', 'Vintage Print T-Shirt', 'Boxy Streetwear Tee', 'Soft Everyday Tee'],
    materials: ['breathable cotton jersey', 'soft washed cotton', 'medium-weight knit cotton', 'stretch cotton blend'],
    details: ['easy to tuck or layer', 'works with denim or cargos', 'clean neckline and relaxed shoulder', 'keeps its shape well after wear'],
    tags: ['tee', 'cotton', 'casual', 'streetwear']
  },
  Top: {
    priceRange: [450, 1800],
    titles: ['Ribbed Fitted Top', 'Textured Crop Top', 'Soft Draped Blouse', 'Sleeveless Everyday Top', 'Minimal Layering Top', 'Market Day Casual Top'],
    materials: ['ribbed stretch fabric', 'lightweight woven fabric', 'soft viscose blend', 'smooth cotton blend'],
    details: ['pairs well with high-waist bottoms', 'good for daily styling', 'light enough for warm weather', 'clean shape for layering'],
    tags: ['top', 'layering', 'minimal', 'casual']
  },
  Pants: {
    priceRange: [650, 2600],
    titles: ['Straight-Leg Trousers', 'Relaxed Cargo Pants', 'High-Waist Pants', 'Wide-Leg Everyday Pants', 'Tailored Neutral Trousers', 'Soft Utility Pants'],
    materials: ['structured cotton twill', 'soft woven fabric', 'medium-weight trouser fabric', 'light utility cotton'],
    details: ['comfortable waist and clean fall', 'easy to style with tees or shirts', 'good length for sneakers or flats', 'keeps a neat silhouette'],
    tags: ['pants', 'bottoms', 'utility', 'tailored']
  },
  Shorts: {
    priceRange: [450, 1600],
    titles: ['Denim Summer Shorts', 'Relaxed Cotton Shorts', 'Tailored City Shorts', 'High-Rise Casual Shorts', 'Weekend Utility Shorts', 'Clean Hem Shorts'],
    materials: ['cotton denim', 'soft cotton twill', 'light woven fabric', 'structured summer cotton'],
    details: ['easy warm-weather piece', 'comfortable for day wear', 'clean hem with casual styling', 'works with tees and crop tops'],
    tags: ['shorts', 'summer', 'casual', 'bottoms']
  },
  Skirt: {
    priceRange: [550, 2200],
    titles: ['Pleated Midi Skirt', 'A-Line Thrift Skirt', 'Soft Flare Skirt', 'Denim Mini Skirt', 'Printed Day Skirt', 'High-Waist Casual Skirt'],
    materials: ['light woven fabric', 'soft polyester blend', 'cotton denim', 'flowy crepe fabric'],
    details: ['moves well while walking', 'pairs neatly with tucked tops', 'good for casual or semi-formal wear', 'clean waistband and wearable length'],
    tags: ['skirt', 'bottoms', 'daywear', 'vintage']
  },
  Dress: {
    priceRange: [900, 4200],
    titles: ['Floral Midi Dress', 'Satin Slip Dress', 'Printed Maxi Dress', 'Casual Shirt Dress', 'Soft Occasion Dress', 'Easy Brunch Dress'],
    materials: ['light flowy fabric', 'smooth satin blend', 'printed woven fabric', 'soft cotton blend'],
    details: ['photo-ready shape', 'comfortable for day-to-evening wear', 'easy one-piece outfit', 'nice fall through the skirt'],
    tags: ['dress', 'occasion', 'daywear', 'feminine']
  },
  Outwear: {
    priceRange: [1100, 5200],
    titles: ['Light Trench Coat', 'Cropped Denim Jacket', 'Soft Bomber Jacket', 'Layered Casual Jacket', 'Vintage Evening Outerwear', 'Clean Commuter Jacket'],
    materials: ['medium-weight outerwear fabric', 'cotton denim', 'soft lined fabric', 'structured woven shell'],
    details: ['good layering piece', 'adds structure over basics', 'works for evening or travel', 'comfortable shoulder fit'],
    tags: ['outerwear', 'jacket', 'layering', 'vintage']
  },
  Blazer: {
    priceRange: [1400, 5600],
    titles: ['Wool Blend Blazer', 'Double-Breasted Blazer', 'Structured Office Blazer', 'Relaxed Oversized Blazer', 'Neutral Tailored Blazer', 'Vintage Formal Blazer'],
    materials: ['wool blend suiting fabric', 'structured polyester blend', 'medium-weight formal fabric', 'soft tailored weave'],
    details: ['sharp lapel and clean shoulders', 'works for workwear or evening styling', 'layerable over tees and dresses', 'adds polish without feeling stiff'],
    tags: ['blazer', 'formal', 'outerwear', 'tailored']
  },
  Shoes: {
    priceRange: [800, 4200],
    titles: ['Clean White Sneakers', 'Canvas Low-Top Sneakers', 'Block Heel Sandals', 'Leather Loafers', 'Street Runner Sneakers', 'Minimal City Shoes'],
    materials: ['rubber sole with textile upper', 'synthetic leather finish', 'canvas upper', 'soft faux leather'],
    details: ['sole has usable grip left', 'comfortable for daily movement', 'easy to pair with casual outfits', 'shape is intact and wearable'],
    tags: ['shoes', 'footwear', 'sneakers', 'dailywear']
  },
  Bag: {
    priceRange: [600, 3200],
    titles: ['Woven Tote Bag', 'Compact Shoulder Bag', 'Everyday Sling Bag', 'Structured Mini Bag', 'Market Carry Tote', 'Neutral Handbag'],
    materials: ['woven synthetic blend', 'faux leather finish', 'soft fabric body', 'structured canvas'],
    details: ['useful daily capacity', 'clean handles and usable closure', 'easy neutral styling piece', 'lightweight enough for daily carry'],
    tags: ['bag', 'accessory', 'tote', 'carry']
  },
  Sunglasses: {
    priceRange: [300, 1800],
    titles: ['Cat-Eye Sunglasses', 'Round Frame Sunglasses', 'Aviator Style Sunglasses', 'Tortoise Frame Sunglasses', 'Slim Retro Sunglasses', 'Everyday Dark Lens Sunglasses'],
    materials: ['light acetate-style frame', 'plastic frame with tinted lens', 'metal-look frame', 'dark protective lens'],
    details: ['frame sits evenly', 'lenses are clear enough for regular use', 'adds a strong styling accent', 'compact and easy to carry'],
    tags: ['sunglasses', 'accessory', 'retro', 'summer']
  },
  Vallet: {
    priceRange: [250, 1400],
    titles: ['Compact Card Wallet', 'Slim Everyday Wallet', 'Textured Mini Wallet', 'Foldover Cash Wallet', 'Minimal Card Holder', 'Clean Pocket Wallet'],
    materials: ['faux leather finish', 'textured synthetic material', 'smooth compact shell', 'stitched wallet body'],
    details: ['fits daily cards and cash', 'compact enough for small bags', 'edges are usable', 'closure works properly'],
    tags: ['wallet', 'accessory', 'compact', 'daily']
  },
  Scarf: {
    priceRange: [300, 1600],
    titles: ['Printed Silk-Feel Scarf', 'Soft Draped Scarf', 'Light Styling Scarf', 'Vintage Pattern Scarf', 'Neutral Layering Scarf', 'Festival Accent Scarf'],
    materials: ['silk-feel polyester', 'soft lightweight fabric', 'printed woven fabric', 'smooth draped material'],
    details: ['easy neck or bag styling', 'lightweight and travel friendly', 'print still looks clear', 'adds color without bulk'],
    tags: ['scarf', 'accessory', 'printed', 'styling']
  },
  Jwellery: {
    priceRange: [250, 2200],
    titles: ['Beaded Necklace', 'Minimal Hoop Earrings', 'Layered Chain Set', 'Statement Bracelet', 'Pearl-Style Necklace', 'Oxidised Jewelry Piece'],
    materials: ['mixed metal finish', 'beaded detailing', 'pearl-style accents', 'oxidised-look metal'],
    details: ['good statement piece for styling', 'lightweight enough for regular use', 'clasp and structure are usable', 'adds detail to simple outfits'],
    tags: ['jewelry', 'accessory', 'statement', 'occasion']
  },
  Cap: {
    priceRange: [250, 1200],
    titles: ['Classic Baseball Cap', 'Washed Casual Cap', 'Streetwear Logo Cap', 'Minimal Cotton Cap', 'Weekend Sun Cap', 'Adjustable Daily Cap'],
    materials: ['cotton twill', 'soft structured cotton', 'light canvas fabric', 'washed cotton blend'],
    details: ['adjustable back strap', 'keeps its front shape', 'easy casual styling', 'good for travel and daywear'],
    tags: ['cap', 'accessory', 'casual', 'streetwear']
  }
};

const safeSlug = (value) => String(value)
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 60);

const randInt = (min, max, seed) => {
  const hash = crypto.createHash('sha1').update(String(seed)).digest();
  const value = hash.readUInt32BE(0) / 0xffffffff;
  return Math.round(min + value * (max - min));
};

const pick = (items, seed) => items[randInt(0, items.length - 1, seed)];

const roundPrice = (price) => Math.max(150, Math.round(price / 25) * 25);

const titleCase = (value) => String(value)
  .replace(/[-_]+/g, ' ')
  .replace(/\s+/g, ' ')
  .trim()
  .replace(/\b\w/g, (match) => match.toUpperCase());

const readImageDimensions = async (filePath) => {
  const buffer = await fs.readFile(filePath);

  if (buffer.length >= 24 && buffer.toString('ascii', 1, 4) === 'PNG') {
    return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20), bytes: buffer.length };
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8) {
    let offset = 2;
    while (offset < buffer.length) {
      if (buffer[offset] !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = buffer[offset + 1];
      offset += 2;
      if (marker === 0xda || marker === 0xd9) break;
      const length = buffer.readUInt16BE(offset);
      const isStartOfFrame = (
        marker >= 0xc0 && marker <= 0xcf &&
        ![0xc4, 0xc8, 0xcc].includes(marker)
      );
      if (isStartOfFrame) {
        return {
          width: buffer.readUInt16BE(offset + 5),
          height: buffer.readUInt16BE(offset + 3),
          bytes: buffer.length
        };
      }
      offset += length;
    }
  }

  return { width: 0, height: 0, bytes: buffer.length };
};

const walkImages = async (dir) => {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...await walkImages(fullPath));
    } else if (/\.(jpe?g|png)$/i.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
};

const hasArchiveCategoryDirs = async (dir) => {
  try {
    const entries = await fs.readdir(dir, { withFileTypes: true });
    return entries.some((entry) => entry.isDirectory() && archiveCategoryMap[entry.name]);
  } catch {
    return false;
  }
};

const resolveCategoryRoot = async () => {
  const candidates = [
    sourceDir,
    path.join(sourceDir, 'test-fashion'),
    path.join(sourceDir, 'test-fashion', 'test-fashion')
  ];

  for (const candidate of candidates) {
    if (await hasArchiveCategoryDirs(candidate)) return candidate;
  }

  throw new Error([
    `Could not find Archive 4 category folders under: ${sourceDir}`,
    'Extract archive (4).zip first, then run with for example:',
    '  $env:SEED_ARCHIVE4_DIR="H:\\thriftloop\\data\\imports\\archive4"',
    '  npm run seed:archive4 --workspace server -- --preview'
  ].join('\n'));
};

const collectPools = async () => {
  const root = await resolveCategoryRoot();
  const categoryDirs = await fs.readdir(root, { withFileTypes: true });
  const pools = Object.fromEntries(appCategories.map((category) => [category, []]));

  for (const entry of categoryDirs) {
    if (!entry.isDirectory() || !archiveCategoryMap[entry.name]) continue;
    const mapping = archiveCategoryMap[entry.name];
    const dir = path.join(root, entry.name);
    const files = await walkImages(dir);
    for (const filePath of files) {
      try {
        const dimensions = await readImageDimensions(filePath);
        const area = dimensions.width * dimensions.height;
        if (area < 32000 && dimensions.bytes < 6000) continue;
        pools[mapping.category].push({
          filePath,
          sourceLabel: entry.name,
          itemLabel: mapping.label,
          ...dimensions,
          score: area + dimensions.bytes * 8
        });
      } catch {
        // Corrupt images are skipped instead of stopping the whole import.
      }
    }
  }

  for (const category of appCategories) {
    pools[category].sort((a, b) => b.score - a.score);
  }

  return { root, pools };
};

const profileFor = (sourceLabel, category) => productProfiles[sourceLabel] || {
  priceRange: priceRanges[category],
  titles: [`Pre-Loved ${archiveCategoryMap[sourceLabel]?.label || category}`],
  materials: ['clean pre-loved material'],
  details: ['ready for another wardrobe'],
  tags: [category]
};

const generatedCopy = ({ category, sourceLabel, condition, availableFor, seed }) => {
  const profile = profileFor(sourceLabel, category);
  const modeText = availableFor.join(', ');
  const title = pick(profile.titles, `${seed}:title`);
  const material = pick(profile.materials, `${seed}:material`);
  const detail = pick(profile.details, `${seed}:detail`);
  return {
    title,
    description: [
      `${title} in ${material}.`,
      detail,
      'Includes front, back, and close-up proof photos for condition review.',
      conditionCopy[condition],
      `Available for ${modeText} with escrow-backed ThriftLoop handoff.`
    ].join(' '),
    tags: [...new Set(['seed:archive4', category, safeSlug(sourceLabel), ...profile.tags, availableFor[0]])]
  };
};

const generatedPrice = ({ sourceLabel, category, condition, seed }) => {
  const profile = profileFor(sourceLabel, category);
  const [minPrice, maxPrice] = profile.priceRange || priceRanges[category];
  const basePrice = randInt(minPrice, maxPrice, `${seed}:price`);
  return roundPrice(basePrice * conditionPriceMultiplier[condition]);
};

const generatedRentalPrice = (price) => Math.max(80, roundPrice(price * 0.08));

const inferGenderTarget = ({ sourceLabel = '', category = '', title = '', seed = '' }) => {
  const text = `${sourceLabel} ${category} ${title}`.toLowerCase();
  if (/(dress|skirt|top|jwellery|jewelry|jewellery|necklace)/.test(text)) return 'women';
  if (/(pants|trousers|shorts|blazer|wallet)/.test(text)) return 'men';
  return ['women', 'men', 'unisex'][randInt(0, 2, `${seed}:gender-target`)];
};

const generatedConditionNote = (condition) => [
    conditionCopy[condition],
    'Proof images are included so buyers can compare fabric, edges, and visible wear before checkout.'
  ].join(' ');

const balancedPool = (pool) => {
  const groups = new Map();
  for (const image of pool) {
    if (!groups.has(image.sourceLabel)) groups.set(image.sourceLabel, []);
    groups.get(image.sourceLabel).push(image);
  }

  const labels = [...groups.keys()].sort((a, b) => groups.get(b).length - groups.get(a).length);
  const balanced = [];
  let added = true;
  while (added) {
    added = false;
    for (const label of labels) {
      const next = groups.get(label).shift();
      if (next) {
        balanced.push(next);
        added = true;
      }
    }
  }
  return balanced;
};

const uploadImage = async ({ supabase, filePath, objectPath }) => {
  const buffer = await fs.readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  const contentType = ext === '.png' ? 'image/png' : 'image/jpeg';
  const { error } = await supabase.storage
    .from(bucketName)
    .upload(objectPath, buffer, { contentType, upsert: true });
  if (error) throw error;
  const { data } = supabase.storage.from(bucketName).getPublicUrl(objectPath);
  return data.publicUrl;
};

const buildPlans = (pools) => {
  const plans = [];
  for (const category of appCategories) {
    const pool = balancedPool(pools[category]);
    const possible = Math.floor(pool.length / 3);
    const count = Math.min(targetPerCategory, possible);

    for (let index = 0; index < count; index += 1) {
      const images = pool.slice(index * 3, index * 3 + 3);
      const first = images[0];
      const condition = conditions[(index + category.length) % conditions.length];
      const availableFor = modeMix[(index + category.length) % modeMix.length];
      const seed = `${category}:${first.sourceLabel}:${first.filePath}:${index}`;
      const price = generatedPrice({ sourceLabel: first.sourceLabel, category, condition, seed });
      const copy = generatedCopy({ category, sourceLabel: first.sourceLabel, condition, availableFor, seed });
      const title = copy.title;
      const genderTarget = inferGenderTarget({ sourceLabel: first.sourceLabel, category, title, seed });
      const slug = `${safeSlug(category)}-${safeSlug(title)}-${index + 1}`;

      plans.push({
        seed_id: `archive4-${slug}`,
        category,
        sourceLabel: first.sourceLabel,
        title: titleCase(title),
        description: copy.description,
        price,
        condition,
        condition_suggestion: condition,
        gender_target: genderTarget,
        available_for: availableFor,
        size: category === 'accessories' ? 'One Size' : sizes[(index + first.sourceLabel.length) % sizes.length],
        locality: localities[(index + category.length) % localities.length],
        tags: copy.tags,
        condition_note: generatedConditionNote(condition),
        rental_price_per_day: availableFor.includes('rental') ? generatedRentalPrice(price) : null,
        rental_deposit: availableFor.includes('rental') ? Math.round(price * 0.35) : null,
        slug,
        imageFiles: images
      });
    }
  }
  return plans;
};

const makeClient = () => {
  if (!process.env.SUPABASE_URL || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required for import.');
  }
  return createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
};

const serializeDataset = (root, pools, plans) => ({
  dataset: 'archive4-generated-thriftloop',
  generated_at: new Date().toISOString(),
  source: {
    archive: 'doc for reference/archive (4).zip',
    extracted_root: path.relative(process.cwd(), root).replace(/\\/g, '/'),
    note: 'Images are referenced from the extracted Archive 4 folder and uploaded to Supabase Storage during import.'
  },
  config: {
    target_per_category: targetPerCategory,
    bucket: bucketName,
    categories: appCategories
  },
  source_counts: Object.fromEntries(appCategories.map((category) => [category, pools[category].length])),
  listing_counts: Object.fromEntries(appCategories.map((category) => [
    category,
    plans.filter((plan) => plan.category === category).length
  ])),
  listings: plans.map((plan) => ({
    seed_id: plan.seed_id,
    title: plan.title,
    description: plan.description,
    condition_note: plan.condition_note,
    category: plan.category,
    source_label: plan.sourceLabel,
    size: plan.size,
    condition: plan.condition,
    condition_suggestion: plan.condition_suggestion,
    gender_target: plan.gender_target,
    price: plan.price,
    available_for: plan.available_for,
    locality: plan.locality,
    tags: plan.tags,
    rental_price_per_day: plan.rental_price_per_day,
    rental_deposit: plan.rental_deposit,
    storage_prefix: `seed/archive4/${plan.slug}`,
    source_images: plan.imageFiles.map((image) => ({
      path: path.relative(root, image.filePath).replace(/\\/g, '/'),
      source_label: image.sourceLabel,
      width: image.width,
      height: image.height,
      bytes: image.bytes
    }))
  }))
});

const writeDatasetFile = async (root, pools, plans) => {
  const dataset = serializeDataset(root, pools, plans);
  await fs.mkdir(path.dirname(datasetOutput), { recursive: true });
  await fs.writeFile(datasetOutput, `${JSON.stringify(dataset, null, 2)}\n`);
  console.log(`Wrote dataset manifest: ${datasetOutput}`);
};

const chunk = (items, size = 100) => {
  const chunks = [];
  for (let index = 0; index < items.length; index += size) {
    chunks.push(items.slice(index, index + size));
  }
  return chunks;
};

const fetchAllRows = async (supabase, table, columns) => {
  const rows = [];
  let from = 0;
  const pageSize = 1000;
  while (true) {
    const { data, error } = await supabase
      .from(table)
      .select(columns)
      .range(from, from + pageSize - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < pageSize) break;
    from += pageSize;
  }
  return rows;
};

const deleteByIds = async (supabase, table, ids) => {
  if (!ids.length) return 0;
  let deleted = 0;
  for (const idChunk of chunk(ids)) {
    const { error } = await supabase.from(table).delete().in('id', idChunk);
    if (error) throw error;
    deleted += idChunk.length;
  }
  return deleted;
};

const removeStorageObjects = async (supabase, objectPaths) => {
  const paths = [...new Set(objectPaths.filter(Boolean))];
  if (!paths.length) return 0;
  let removed = 0;
  for (const pathChunk of chunk(paths)) {
    const { error } = await supabase.storage.from(bucketName).remove(pathChunk);
    if (error) console.warn(`Storage cleanup warning: ${error.message}`);
    removed += pathChunk.length;
  }
  return removed;
};

const isTemporaryListing = (listing) => {
  const images = Array.isArray(listing.images) ? listing.images : [];
  const tags = Array.isArray(listing.tags) ? listing.tags : [];
  return images.some((image) => String(image).includes('images.unsplash.com')) ||
    tags.includes('seed:archive4');
};

const replaceTemporarySeedListings = async (supabase) => {
  const listings = await fetchAllRows(supabase, 'listings', 'id, images, image_paths, tags');
  const temporaryListings = listings.filter(isTemporaryListing);
  const listingIds = temporaryListings.map((listing) => listing.id);

  if (!listingIds.length) {
    console.log('No old temporary seed listings found.');
    return;
  }

  const listingIdSet = new Set(listingIds);
  const transactions = (await fetchAllRows(supabase, 'transactions', 'id, listing_id'))
    .filter((transaction) => listingIdSet.has(transaction.listing_id));
  const transactionIds = transactions.map((transaction) => transaction.id);
  const transactionIdSet = new Set(transactionIds);

  const swaps = (await fetchAllRows(supabase, 'swaps', 'id, transaction_id, listing_id_a, listing_id_b'))
    .filter((swap) => listingIdSet.has(swap.listing_id_a) || listingIdSet.has(swap.listing_id_b) || transactionIdSet.has(swap.transaction_id));
  const swapIds = swaps.map((swap) => swap.id);

  const conversations = (await fetchAllRows(supabase, 'conversations', 'id, listing_id'))
    .filter((conversation) => listingIdSet.has(conversation.listing_id));
  const conversationIds = conversations.map((conversation) => conversation.id);

  const rentals = (await fetchAllRows(supabase, 'rentals', 'id, listing_id, transaction_id'))
    .filter((rental) => listingIdSet.has(rental.listing_id) || transactionIdSet.has(rental.transaction_id));
  const rentalIds = rentals.map((rental) => rental.id);

  const disputes = (await fetchAllRows(supabase, 'disputes', 'id, transaction_id'))
    .filter((dispute) => transactionIdSet.has(dispute.transaction_id));
  const disputeIds = disputes.map((dispute) => dispute.id);

  const sustainabilityRows = (await fetchAllRows(supabase, 'sustainability_log', 'id, transaction_id'))
    .filter((row) => transactionIdSet.has(row.transaction_id));
  const sustainabilityIds = sustainabilityRows.map((row) => row.id);

  await deleteByIds(supabase, 'sustainability_log', sustainabilityIds);
  await deleteByIds(supabase, 'disputes', disputeIds);
  await deleteByIds(supabase, 'rentals', rentalIds);
  await deleteByIds(supabase, 'meetups', (await fetchAllRows(supabase, 'meetups', 'id, transaction_id'))
    .filter((meetup) => transactionIdSet.has(meetup.transaction_id))
    .map((meetup) => meetup.id));
  await deleteByIds(supabase, 'swap_payments', (await fetchAllRows(supabase, 'swap_payments', 'id, swap_id'))
    .filter((payment) => swapIds.includes(payment.swap_id))
    .map((payment) => payment.id));
  await deleteByIds(supabase, 'swaps', swapIds);
  await deleteByIds(supabase, 'messages', (await fetchAllRows(supabase, 'messages', 'id, conversation_id'))
    .filter((message) => conversationIds.includes(message.conversation_id))
    .map((message) => message.id));
  await deleteByIds(supabase, 'conversations', conversationIds);
  await deleteByIds(supabase, 'transactions', transactionIds);
  await deleteByIds(supabase, 'tryon_results', (await fetchAllRows(supabase, 'tryon_results', 'id, listing_id'))
    .filter((result) => listingIdSet.has(result.listing_id))
    .map((result) => result.id));

  const storagePaths = temporaryListings.flatMap((listing) => Array.isArray(listing.image_paths) ? listing.image_paths : []);
  const removedObjects = await removeStorageObjects(supabase, storagePaths);
  await deleteByIds(supabase, 'listings', listingIds);

  console.log(`Removed ${listingIds.length} temporary listings and ${transactionIds.length} linked transaction(s).`);
  if (removedObjects) console.log(`Requested removal of ${removedObjects} old storage object(s).`);
};

const importPlans = async (plans) => {
  const supabase = makeClient();

  if (replaceTemporary) {
    await replaceTemporarySeedListings(supabase);
  }

  const { count: existingCount, error: countError } = await supabase
    .from('listings')
    .select('*', { count: 'exact', head: true })
    .contains('tags', ['seed:archive4']);
  if (countError) throw countError;

  if (existingCount > 0 && !force) {
    console.log(`Archive 4 seed already appears to exist (${existingCount} listings). Use --force to add another batch.`);
    return;
  }

  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('id, role')
    .eq('role', 'user')
    .limit(100);
  if (usersError) throw usersError;
  if (!users?.length) throw new Error('No normal users found. Run the base seed first.');

  const rows = [];
  for (let index = 0; index < plans.length; index += 1) {
    const plan = plans[index];
    const imagePaths = [];
    const imageUrls = [];

    for (let imageIndex = 0; imageIndex < plan.imageFiles.length; imageIndex += 1) {
      const file = plan.imageFiles[imageIndex];
      const ext = path.extname(file.filePath).toLowerCase() || '.jpg';
      const objectPath = `seed/archive4/${plan.slug}/${imageIndex + 1}${ext}`;
      const publicUrl = await uploadImage({ supabase, filePath: file.filePath, objectPath });
      imagePaths.push(objectPath);
      imageUrls.push(publicUrl);
    }

    rows.push({
      seller_id: users[index % users.length].id,
      title: plan.title,
      description: plan.description,
      category: plan.category,
      size: plan.size,
      condition: plan.condition,
      condition_suggestion: plan.condition_suggestion,
      gender_target: plan.gender_target,
      price: plan.price,
      available_for: plan.available_for,
      images: imageUrls,
      image_paths: imagePaths,
      tags: plan.tags,
      locality: plan.locality,
      status: 'active',
      views: randInt(10, 260, `${plan.slug}:views`),
      saves: randInt(1, 42, `${plan.slug}:saves`),
      rental_price_per_day: plan.rental_price_per_day,
      rental_deposit: plan.rental_deposit,
      created_at: new Date(Date.now() - randInt(0, 45, `${plan.slug}:created`) * 86400000).toISOString()
    });
  }

  for (let start = 0; start < rows.length; start += 50) {
    const batch = rows.slice(start, start + 50);
    const { error } = await supabase.from('listings').insert(batch);
    if (error) throw error;
    console.log(`Inserted listings ${start + 1}-${start + batch.length}`);
  }
};

const main = async () => {
  const { root, pools } = await collectPools();
  const plans = buildPlans(pools);
  const counts = Object.fromEntries(appCategories.map((category) => [
    category,
    {
      images: pools[category].length,
      listings: plans.filter((plan) => plan.category === category).length
    }
  ]));

  console.log(`Archive 4 source root: ${root}`);
  console.table(counts);
  console.log(`Planned listings: ${plans.length}`);

  if (writeDataset) {
    await writeDatasetFile(root, pools, plans);
  }

  if (previewOnly) {
    console.log('Preview only. No Supabase upload or database insert performed.');
    console.table(plans.slice(0, 12).map((plan) => ({
      title: plan.title,
      category: plan.category,
      source: plan.sourceLabel,
      price: plan.price,
      modes: plan.available_for.join('/'),
      images: plan.imageFiles.length
    })));
    return;
  }

  await importPlans(plans);
  console.log('Archive 4 seed import complete.');
};

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
