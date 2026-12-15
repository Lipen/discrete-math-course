/* Reed-Muller RM(1,m) lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import ReedMullerApp from "../labs/reed-muller/ReedMullerApp.svelte";

const target = must<HTMLElement>("#reed-muller-app");
mount(ReedMullerApp, { target });
