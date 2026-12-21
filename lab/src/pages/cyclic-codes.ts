/* Cyclic codes lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import "../core/math";
import CyclicCodesApp from "../labs/cyclic-codes/CyclicCodesApp.svelte";

const target = must<HTMLElement>("#cyclic-codes-app");
mount(CyclicCodesApp, { target });
