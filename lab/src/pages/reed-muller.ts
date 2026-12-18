/* Reed-Muller RM(1,m) lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import ReedMullerApp from "../labs/reed-muller/ReedMullerApp.svelte";

const target = must<HTMLElement>("#reed-muller-app");
mount(ReedMullerApp, { target });
