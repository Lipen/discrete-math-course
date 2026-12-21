/* ROBDD lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import "../core/math";
import BddApp from "../labs/bdd/BddApp.svelte";

const target = must<HTMLElement>("#bdd-app");
mount(BddApp, { target });
