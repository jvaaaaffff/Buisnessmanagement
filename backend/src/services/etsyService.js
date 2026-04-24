import qs from "qs";
import fetch from "node-fetch";
import dotenv from "dotenv";
dotenv.config();

/**
 * createEtsyListing:
 * Creates a draft listing for a shop:
 * POST /v3/application/shops/{shop_id}/listings
 *
 * Required params (per Etsy spec): quantity, title, description, price, who_made, when_made, taxonomy_id.
 * Content-Type: application/x-www-form-urlencoded. Also must include x-api-key and Authorization: Bearer <token>. :contentReference[oaicite:5]{index=5}
 */
export async function createEtsyListing(product) {
  const url = `https://openapi.etsy.com/v3/application/shops/${process.env.ETSY_SHOP_ID}/listings`;

  // prepare form body
  const body = qs.stringify({
    quantity: product.quantity,
    title: product.title,
    description: product.description,
    // Etsy accepts structured price object as JSON in some responses; POST accepts a simple price value:
    price: product.price,
    who_made: product.who_made ?? "i_did",
    when_made: product.when_made ?? "made_to_order",
    taxonomy_id: product.taxonomy_id,
    shipping_profile_id: product.shipping_profile_id ?? undefined,
    tags: product.tags ? product.tags.join(",") : undefined,
    materials: product.materials ? product.materials.join(",") : undefined,
    type: "physical"
  });

  const res = await fetch(url, {
    method: "POST",
    headers: {
      "x-api-key": process.env.ETSY_API_KEY,
      "Authorization": `Bearer ${process.env.ETSY_TOKEN}`,
      "Content-Type": "application/x-www-form-urlencoded"
    },
    body
  });

  const data = await res.json();
  if (!res.ok) {
    // return error details
    return { status: "failed", error: data.error || data };
  }

  return {
    status: "success",
    listingId: data.listing_id,
    url: data.url,
    rawResponse: data
  };
}

/**
 * Optionally: function to activate listing (PATCH) or update images, properties, etc.
 * Use endpoints documented in your Etsy spec for PATCH /shops/{shop_id}/listings/{listing_id} and image endpoints. :contentReference[oaicite:6]{index=6}
 */
