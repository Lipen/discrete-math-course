/* Reed-Solomon RS(7,k) lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import "../core/math";
import ReedSolomonApp from "../labs/reed-solomon/ReedSolomonApp.svelte";

const target = must<HTMLElement>("#reed-solomon-app");
mount(ReedSolomonApp, { target });
