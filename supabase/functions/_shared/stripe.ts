import Stripe from "npm:stripe@^17";

export const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!, {
  httpClient: Stripe.createFetchHttpClient(),
});

export const cryptoProvider = Stripe.createSubtleCryptoProvider();

export const APP_URL = Deno.env.get("APP_URL") ?? "http://localhost:3000";
