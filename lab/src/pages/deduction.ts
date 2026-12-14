/* Natural deduction lab: mounts the Svelte proof editor into the static shell. */

import "../core/math";
import { mount } from "svelte";
import { must } from "../core/dom";
import DeductionApp from "../labs/deduction/DeductionApp.svelte";

const target = must<HTMLElement>("#deduction-app");
mount(DeductionApp, { target });
