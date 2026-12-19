/* Hamming (7,4) lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import HammingApp from "../labs/hamming/HammingApp.svelte";

const target = must<HTMLElement>("#hamming-app");
mount(HammingApp, { target });
