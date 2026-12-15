/* Cardinality lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import CardinalityApp from "../labs/cardinality/CardinalityApp.svelte";

const target = must<HTMLElement>("#cardinality-app");
mount(CardinalityApp, { target });
