/* Regular expressions lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import RegularExpressionsApp from "../labs/regex/RegularExpressionsApp.svelte";

const target = must<HTMLElement>("#regular-expressions-app");
mount(RegularExpressionsApp, { target });
