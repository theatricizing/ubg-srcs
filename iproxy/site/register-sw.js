"use strict";
const stockSW = "./sw.js";

/**
 * List of hostnames that are allowed to run serviceworkers on http://
 */
const swAllowedHostnames = ["localhost", "127.0.0.1"];

function waitForActivation(worker) {
	return new Promise((resolve, reject) => {
		const onStateChange = () => {
			if (worker.state === "activated") {
				worker.removeEventListener("statechange", onStateChange);
				resolve();
			} else if (worker.state === "redundant") {
				worker.removeEventListener("statechange", onStateChange);
				reject(new Error("The new service worker failed to activate."));
			}
		};
		worker.addEventListener("statechange", onStateChange);
		onStateChange();
	});
}

/**
 * Global util
 * Used in 404.html and index.html
 */
async function registerSW() {
	if (!navigator.serviceWorker) {
		if (
			location.protocol !== "https:" &&
			!swAllowedHostnames.includes(location.hostname)
		)
			throw new Error("Service workers cannot be registered without https.");

		throw new Error("Your browser doesn't support service workers.");
	}

	const registration = await navigator.serviceWorker.register(stockSW, {
		type: "classic",
		updateViaCache: "none",
	});
	const installing = registration.installing || registration.waiting;
	if (installing) await waitForActivation(installing);
	await navigator.serviceWorker.ready;
	const serviceWorker =
		registration.active || navigator.serviceWorker.controller;
	if (!serviceWorker) throw new Error("The service worker did not become active.");
	return serviceWorker;
}
