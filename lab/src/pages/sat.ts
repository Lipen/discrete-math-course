/* SAT playground: Svelte app mount. */

import "../core/math";
import { mount } from "svelte";
import { must } from "../core/dom";
import SatApp from "../labs/sat/SatApp.svelte";

const target = must<HTMLElement>("#sat-app");
mount(SatApp, { target });
