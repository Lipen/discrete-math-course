/* Generating functions lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import GeneratingFunctionsApp from "../labs/generating-functions/GeneratingFunctionsApp.svelte";

const target = must<HTMLElement>("#generating-functions-app");
mount(GeneratingFunctionsApp, { target });
