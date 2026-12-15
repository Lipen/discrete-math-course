/* Propositional formulas lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import StatementsApp from "../labs/statements/StatementsApp.svelte";

const target = must<HTMLElement>("#statements-app");
mount(StatementsApp, { target });
