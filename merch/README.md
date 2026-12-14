# Editing the merch store (no coding needed)

Everything in the shop comes from **`merch/merch.json`** and the photos in **`merch/images/`**. You can change it all on github.com in your browser.

## Change a price, name or description

1. On GitHub, open `merch/merch.json` and click the ✏️ pencil (Edit this file).
2. Change the value you want. For example, `"price": 4.99` → `"price": 5.99`.
3. Click **Commit changes**. GitHub Pages updates the live site in a minute or two.

Keep the quotes, commas and brackets exactly as they are. If the shop shows "No products yet" after an edit, a comma or quote probably went missing. Paste the file into https://jsonlint.com to find it.

## Add or replace photos

1. Open the `merch/images` folder on GitHub → **Add file → Upload files** → drop in your photos (`.jpg`, `.png` or `.webp`, ideally square, about 1200×1200).
2. In `merch.json`, list them in that product's `images`. The first one is the main photo:

```json
"images": ["merch/images/sticker-front.jpg", "merch/images/sticker-on-laptop.jpg"],
```

Upload two or more photos and the product page shows them as a clickable gallery. You can delete the placeholder `.svg` files once your photos are in.

## Options and option prices

```json
"options": { "Size": ["3 in", "4 in", "5 in"] },
"optionPrices": { "Size": { "5 in": 6.99 } }
```

Any option value without a price in `optionPrices` uses the normal `price`.

## Taking real payments

The game never handles card numbers. Each product's **Continue to secure payment** button opens a real checkout page that you create. A free **Stripe Payment Link** is the easiest:

1. Create a Stripe account → **Product catalog → + Add product** (name, price, photo).
2. **Payment Links → + New** → choose the product. Turn on **Collect customers' addresses** and **Let customers adjust quantity**.
3. Copy the link (`https://buy.stripe.com/...`) and paste it into the product's `checkoutUrl`:

```json
"checkoutUrl": "https://buy.stripe.com/xxxxxxxx"
```

If each option needs its own link (for example, a different price per size), use one link per option:

```json
"checkoutUrl": { "3 in": "https://buy.stripe.com/aaa", "4 in": "https://buy.stripe.com/bbb", "5 in": "https://buy.stripe.com/ccc" }
```

While `checkoutUrl` is empty (`""`), the product shows **Opening soon** and the button says **Orders opening soon**. Etsy, Shopify, Square and Ko-fi links also work, as long as they start with `https://`.

## Shipping

`shippingFlat` is the shipping cost shown in the order summary. Orders at or above `freeShippingOver` show free shipping. Set your real shipping rates in Stripe too: Stripe's page is where the customer actually pays.

## Add a new product

Copy one whole `{ ... }` product block inside `"products": [ ... ]`, put a comma between blocks, and give the new one a unique `"id"`.
