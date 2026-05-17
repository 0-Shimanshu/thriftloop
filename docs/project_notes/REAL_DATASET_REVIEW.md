# Real Dataset Review

Reviewed archives in `doc for reference` on 2026-05-21 before applying live Supabase migrations and seed data.

## Recommendation

Use a hybrid seed:

1. Use `archive (4).zip` for broad fashion variety.
2. Generate clean ThriftLoop-style listing metadata in our own seed script.
3. Use only the better/larger images from each archive category.
4. Keep `archive (2).zip` as the higher-quality product-photo fallback or premium supplement.

This gives the demo more variety without depending on weak CSV metadata.

Why the hybrid approach is better:
- `archive (4)` covers many visual categories: dress, shoes, outerwear, pants, t-shirts, shorts, sunglasses, tops, blazers, wallets, scarves, jewelry, caps, skirts, and bags.
- The app only needs realistic demo listings, not perfect scraped product metadata.
- We can generate consistent prices, condition grades, sizes, tags, available modes, seller locations, rental pricing, and descriptions.
- We can target 20-30 listings per app category, which is enough to make browse, rent, swap, try-on, recommendations, and storefronts feel alive.

Use `archive (2).zip` as backup/supplement because:
- It has real product metadata: product name, description, price, color, product URL, and image folder.
- It contains 400 products and 2,109 product images.
- 344 products have at least 3 photos, which fits ThriftLoop's three-photo listing rule.
- Images are clean product photos around 800x1200.

Use `archive.zip` as a small premium visual supplement.

Why:
- It has 96 women-fashion images with descriptive filenames.
- Image quality is better than many `archive (4)` thumbnails for hero/sample content.
- It has no CSV, so metadata must be generated from filenames.

## Archive Summary

| Archive | Contents | Best Use |
| --- | --- | --- |
| `archive (2).zip` | 400 Khaadi products, 2,109 images, `khaadi_data.csv` | Product-photo fallback / premium supplement |
| `archive.zip` | 96 women fashion images, descriptive filenames | Premium visual supplement |
| `archive (4).zip` | 3,989 category images, weak CSV mapping, mostly small thumbnails | Main variety seed after filtering |
| `archive (1).zip` | 398 jeans/tshirt images, no metadata | Optional category filler |
| `archive (3).zip` | 825 shoe-brand images, no metadata | Optional footwear filler |

## Main Archive 4 Seed Plan

Target: 20-30 listings per real app category.

App categories:
- `tops`
- `bottoms`
- `dress`
- `outerwear`
- `footwear`
- `accessories`

Archive 4 mapping:
- `T-Shirt`, `Top` -> `tops`
- `Pants`, `Shorts`, `Skirt` -> `bottoms`
- `Dress` -> `dress`
- `Outwear`, `Blazer` -> `outerwear`
- `Shoes` -> `footwear`
- `Bag`, `Sunglasses`, `Vallet`, `Scarf`, `Jwellery`, `Cap` -> `accessories`

Seed behavior:
1. Extract `archive (4).zip` locally.
2. Group source images by mapped app category.
3. Prefer larger images by dimensions/file size.
4. Build 20-30 listings per app category.
5. Use three images per listing to satisfy the listing proof rule.
6. Upload listing images into Supabase Storage under `listing-images/seed/archive4/...`.
7. Insert generated listings with:
   - realistic title
   - generated description
   - generated price range per category
   - condition `A` to `D`
   - condition suggestion
   - available modes mixed across buy/swap/rental
   - rental price/deposit when rental is enabled
   - tags including the original archive label and `seed:archive4`

## Archive 2 Product Seed Plan

1. Extract only `archive (2).zip`.
2. Read `Khaadi_Data/khaadi_data.csv`.
3. Keep products with at least 3 local images.
4. Map product rows into `listings`:
   - `title`: product name plus color when useful
   - `description`: product description plus thrift-condition copy
   - `price`: CSV price
   - `category`: derived from product name/description
   - `images`: Supabase Storage public URLs after upload
   - `image_paths`: storage object paths
   - `available_for`: generated mix of buy/swap/rental
   - `condition`: generated A-D distribution
   - `condition_suggestion`: same as generated condition unless defect text implies downgrade
5. Upload each selected listing's first three or more images into Supabase Storage under `listing-images/seed/...`.
6. Seed normal users first, then listings, then transactions/offers/swap/rental/demo disputes.

## Notes

For a clean live seed, do not keep external Unsplash URLs as the listing image source. Upload local dataset images into Supabase Storage so deployment does not depend on third-party hotlinked media.
