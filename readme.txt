=== CutLine Parcel Rehearsal ===
Tags: woocommerce, shipping, staging
Requires at least: 6.5
Tested up to: 7.1
Stable tag: 0.1.2
Requires PHP: 8.0
License: GPL-2.0-or-later
License URI: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html

Compare the published shipping offers returned for sample guest baskets before and after a change on a disposable WooCommerce staging site.

== Description ==

Save the shipping methods, prices and taxes you verified for sample baskets on staging. Replay the same baskets after a shipping rule change to see which offers changed. The screenshot shows a local courier rate rising from $6.75 to $11.75 while the comparison basket keeps its original shipping offers. The plugin is distributed by CutLine.

== Installation ==

1. Back up your staging copy. Set the WordPress environment type to staging, local or development. Disconnect live carrier credentials, outgoing messages, order bridges and other external integrations. Use the same site origin for the admin and guest Cart API.
2. On the staging site, install and activate WooCommerce. In Plugins > Add New, search for CutLine Parcel Rehearsal, then install and activate it. You can also upload the directory ZIP through Upload Plugin. If you installed the earlier direct-download version named Parcel Rehearsal, deactivate it before switching. Your verified reference stays in the same browser on the same staging site. A store manager can open WooCommerce > Parcel Rehearsal.
3. Enter synthetic routes and simple product IDs or separately purchasable variation IDs. Each basket can contain up to four IDs. Each saved set can contain up to six baskets. These limits bound a single run to 36 sequential guest-cart requests. You can rerun checks at any time. Pick examples on both sides of your meaningful price or postcode boundaries.
4. Run the baskets. Independently verify each price, method, tax and selected shipping option as a guest on your staging storefront. Save the verified reference. Do not use an unverified baseline to approve a store change.
5. Make an actual staging rule change and rerun in the same browser. Open the text comparison for the exact old and current offers. If an expected customer journey differs, investigate it on your storefront before publishing the rule.
6. To remove the pilot, deactivate and delete the plugin. Clear this site's browser storage to remove the saved reference. Guest carts use normal WooCommerce session expiry.

== Scope and support ==

The pilot exercises the same-origin guest WooCommerce Store API. The customer's order, browser checkout, payment gateways, logged-in pricing, coupons, street-level carrier quotes and checkout-only hooks are outside its scope. A postcode is required. Checkouts that calculate rates differently need independent testing. No order or payment is submitted by the plugin. Some extensions may perform actions on cart changes. The guard blocks the standard WordPress HTTP client on marked requests. Disconnect extensions that call out another way.

The reference is local to the browser and site. No account with CutLine, hosted customer data or product telemetry is required. A report includes synthetic route, basket names and IDs, shipping offers and timestamps. Keep real customer information out of test baskets and feedback.

Tested on WordPress 7.1.5, WooCommerce 11.3.1, PHP 8.3, Chromium/Linux and Flexible Shipping 6.13.9 with a local table rule. Check your own staging setup. For public support, use the WordPress.org support forum for this plugin. To volunteer private pilot feedback, email hello@cutline.miami with the subject Parcel Rehearsal pilot. If you have a shipping change scheduled, verify five synthetic baskets on staging before the change and rerun them afterward. Tell us how many minutes verification took, whether you could repeat it unaided and whether you would pay the proposed price. Omit customer details, store credentials and order files. The evaluation is free. The proposed supported edition is US$129 per store per year and is not currently sold.

== Screenshots ==

1. Two synthetic staging baskets after a shipping change. The local courier price rises by $5 before tax. The other zone keeps both of its verified offers.

== Changelog ==

= 0.1.2 =
First WordPress.org release of the free staging pilot.
