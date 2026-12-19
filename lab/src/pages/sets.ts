/* Sets lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import SetsApp from "../labs/sets/SetsApp.svelte";

const target = must<HTMLElement>("#sets-app");
mount(SetsApp, { target });
