/* Sets lab: Svelte app mount. */
import { mount } from "svelte";
import { must } from "../core/dom";
import SetsApp from "../labs/sets/SetsApp.svelte";

const target = must<HTMLElement>("#sets-app");
mount(SetsApp, { target });
