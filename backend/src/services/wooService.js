import WooCommerceRestApiModule from "@woocommerce/woocommerce-rest-api";
const WooCommerceRestApi = WooCommerceRestApiModule.default;
import dotenv from "dotenv";
dotenv.config();


const api = new WooCommerceRestApi({
  url: process.env.WOO_URL,
  consumerKey: process.env.WOO_CONSUMER_KEY,
  consumerSecret: process.env.WOO_CONSUMER_SECRET,
  version: "wc/v3"
});

export async function createWooProduct(product) {
  try {
    const payload = {
      name: product.title,
      type: "simple",
      regular_price: product.price.toString(),
      description: product.description,
      sku: product.sku,
      stock_quantity: product.quantity,
      images: (product.images || []).map(url => ({ src: url }))
    };

    const resp = await api.post("products", payload);
    return {
      status: "success",
      listingId: resp.data.id,
      url: resp.data.permalink,
      rawResponse: resp.data
    };
  } catch (err) {
    return { status: "failed", error: err.message };
  }
}
