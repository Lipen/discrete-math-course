/* FOL lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import FolApp from "../labs/fol/FolApp.svelte";

const target = must<HTMLElement>("#fol-app");
mount(FolApp, { target });
