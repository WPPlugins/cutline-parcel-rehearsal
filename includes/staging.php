<?php
namespace CutLine\ParcelRehearsal;

use WP_Error;

defined( 'ABSPATH' ) || exit;

function is_staging() {
	return in_array( wp_get_environment_type(), array( 'local', 'development', 'staging' ), true );
}

// Restrict only a marked guest cart request. This marker grants no permissions.
add_filter( 'rest_pre_dispatch', function ( $result, $server, $request ) {
	$routes = array( '/wc/store/v1/cart', '/wc/store/v1/cart/update-customer', '/wc/store/v1/cart/add-item' );
	if ( 'pilot-1' !== $request->get_header( 'x-parcel-rehearsal' ) || ! in_array( $request->get_route(), $routes, true ) ) {
		return $result;
	}
	if ( ! is_staging() || is_user_logged_in() ) {
		return new WP_Error( 'parcel_environment', 'The pilot requires an anonymous cart on a staging or local installation.', array( 'status' => 403 ) );
	}
	$blocked = false;
	add_filter( 'pre_http_request', function () use ( &$blocked ) {
		$blocked = true;
		return new WP_Error( 'parcel_offline', 'External WordPress HTTP requests are disabled for this rehearsal.' );
	}, PHP_INT_MAX );
	add_filter( 'rest_post_dispatch', function ( $response ) use ( &$blocked ) {
		$response->header( 'X-Parcel-Rehearsal-Guard', $blocked ? 'external-blocked' : 'pilot-1' );
		$response->header( 'Cache-Control', 'private, no-store, max-age=0' );
		return $response;
	}, PHP_INT_MAX );
	return $result;
}, 1, 3 );

add_action( 'admin_menu', function () {
	add_submenu_page( 'woocommerce', 'Parcel Rehearsal', 'Parcel Rehearsal', 'manage_woocommerce', 'parcel-rehearsal', __NAMESPACE__ . '\\render_admin' );
}, 70 );

add_action( 'admin_enqueue_scripts', function ( $hook ) {
	if ( 'woocommerce_page_parcel-rehearsal' === $hook ) {
		wp_enqueue_style( 'cutline-parcel-rehearsal', plugins_url( 'assets/workspace.css', CUTLINE_PARCEL_REHEARSAL_FILE ), array(), '0.1.2' );
	}
} );

function render_admin() {
	if ( ! current_user_can( 'manage_woocommerce' ) ) {
		wp_die( 'Store management permission required.', '', array( 'response' => 403 ) );
	}
	?>
	<div class="wrap" id="parcel-rehearsal">
		<h1>Parcel Rehearsal</h1>
		<?php if ( ! is_staging() || ! defined( 'WC_VERSION' ) ) : ?>
			<p>Open this page on a disposable WooCommerce staging or local installation. The pilot is disabled on production.</p>
		</div>
			<?php return; endif; ?>
		<p>Check what a guest basket is offered before and after a change to shipping rules. Use simple products or directly purchasable variation IDs and invented destinations.</p>
		<p>Run the baskets, confirm the expected offers in your staging checkout, then save a reference. After your change, run them again in the same browser.</p>
		<p><strong>Staging requirement.</strong> Disconnect live carrier credentials, notifications and other external integrations. A run creates temporary guest carts. The plugin blocks the WordPress HTTP client for those requests. Extensions using other network clients or custom hooks can still act. This pilot never submits an order.</p>
		<div class="pr-work" data-cart="<?php echo esc_url( rest_url( 'wc/store/v1/cart' ) ); ?>" data-scope="<?php echo esc_attr( home_url( '/' ) ); ?>">
			<h2>Test baskets</h2>
			<p>Use up to six baskets with up to four items each. Enter product ID and quantity as <code>42x1, 73x2</code>. Look up IDs under Products. A coupon, street address, login or configured product add-on is outside this pilot.</p>
			<div id="pr-baskets"></div>
			<p><button type="button" class="button" id="pr-add">Add basket</button></p>
			<label><input type="checkbox" id="pr-consent"> I am using synthetic inputs on an isolated staging copy with external integrations disconnected.</label>
			<p><button type="button" class="button button-primary" id="pr-run">Run baskets</button></p>
			<h2>Shipping comparison</h2>
			<p id="pr-state" role="status" aria-live="polite"></p>
			<div id="pr-results"></div>
			<p><label><input type="checkbox" id="pr-approve"> I independently checked these offers in the staging checkout and approve them as the reference.</label></p>
			<p><button type="button" class="button" id="pr-save" disabled>Save approved reference</button>
				<button type="button" class="button" id="pr-export" disabled>Download comparison</button></p>
			<p>The reference stays in this browser on this site. Downloaded reports contain basket labels, product IDs, synthetic routes, rates and timestamps. Keep them inside your business.</p>
		</div>
	</div>
	<?php
	wp_print_script_tag( array( 'type' => 'module', 'src' => plugins_url( 'assets/app.mjs', CUTLINE_PARCEL_REHEARSAL_FILE ) ) );
}
