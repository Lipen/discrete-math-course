/* Propositional formulas lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
// Side effect: renders the static [data-tex] placeholders in the page markup.
import "../core/math";
import StatementsApp from "../labs/statements/StatementsApp.svelte";

const target = must<HTMLElement>("#statements-app");
mount(StatementsApp, { target });
