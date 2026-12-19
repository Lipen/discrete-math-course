/* Relations lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import RelationsApp from "../labs/relations/RelationsApp.svelte";

const target = must<HTMLElement>("#relations-app");
mount(RelationsApp, { target });
