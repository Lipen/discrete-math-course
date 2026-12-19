/* Semantics lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import SemanticsApp from "../labs/semantics/SemanticsApp.svelte";

const target = must<HTMLElement>("#semantics-app");
mount(SemanticsApp, { target });
