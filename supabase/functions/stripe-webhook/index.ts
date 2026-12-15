// Stripe の Webhook を受けて、profiles.plan を更新する
// 受けるイベント: checkout.session.completed / customer.subscription.updated / customer.subscription.deleted
import type Stripe from "npm:stripe@^17";
import { adminClient } from "../_shared/supabase.ts";
import { cryptoProvider, stripe } from "../_shared/stripe.ts";

Deno.serve(async (req) => {
  const signature = req.headers.get("Stripe-Signature");
  if (!signature) return new Response("missing signature", { status: 400 });

  const body = await req.text();
  let event: Stripe.Event;
  try {
    event = await stripe.webhooks.constructEventAsync(
      body,
      signature,
      Deno.env.get("STRIPE_WEBHOOK_SECRET")!,
      undefined,
      cryptoProvider,
    );
  } catch (e) {
    console.error("signature verification failed", e);
    return new Response("invalid signature", { status: 400 });
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;
        if (session.mode !== "subscription" || !session.client_reference_id) {
          break;
        }
        await adminClient
          .from("profiles")
          .update({
            plan: "pro",
            stripe_customer_id: session.customer as string,
            stripe_subscription_id: session.subscription as string,
            updated_at: new Date().toISOString(),
          })
          .eq("id", session.client_reference_id);
        break;
      }
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        const sub = event.data.object;
        const active = event.type === "customer.subscription.updated" &&
          (sub.status === "active" || sub.status === "trialing");
        await adminClient
          .from("profiles")
          .update({
            plan: active ? "pro" : "free",
            stripe_subscription_id: active ? sub.id : null,
            updated_at: new Date().toISOString(),
          })
          .eq("stripe_customer_id", sub.customer as string);
        break;
      }
    }
  } catch (e) {
    console.error(e);
    return new Response("handler error", { status: 500 });
  }

  return new Response(JSON.stringify({ received: true }), {
    headers: { "Content-Type": "application/json" },
  });
});
