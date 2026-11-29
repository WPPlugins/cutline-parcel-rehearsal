<?php
/**
 * Plugin Name: CutLine Parcel Rehearsal
 * Description: Save synthetic delivery checks and compare the shipping offers returned by a WooCommerce staging store.
 * Version: 0.1.2
 * Requires at least: 6.5
 * Requires PHP: 8.0
 * Requires Plugins: woocommerce
 * Author: CutLine
 * License: GPL-2.0-or-later
 */
defined( 'ABSPATH' ) || exit;

// A store may still have the original direct-download plugin active during migration.
add_action( 'plugins_loaded', static function () {
	if ( function_exists( 'cutline_parcel_admin' ) || defined( 'CUTLINE_PARCEL_REHEARSAL_FILE' ) ) {
		return;
	}
	define( 'CUTLINE_PARCEL_REHEARSAL_FILE', __FILE__ );
	require __DIR__ . '/includes/staging.php';
} );
