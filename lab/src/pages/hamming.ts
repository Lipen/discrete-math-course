/* Hamming (7,4) lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import HammingApp from "../labs/hamming/HammingApp.svelte";

const target = must<HTMLElement>("#hamming-app");
mount(HammingApp, { target });
